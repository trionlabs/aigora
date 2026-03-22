import { expect } from "chai";
import { ethers } from "hardhat";
import type { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("EscrowVault", () => {
  let vault: any;
  let hubContract: any;
  let usdc: any;
  let admin: SignerWithAddress;
  let taskRegistry: SignerWithAddress;
  let treasury: SignerWithAddress;
  let poster: SignerWithAddress;
  let worker: SignerWithAddress;

  const FEE_BPS = 250n; // 2.5%
  const BUDGET = ethers.parseUnits("100", 6); // 100 USDC

  beforeEach(async () => {
    [admin, taskRegistry, treasury, poster, worker] = await ethers.getSigners();

    usdc = await (await ethers.getContractFactory("MockERC20")).deploy("USD Coin", "USDC");
    hubContract = await (await ethers.getContractFactory("AigoraHub")).deploy(FEE_BPS, 3, 86400);
    vault = await (await ethers.getContractFactory("EscrowVault")).deploy(
      await hubContract.getAddress(),
      treasury.address
    );

    // Authorize taskRegistry via setTaskRegistry (backwards compat)
    await vault.connect(admin).setTaskRegistry(taskRegistry.address);

    // Mint USDC to poster and approve vault
    await usdc.mint(poster.address, BUDGET * 10n);
    await usdc.connect(poster).approve(await vault.getAddress(), BUDGET * 10n);
  });

  describe("deposit", () => {
    it("should lock funds in escrow", async () => {
      await vault
        .connect(taskRegistry)
        .deposit(1, poster.address, await usdc.getAddress(), BUDGET);

      const escrowId = await vault.computeEscrowId(taskRegistry.address, 1);
      const escrow = await vault.getEscrowById(escrowId);
      expect(escrow.depositor).to.equal(poster.address);
      expect(escrow.amount).to.equal(BUDGET);
      expect(escrow.platformFee).to.equal((BUDGET * FEE_BPS) / 10000n);
      expect(escrow.status).to.equal(0); // Locked
    });

    it("should transfer tokens from depositor to vault", async () => {
      const before = await usdc.balanceOf(poster.address);
      await vault
        .connect(taskRegistry)
        .deposit(1, poster.address, await usdc.getAddress(), BUDGET);
      const after_ = await usdc.balanceOf(poster.address);
      expect(before - after_).to.equal(BUDGET);
    });

    it("should prevent double deposit for same registry+task", async () => {
      await vault
        .connect(taskRegistry)
        .deposit(1, poster.address, await usdc.getAddress(), BUDGET);
      await expect(
        vault
          .connect(taskRegistry)
          .deposit(1, poster.address, await usdc.getAddress(), BUDGET)
      ).to.be.revertedWith("Escrow exists");
    });

    it("should reject unauthorized caller", async () => {
      await expect(
        vault
          .connect(poster)
          .deposit(1, poster.address, await usdc.getAddress(), BUDGET)
      ).to.be.revertedWith("Not authorized registry");
    });
  });

  describe("multi-registry", () => {
    it("should allow multiple authorized registries", async () => {
      const registry2 = worker; // use worker signer as a second "registry"
      await vault.connect(admin).setAuthorizedRegistry(registry2.address, true);

      // Both can deposit for taskId=0 without collision
      await usdc.mint(registry2.address, BUDGET);
      await usdc.connect(registry2).approve(await vault.getAddress(), BUDGET);

      await vault.connect(taskRegistry).deposit(0, poster.address, await usdc.getAddress(), BUDGET);
      await vault.connect(registry2).deposit(0, registry2.address, await usdc.getAddress(), BUDGET);

      // Different escrow IDs
      const id1 = await vault.computeEscrowId(taskRegistry.address, 0);
      const id2 = await vault.computeEscrowId(registry2.address, 0);
      expect(id1).to.not.equal(id2);

      const e1 = await vault.getEscrowById(id1);
      const e2 = await vault.getEscrowById(id2);
      expect(e1.depositor).to.equal(poster.address);
      expect(e2.depositor).to.equal(registry2.address);
    });

    it("should deauthorize registries", async () => {
      await vault.connect(admin).setAuthorizedRegistry(taskRegistry.address, false);
      await expect(
        vault.connect(taskRegistry).deposit(0, poster.address, await usdc.getAddress(), BUDGET)
      ).to.be.revertedWith("Not authorized registry");
    });
  });

  describe("release", () => {
    beforeEach(async () => {
      await vault
        .connect(taskRegistry)
        .deposit(1, poster.address, await usdc.getAddress(), BUDGET);
      await vault.connect(taskRegistry).setBeneficiary(1, worker.address);
    });

    it("should pay worker (budget minus fee) and treasury (fee)", async () => {
      const expectedFee = (BUDGET * FEE_BPS) / 10000n;
      const expectedPayout = BUDGET - expectedFee;

      await vault.connect(taskRegistry).release(1);

      expect(await usdc.balanceOf(worker.address)).to.equal(expectedPayout);
      expect(await usdc.balanceOf(treasury.address)).to.equal(expectedFee);
    });
  });

  describe("refund", () => {
    it("should return full amount to depositor", async () => {
      await vault
        .connect(taskRegistry)
        .deposit(1, poster.address, await usdc.getAddress(), BUDGET);

      const before = await usdc.balanceOf(poster.address);
      await vault.connect(taskRegistry).refund(1);
      const after_ = await usdc.balanceOf(poster.address);

      expect(after_ - before).to.equal(BUDGET);
    });
  });

  describe("dispute + resolveDispute", () => {
    beforeEach(async () => {
      await vault
        .connect(taskRegistry)
        .deposit(1, poster.address, await usdc.getAddress(), BUDGET);
      await vault.connect(taskRegistry).setBeneficiary(1, worker.address);
    });

    it("should resolve dispute in favor of worker", async () => {
      await vault.connect(taskRegistry).dispute(1);
      const expectedFee = (BUDGET * FEE_BPS) / 10000n;
      const expectedPayout = BUDGET - expectedFee;

      await vault.connect(taskRegistry).resolveDispute(1, 2); // FavorWorker
      expect(await usdc.balanceOf(worker.address)).to.equal(expectedPayout);
    });

    it("should resolve dispute in favor of poster", async () => {
      await vault.connect(taskRegistry).dispute(1);
      const before = await usdc.balanceOf(poster.address);
      await vault.connect(taskRegistry).resolveDispute(1, 1); // FavorPoster
      const after_ = await usdc.balanceOf(poster.address);
      expect(after_ - before).to.equal(BUDGET);
    });
  });
});
