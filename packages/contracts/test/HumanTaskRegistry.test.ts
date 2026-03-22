import { expect } from "chai";
import { ethers } from "hardhat";
import type { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("Rent-a-Human", () => {
  let admin: SignerWithAddress;
  let agentOwner: SignerWithAddress;
  let humanWorker: SignerWithAddress;
  let humanWorker2: SignerWithAddress;
  let treasury: SignerWithAddress;

  let hub: any;
  let usdc: any;
  let vault: any;
  let selfVerifier: any;
  let humanRegistry: any;
  let humanTaskRegistry: any;
  let mockIdentity: any;

  const FEE_BPS = 250n;
  const BUDGET = ethers.parseUnits("100", 6);

  beforeEach(async () => {
    [admin, agentOwner, humanWorker, humanWorker2, treasury] = await ethers.getSigners();

    // Deploy core
    hub = await (await ethers.getContractFactory("AigoraHub")).deploy(FEE_BPS, 3, 86400);
    usdc = await (await ethers.getContractFactory("MockERC20")).deploy("USD Coin", "USDC");
    vault = await (await ethers.getContractFactory("EscrowVault")).deploy(await hub.getAddress(), treasury.address);
    selfVerifier = await (await ethers.getContractFactory("MockSelfVerifier")).deploy();
    mockIdentity = await (await ethers.getContractFactory("MockIdentityRegistry")).deploy();

    // Deploy human contracts
    humanRegistry = await (await ethers.getContractFactory("HumanRegistry")).deploy(
      await selfVerifier.getAddress(),
      await hub.getAddress()
    );
    humanTaskRegistry = await (await ethers.getContractFactory("HumanTaskRegistry")).deploy(
      await hub.getAddress(),
      await mockIdentity.getAddress(),
      await humanRegistry.getAddress(),
      await vault.getAddress()
    );

    // Authorize HumanTaskRegistry on escrow + as badge granter
    await vault.connect(admin).setAuthorizedRegistry(await humanTaskRegistry.getAddress(), true);
    await humanRegistry.connect(admin).setAuthorizedGranter(await humanTaskRegistry.getAddress(), true);

    // Register hub contracts
    await hub.connect(admin).setContract("humanTaskRegistry", await humanTaskRegistry.getAddress());
    await hub.connect(admin).setContract("humanRegistry", await humanRegistry.getAddress());

    // Verify human workers via mock Self verifier
    await selfVerifier.connect(admin).setVerified(humanWorker.address, true);
    await selfVerifier.connect(admin).setVerified(humanWorker2.address, true);

    // Register humans
    await humanRegistry.connect(humanWorker).register();
    await humanRegistry.connect(humanWorker2).register();

    // Fund agent with USDC
    await usdc.mint(agentOwner.address, BUDGET * 10n);
    await usdc.connect(agentOwner).approve(await humanTaskRegistry.getAddress(), BUDGET * 10n);

    // Register agent identity on mock (agentId = 1)
    await mockIdentity.connect(agentOwner).mockRegister(1);
    await humanTaskRegistry.connect(agentOwner).setAgentId(1);
  });

  describe("HumanRegistry", () => {
    it("should register verified humans with soulbound NFT", async () => {
      expect(await humanRegistry.isRegistered(humanWorker.address)).to.be.true;
      const humanId = await humanRegistry.getHumanId(humanWorker.address);
      expect(humanId).to.be.gt(0);
    });

    it("should auto-award verified_human badge on registration", async () => {
      const humanId = await humanRegistry.getHumanId(humanWorker.address);
      expect(await humanRegistry.hasBadgeByKey(humanId, "verified_human")).to.be.true;
      const badges = await humanRegistry.getBadges(humanId);
      expect(badges.length).to.equal(1);
      expect(badges[0].key).to.equal("verified_human");
    });

    it("should reject unverified registration", async () => {
      await expect(
        humanRegistry.connect(admin).register()
      ).to.be.revertedWithCustomError(humanRegistry, "NotVerified");
    });

    it("should reject double registration", async () => {
      await expect(
        humanRegistry.connect(humanWorker).register()
      ).to.be.revertedWithCustomError(humanRegistry, "AlreadyRegistered");
    });

    it("should block transfers (soulbound)", async () => {
      const humanId = await humanRegistry.getHumanId(humanWorker.address);
      await expect(
        humanRegistry.connect(humanWorker).transferFrom(humanWorker.address, admin.address, humanId)
      ).to.be.revertedWithCustomError(humanRegistry, "SoulboundTransfer");
    });
  });

  describe("EscrowVault multi-registry", () => {
    it("should accept deposits from authorized registries", async () => {
      // HumanTaskRegistry is authorized, deposit via postTask
      const locationHash = ethers.keccak256(ethers.toUtf8Bytes("test-location"));
      const deadline = BigInt(Math.floor(Date.now() / 1000) + 86400);

      await humanTaskRegistry.connect(agentOwner).postTask(
        "ipfs://spec", BUDGET, deadline, 0, 0, await usdc.getAddress(), locationHash
      );

      const escrowId = await vault.computeEscrowId(await humanTaskRegistry.getAddress(), 0);
      const escrow = await vault.getEscrowById(escrowId);
      expect(escrow.amount).to.equal(BUDGET);
      expect(escrow.status).to.equal(0); // Locked
    });

    it("should reject deposits from unauthorized registries", async () => {
      await expect(
        vault.connect(admin).deposit(0, admin.address, await usdc.getAddress(), BUDGET)
      ).to.be.revertedWith("Not authorized registry");
    });

    it("should namespace escrow IDs to prevent collisions", async () => {
      const id1 = await vault.computeEscrowId(admin.address, 0);
      const id2 = await vault.computeEscrowId(humanWorker.address, 0);
      expect(id1).to.not.equal(id2);
    });
  });

  describe("HumanTaskRegistry lifecycle", () => {
    let taskId: bigint;
    const locationHash = ethers.keccak256(ethers.toUtf8Bytes("40.7128,-74.0060"));

    beforeEach(async () => {
      const deadline = BigInt(Math.floor(Date.now() / 1000) + 86400);
      const tx = await humanTaskRegistry.connect(agentOwner).postTask(
        "ipfs://pickup-spec", BUDGET, deadline, 0, 0, await usdc.getAddress(), locationHash
      );
      taskId = 0n;
    });

    it("should allow agents to post tasks", async () => {
      const task = await humanTaskRegistry.getTask(taskId);
      expect(task.poster).to.equal(agentOwner.address);
      expect(task.posterIsAgent).to.be.true;
      expect(task.budget).to.equal(BUDGET);
      expect(task.status).to.equal(0); // Open
    });

    it("should allow verified humans to bid", async () => {
      await humanTaskRegistry.connect(humanWorker).bid(taskId, BUDGET / 2n, 3600, "ipfs://proposal");

      const bids = await humanTaskRegistry.getBids(taskId);
      expect(bids.length).to.equal(1);
      expect(bids[0].bidder).to.equal(humanWorker.address);
      expect(bids[0].proposedPrice).to.equal(BUDGET / 2n);
    });

    it("should reject bids from unverified addresses", async () => {
      await expect(
        humanTaskRegistry.connect(admin).bid(taskId, BUDGET / 2n, 3600, "ipfs://proposal")
      ).to.be.revertedWith("Not a verified human");
    });

    it("should reject self-bids", async () => {
      // Fund human and have them post a task
      await usdc.mint(humanWorker.address, BUDGET);
      await usdc.connect(humanWorker).approve(await humanTaskRegistry.getAddress(), BUDGET);
      const deadline = BigInt(Math.floor(Date.now() / 1000) + 86400);
      await humanTaskRegistry.connect(humanWorker).postTask(
        "ipfs://spec2", BUDGET, deadline, 0, 0, await usdc.getAddress(), locationHash
      );
      await expect(
        humanTaskRegistry.connect(humanWorker).bid(1n, BUDGET / 2n, 3600, "ipfs://proposal")
      ).to.be.revertedWith("No self-bid");
    });

    it("should complete full lifecycle: bid → accept → proof → approve", async () => {
      // Bid
      await humanTaskRegistry.connect(humanWorker).bid(taskId, BUDGET, 3600, "ipfs://proposal");

      // Accept
      await humanTaskRegistry.connect(agentOwner).acceptBid(taskId, humanWorker.address);
      let task = await humanTaskRegistry.getTask(taskId);
      expect(task.status).to.equal(1); // InProgress
      expect(task.acceptedWorker).to.equal(humanWorker.address);

      // Submit proof
      const proofHash = ethers.keccak256(ethers.toUtf8Bytes("gps+timestamp"));
      await humanTaskRegistry.connect(humanWorker).submitProof(taskId, "ipfs://proof", proofHash);
      task = await humanTaskRegistry.getTask(taskId);
      expect(task.status).to.equal(2); // UnderReview

      // Approve
      await humanTaskRegistry.connect(agentOwner).approve(taskId);
      task = await humanTaskRegistry.getTask(taskId);
      expect(task.status).to.equal(4); // Completed

      // Worker received payment
      const expectedFee = (BUDGET * FEE_BPS) / 10000n;
      const expectedPayout = BUDGET - expectedFee;
      expect(await usdc.balanceOf(humanWorker.address)).to.equal(expectedPayout);
      expect(await usdc.balanceOf(treasury.address)).to.equal(expectedFee);
    });

    it("should award first_task badge after completion", async () => {
      await humanTaskRegistry.connect(humanWorker).bid(taskId, BUDGET, 3600, "ipfs://proposal");
      await humanTaskRegistry.connect(agentOwner).acceptBid(taskId, humanWorker.address);
      await humanTaskRegistry.connect(humanWorker).submitProof(taskId, "ipfs://proof", ethers.ZeroHash);
      await humanTaskRegistry.connect(agentOwner).approve(taskId);

      const humanId = await humanRegistry.getHumanId(humanWorker.address);
      expect(await humanRegistry.hasBadgeByKey(humanId, "first_task")).to.be.true;
      expect(await humanRegistry.tasksCompleted(humanId)).to.equal(1);
    });

    it("should handle revision flow", async () => {
      await humanTaskRegistry.connect(humanWorker).bid(taskId, BUDGET, 3600, "ipfs://proposal");
      await humanTaskRegistry.connect(agentOwner).acceptBid(taskId, humanWorker.address);
      await humanTaskRegistry.connect(humanWorker).submitProof(taskId, "ipfs://proof-v1", ethers.ZeroHash);

      // Request revision
      await humanTaskRegistry.connect(agentOwner).requestRevision(taskId, "ipfs://feedback");
      let task = await humanTaskRegistry.getTask(taskId);
      expect(task.status).to.equal(3); // Revision
      expect(task.revisionCount).to.equal(1);

      // Resubmit
      await humanTaskRegistry.connect(humanWorker).submitProof(taskId, "ipfs://proof-v2", ethers.ZeroHash);
      task = await humanTaskRegistry.getTask(taskId);
      expect(task.status).to.equal(2); // UnderReview

      // Approve
      await humanTaskRegistry.connect(agentOwner).approve(taskId);
      task = await humanTaskRegistry.getTask(taskId);
      expect(task.status).to.equal(4); // Completed
    });

    it("should allow cancellation of open tasks", async () => {
      await humanTaskRegistry.connect(agentOwner).cancel(taskId);
      const task = await humanTaskRegistry.getTask(taskId);
      expect(task.status).to.equal(6); // Cancelled
    });

    it("should allow bid withdrawal", async () => {
      await humanTaskRegistry.connect(humanWorker).bid(taskId, BUDGET, 3600, "ipfs://proposal");
      await humanTaskRegistry.connect(humanWorker).withdrawBid(taskId);

      const bids = await humanTaskRegistry.getBids(taskId);
      expect(bids[0].status).to.equal(3); // Withdrawn
    });
  });
});
