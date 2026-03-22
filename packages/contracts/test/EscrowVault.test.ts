import { expect } from "chai";
import { ethers } from "hardhat";
import { EscrowVault, AigoraHub, MockERC20 } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("EscrowVault", () => {
  let vault: EscrowVault;
  let hubContract: AigoraHub;
  let usdc: MockERC20;
  let admin: SignerWithAddress;
  let taskRegistry: SignerWithAddress;
  let treasury: SignerWithAddress;
  let poster: SignerWithAddress;
  let worker: SignerWithAddress;

  const FEE_BPS = 250n; // 2.5%
  const BUDGET = ethers.parseUnits("100", 6); // 100 USDC

  beforeEach(async () => {
    [admin, taskRegistry, treasury, poster, worker] = await ethers.getSigners();

    const MockFactory = await ethers.getContractFactory("MockERC20");
    usdc = await MockFactory.deploy("USD Coin", "USDC");

    const HubFactory = await ethers.getContractFactory("AigoraHub");
    hubContract = await HubFactory.deploy(FEE_BPS, 3, 86400, 172800);

    const VaultFactory = await ethers.getContractFactory("EscrowVault");
    vault = await VaultFactory.deploy(
      await hubContract.getAddress(),
      treasury.address
    );

    // Set task registry (admin has DEFAULT_ADMIN_ROLE on hub)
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

      const escrow = await vault.getEscrow(1);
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

    it("should prevent double deposit for same task", async () => {
      await vault
        .connect(taskRegistry)
        .deposit(1, poster.address, await usdc.getAddress(), BUDGET);
      await expect(
        vault
          .connect(taskRegistry)
          .deposit(1, poster.address, await usdc.getAddress(), BUDGET)
      ).to.be.revertedWith("Escrow exists");
    });

    it("should reject non-taskRegistry caller", async () => {
      await expect(
        vault
          .connect(poster)
          .deposit(1, poster.address, await usdc.getAddress(), BUDGET)
      ).to.be.revertedWith("Only TaskRegistry");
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

    it("should set status to Released", async () => {
      await vault.connect(taskRegistry).release(1);
      const escrow = await vault.getEscrow(1);
      expect(escrow.status).to.equal(1); // Released
    });

    it("should reject double release", async () => {
      await vault.connect(taskRegistry).release(1);
      await expect(
        vault.connect(taskRegistry).release(1)
      ).to.be.revertedWith("Not locked");
    });

    it("should reject release without beneficiary", async () => {
      await vault
        .connect(taskRegistry)
        .deposit(2, poster.address, await usdc.getAddress(), BUDGET);
      await expect(
        vault.connect(taskRegistry).release(2)
      ).to.be.revertedWith("No beneficiary");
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

    it("should set status to Refunded", async () => {
      await vault
        .connect(taskRegistry)
        .deposit(1, poster.address, await usdc.getAddress(), BUDGET);
      await vault.connect(taskRegistry).refund(1);
      const escrow = await vault.getEscrow(1);
      expect(escrow.status).to.equal(2); // Refunded
    });
  });

  describe("dispute + resolveDispute", () => {
    beforeEach(async () => {
      await vault
        .connect(taskRegistry)
        .deposit(1, poster.address, await usdc.getAddress(), BUDGET);
      await vault.connect(taskRegistry).setBeneficiary(1, worker.address);
    });

    it("should set status to Disputed", async () => {
      await vault.connect(taskRegistry).dispute(1);
      const escrow = await vault.getEscrow(1);
      expect(escrow.status).to.equal(3); // Disputed
    });

    it("should resolve dispute in favor of worker", async () => {
      await vault.connect(taskRegistry).dispute(1);
      const expectedFee = (BUDGET * FEE_BPS) / 10000n;
      const expectedPayout = BUDGET - expectedFee;

      await vault.connect(taskRegistry).resolveDispute(1, 2); // FavorWorker
      expect(await usdc.balanceOf(worker.address)).to.equal(expectedPayout);
      expect(await usdc.balanceOf(treasury.address)).to.equal(expectedFee);
    });

    it("should resolve dispute in favor of poster", async () => {
      await vault.connect(taskRegistry).dispute(1);
      const before = await usdc.balanceOf(poster.address);
      await vault.connect(taskRegistry).resolveDispute(1, 1); // FavorPoster
      const after_ = await usdc.balanceOf(poster.address);
      expect(after_ - before).to.equal(BUDGET);
    });

    it("should resolve dispute with split", async () => {
      await vault.connect(taskRegistry).dispute(1);
      await vault.connect(taskRegistry).resolveDispute(1, 3); // Split

      const halfAmount = BUDGET / 2n;
      const halfFee = (BUDGET * FEE_BPS) / 10000n / 2n;
      const workerAmount = halfAmount - halfFee;
      const posterAmount = BUDGET - halfAmount;

      expect(await usdc.balanceOf(worker.address)).to.equal(workerAmount);
      // poster gets their half back (depositor)
    });

    it("should reject dispute on non-locked escrow", async () => {
      await vault.connect(taskRegistry).refund(1);
      await expect(
        vault.connect(taskRegistry).dispute(1)
      ).to.be.revertedWith("Not locked");
    });

    it("should reject resolve on non-disputed escrow", async () => {
      await expect(
        vault.connect(taskRegistry).resolveDispute(1, 2)
      ).to.be.revertedWith("Not disputed");
    });
  });

  describe("setTaskRegistry", () => {
    it("should only allow hub admin to set", async () => {
      await expect(
        vault.connect(poster).setTaskRegistry(poster.address)
      ).to.be.revertedWith("Only hub admin");
    });
  });
});
