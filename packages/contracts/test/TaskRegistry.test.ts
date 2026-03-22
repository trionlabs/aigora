import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import {
  TaskRegistry,
  EscrowVault,
  AigoraHub,
  MockERC20,
} from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

// We deploy a mock ERC-8004 Identity Registry for testing
// since the real one is on Celo Sepolia. The mock simply returns
// the caller as owner and allows isAuthorizedOrOwner.
async function deployMockIdentityRegistry() {
  const factory = await ethers.getContractFactory("MockIdentityRegistry");
  const contract = await factory.deploy();
  await contract.waitForDeployment();
  return contract;
}

async function deployMockReputationRegistry() {
  const factory = await ethers.getContractFactory("MockReputationRegistry");
  const contract = await factory.deploy();
  await contract.waitForDeployment();
  return contract;
}

describe("TaskRegistry", () => {
  let hub: AigoraHub;
  let escrow: EscrowVault;
  let taskReg: TaskRegistry;
  let usdc: MockERC20;
  let mockIdentity: any;
  let mockReputation: any;

  let admin: SignerWithAddress;
  let treasury: SignerWithAddress;
  let poster: SignerWithAddress;
  let worker: SignerWithAddress;
  let worker2: SignerWithAddress;

  const FEE_BPS = 250n;
  const MAX_REVISIONS = 3n;
  const REVIEW_TIMEOUT = 86400n; // 1 day
  const SUBMISSION_TIMEOUT = 172800n; // 2 days
  const DISPUTE_TIMEOUT = 604800n; // 7 days
  const BID_DEPOSIT = ethers.parseUnits("1", 6);
  const BUDGET = ethers.parseUnits("100", 6);

  beforeEach(async () => {
    [admin, treasury, poster, worker, worker2] = await ethers.getSigners();

    // Deploy mock tokens
    const MockFactory = await ethers.getContractFactory("MockERC20");
    usdc = await MockFactory.deploy("USD Coin", "USDC");

    // Deploy hub
    const HubFactory = await ethers.getContractFactory("AigoraHub");
    hub = await HubFactory.deploy(FEE_BPS, MAX_REVISIONS, REVIEW_TIMEOUT, SUBMISSION_TIMEOUT);

    // Deploy mock ERC-8004 registries
    mockIdentity = await deployMockIdentityRegistry();
    mockReputation = await deployMockReputationRegistry();

    // Deploy escrow
    const EscrowFactory = await ethers.getContractFactory("EscrowVault");
    escrow = await EscrowFactory.deploy(
      await hub.getAddress(),
      treasury.address
    );

    // Deploy task registry with ERC-8004 mock addresses
    const TaskFactory = await ethers.getContractFactory("TaskRegistry");
    taskReg = await TaskFactory.deploy(
      await hub.getAddress(),
      await mockIdentity.getAddress(),
      await mockReputation.getAddress(),
      await escrow.getAddress(),
      BID_DEPOSIT
    );

    // Wire escrow to task registry
    await escrow
      .connect(admin)
      .setTaskRegistry(await taskReg.getAddress());

    // Register agent IDs on mock identity registry
    await mockIdentity.connect(poster).mockRegister(1);
    await mockIdentity.connect(worker).mockRegister(2);
    await mockIdentity.connect(worker2).mockRegister(3);

    // Set agent IDs on task registry
    await taskReg.connect(poster).setAgentId(1);
    await taskReg.connect(worker).setAgentId(2);
    await taskReg.connect(worker2).setAgentId(3);

    // Fund agents with USDC
    await usdc.mint(poster.address, BUDGET * 10n);
    await usdc.mint(worker.address, BID_DEPOSIT * 10n);
    await usdc.mint(worker2.address, BID_DEPOSIT * 10n);

    // Approve task registry for spending
    const taskRegAddr = await taskReg.getAddress();
    await usdc.connect(poster).approve(taskRegAddr, BUDGET * 10n);
    await usdc.connect(worker).approve(taskRegAddr, BID_DEPOSIT * 10n);
    await usdc.connect(worker2).approve(taskRegAddr, BID_DEPOSIT * 10n);
  });

  async function postDefaultTask(): Promise<bigint> {
    const deadline = BigInt(await time.latest()) + 86400n;
    await taskReg
      .connect(poster)
      .postTask(
        "ipfs://spec",
        BUDGET,
        deadline,
        0, // DataCollection
        0, // min reputation
        await usdc.getAddress()
      );
    return 0n; // first task ID
  }

  describe("postTask", () => {
    it("should create a task and lock budget in escrow", async () => {
      const taskId = await postDefaultTask();
      const task = await taskReg.getTask(taskId);

      expect(task.poster).to.equal(poster.address);
      expect(task.budget).to.equal(BUDGET);
      expect(task.status).to.equal(0); // Open
      expect(task.specIPFS).to.equal("ipfs://spec");
    });

    it("should allow posting without agentId", async () => {
      // admin never called setAgentId
      await usdc.mint(admin.address, BUDGET);
      const taskRegAddr = await taskReg.getAddress();
      await usdc.connect(admin).approve(taskRegAddr, BUDGET);
      const deadline = BigInt(await time.latest()) + 86400n;
      await expect(
        taskReg.connect(admin).postTask("ipfs://spec", BUDGET, deadline, 0, 0, await usdc.getAddress())
      ).to.not.be.reverted;
    });

    it("should reject past deadline", async () => {
      const pastDeadline = BigInt(await time.latest()) - 1n;
      await expect(
        taskReg
          .connect(poster)
          .postTask("ipfs://spec", BUDGET, pastDeadline, 0, 0, await usdc.getAddress())
      ).to.be.revertedWith("Invalid deadline");
    });
  });

  describe("bid", () => {
    it("should submit a bid with deposit", async () => {
      await postDefaultTask();
      await taskReg.connect(worker).bid(0, BUDGET / 2n, 3600, "");

      const bids = await taskReg.getBids(0);
      expect(bids.length).to.equal(1);
      expect(bids[0].bidder).to.equal(worker.address);
      expect(bids[0].proposedPrice).to.equal(BUDGET / 2n);
    });

    it("should prevent double bid", async () => {
      await postDefaultTask();
      await taskReg.connect(worker).bid(0, BUDGET / 2n, 3600, "");
      await expect(
        taskReg.connect(worker).bid(0, BUDGET / 3n, 3600, "")
      ).to.be.revertedWith("Already bid");
    });

    it("should reject bid exceeding budget", async () => {
      await postDefaultTask();
      await expect(
        taskReg.connect(worker).bid(0, BUDGET + 1n, 3600, "")
      ).to.be.revertedWith("Price exceeds budget");
    });

    it("should store proposalIPFS in bid", async () => {
      await postDefaultTask();
      await taskReg.connect(worker).bid(0, BUDGET / 2n, 3600, "ipfs://proposal-abc");

      const bids = await taskReg.getBids(0);
      expect(bids[0].proposalIPFS).to.equal("ipfs://proposal-abc");
    });

    it("should prevent self-bid (poster bidding on own task)", async () => {
      await postDefaultTask();
      await usdc.mint(poster.address, BID_DEPOSIT);
      await expect(
        taskReg.connect(poster).bid(0, BUDGET / 2n, 3600, "")
      ).to.be.revertedWith("No self-bid");
    });

    it("should reject bid without agentId", async () => {
      await postDefaultTask();
      // admin never called setAgentId
      await usdc.mint(admin.address, BID_DEPOSIT);
      const taskRegAddr = await taskReg.getAddress();
      await usdc.connect(admin).approve(taskRegAddr, BID_DEPOSIT);
      await expect(
        taskReg.connect(admin).bid(0, BUDGET / 2n, 3600, "")
      ).to.be.revertedWith("Set agentId first");
    });
  });

  describe("withdrawBid", () => {
    it("should allow bidder to withdraw from open task", async () => {
      await postDefaultTask();
      await taskReg.connect(worker).bid(0, BUDGET / 2n, 3600, "");

      const before = await usdc.balanceOf(worker.address);
      await taskReg.connect(worker).withdrawBid(0);
      const after_ = await usdc.balanceOf(worker.address);

      expect(after_ - before).to.equal(BID_DEPOSIT);
    });

    it("should reject withdraw from non-open task", async () => {
      await postDefaultTask();
      await taskReg.connect(worker).bid(0, BUDGET, 3600, "");
      await taskReg.connect(poster).acceptBid(0, worker.address);

      await expect(
        taskReg.connect(worker).withdrawBid(0)
      ).to.be.revertedWith("Not open");
    });
  });

  describe("acceptBid", () => {
    beforeEach(async () => {
      await postDefaultTask();
      await taskReg.connect(worker).bid(0, BUDGET / 2n, 3600, "");
      await taskReg.connect(worker2).bid(0, BUDGET / 3n, 7200, "");
    });

    it("should accept bid and move to InProgress", async () => {
      await taskReg.connect(poster).acceptBid(0, worker.address);
      const task = await taskReg.getTask(0);
      expect(task.status).to.equal(1); // InProgress
      expect(task.acceptedBidder).to.equal(worker.address);
    });

    it("should refund rejected bidders' deposits", async () => {
      const before = await usdc.balanceOf(worker2.address);
      await taskReg.connect(poster).acceptBid(0, worker.address);
      const after_ = await usdc.balanceOf(worker2.address);
      expect(after_ - before).to.equal(BID_DEPOSIT);
    });

    it("should reject non-poster accepting bid", async () => {
      await expect(
        taskReg.connect(worker).acceptBid(0, worker.address)
      ).to.be.revertedWith("Not poster");
    });

    it("should reject accepting non-existent bidder", async () => {
      await expect(
        taskReg.connect(poster).acceptBid(0, admin.address)
      ).to.be.revertedWith("No bid from bidder");
    });
  });

  describe("submitWork + approve", () => {
    beforeEach(async () => {
      await postDefaultTask();
      await taskReg.connect(worker).bid(0, BUDGET, 3600, "");
      await taskReg.connect(poster).acceptBid(0, worker.address);
    });

    it("should submit work and move to UnderReview", async () => {
      await taskReg.connect(worker).submitWork(0, "ipfs://result");
      const task = await taskReg.getTask(0);
      expect(task.status).to.equal(2); // UnderReview
      expect(task.deliverableIPFS).to.equal("ipfs://result");
    });

    it("should approve and release escrow to worker", async () => {
      await taskReg.connect(worker).submitWork(0, "ipfs://result");
      const fee = (BUDGET * FEE_BPS) / 10000n;
      const expectedPayout = BUDGET - fee;

      const before = await usdc.balanceOf(worker.address);
      await taskReg.connect(poster).approve(0);
      const after_ = await usdc.balanceOf(worker.address);

      // Worker gets payout + bid deposit refund
      expect(after_ - before).to.equal(expectedPayout + BID_DEPOSIT);

      const task = await taskReg.getTask(0);
      expect(task.status).to.equal(4); // Completed
    });

    it("should reject submit from non-bidder", async () => {
      await expect(
        taskReg.connect(worker2).submitWork(0, "ipfs://result")
      ).to.be.revertedWith("Not accepted bidder");
    });
  });

  describe("requestRevision", () => {
    beforeEach(async () => {
      await postDefaultTask();
      await taskReg.connect(worker).bid(0, BUDGET, 3600, "");
      await taskReg.connect(poster).acceptBid(0, worker.address);
      await taskReg.connect(worker).submitWork(0, "ipfs://result-v1");
    });

    it("should request revision and allow resubmit", async () => {
      await taskReg.connect(poster).requestRevision(0, "ipfs://feedback");
      const task = await taskReg.getTask(0);
      expect(task.status).to.equal(3); // Revision
      expect(task.revisionCount).to.equal(1);

      // Worker resubmits
      await taskReg.connect(worker).submitWork(0, "ipfs://result-v2");
      const updated = await taskReg.getTask(0);
      expect(updated.status).to.equal(2); // UnderReview
      expect(updated.deliverableIPFS).to.equal("ipfs://result-v2");
    });

    it("should reject revision after max reached", async () => {
      for (let i = 0; i < 3; i++) {
        await taskReg.connect(poster).requestRevision(0, `ipfs://fb${i}`);
        await taskReg.connect(worker).submitWork(0, `ipfs://v${i + 2}`);
      }
      // 4th revision should fail (max is 3)
      await expect(
        taskReg.connect(poster).requestRevision(0, "ipfs://fb3")
      ).to.be.revertedWith("Max revisions reached");
    });
  });

  describe("triggerAutoApprove", () => {
    beforeEach(async () => {
      await postDefaultTask();
      await taskReg.connect(worker).bid(0, BUDGET, 3600, "");
      await taskReg.connect(poster).acceptBid(0, worker.address);
      await taskReg.connect(worker).submitWork(0, "ipfs://result");
    });

    it("should auto-approve after review timeout", async () => {
      await time.increase(86400); // 1 day
      await taskReg.triggerAutoApprove(0);
      const task = await taskReg.getTask(0);
      expect(task.status).to.equal(5); // AutoApproved
    });

    it("should reject auto-approve before timeout", async () => {
      await expect(taskReg.triggerAutoApprove(0)).to.be.revertedWith(
        "Review period active"
      );
    });
  });

  describe("cancel", () => {
    it("should cancel open task and refund escrow", async () => {
      await postDefaultTask();
      const before = await usdc.balanceOf(poster.address);
      await taskReg.connect(poster).cancel(0);
      const after_ = await usdc.balanceOf(poster.address);
      expect(after_ - before).to.equal(BUDGET);

      const task = await taskReg.getTask(0);
      expect(task.status).to.equal(6); // Cancelled
    });

    it("should reject cancel on in-progress task before submission deadline", async () => {
      await postDefaultTask();
      await taskReg.connect(worker).bid(0, BUDGET, 3600, "");
      await taskReg.connect(poster).acceptBid(0, worker.address);
      await expect(
        taskReg.connect(poster).cancel(0)
      ).to.be.revertedWith("Cannot cancel");
    });
  });

  describe("expireTask", () => {
    it("should expire task after deadline passes", async () => {
      await postDefaultTask();
      await taskReg.connect(worker).bid(0, BUDGET, 3600, "");
      await taskReg.connect(poster).acceptBid(0, worker.address);

      // Advance time past deadline
      await time.increase(86401);

      const posterBefore = await usdc.balanceOf(poster.address);
      const workerBefore = await usdc.balanceOf(worker.address);
      await taskReg.expireTask(0);

      const task = await taskReg.getTask(0);
      expect(task.status).to.equal(7); // Expired

      // Poster gets budget back
      const posterAfter = await usdc.balanceOf(poster.address);
      expect(posterAfter - posterBefore).to.equal(BUDGET);

      // Worker gets deposit back
      const workerAfter = await usdc.balanceOf(worker.address);
      expect(workerAfter - workerBefore).to.equal(BID_DEPOSIT);
    });

    it("should reject expiry before deadline", async () => {
      await postDefaultTask();
      await taskReg.connect(worker).bid(0, BUDGET, 3600, "");
      await taskReg.connect(poster).acceptBid(0, worker.address);

      await expect(taskReg.expireTask(0)).to.be.revertedWith(
        "Deadline not passed"
      );
    });

    it("should reject expiry on open task", async () => {
      await postDefaultTask();
      await time.increase(86401);
      await expect(taskReg.expireTask(0)).to.be.revertedWith(
        "Wrong status for expiry"
      );
    });
  });

  describe("disputeTask", () => {
    beforeEach(async () => {
      await postDefaultTask();
      await taskReg.connect(worker).bid(0, BUDGET, 3600, "");
      await taskReg.connect(poster).acceptBid(0, worker.address);
      await taskReg.connect(worker).submitWork(0, "ipfs://result");
    });

    it("should create dispute on under-review task", async () => {
      await taskReg.connect(poster).disputeTask(0);
      const task = await taskReg.getTask(0);
      expect(task.status).to.equal(8); // Disputed
    });

    it("should allow worker to dispute", async () => {
      await taskReg.connect(worker).disputeTask(0);
      const task = await taskReg.getTask(0);
      expect(task.status).to.equal(8); // Disputed
    });

    it("should reject dispute from unrelated address", async () => {
      await expect(
        taskReg.connect(admin).disputeTask(0)
      ).to.be.revertedWith("Not poster or worker");
    });
  });

  describe("resolveDispute (end-to-end)", () => {
    let disputeResolver: any;

    beforeEach(async () => {
      // Deploy DisputeResolver and wire it through AigoraHub
      const DRFactory = await ethers.getContractFactory("DisputeResolver");
      disputeResolver = await DRFactory.deploy(await hub.getAddress(), admin.address, DISPUTE_TIMEOUT);
      await hub.connect(admin).setContract("disputeResolver", await disputeResolver.getAddress());
      await hub.connect(admin).setContract("taskRegistry", await taskReg.getAddress());

      // Create task → bid → accept → submit → dispute
      await postDefaultTask();
      await taskReg.connect(worker).bid(0, BUDGET, 3600, "");
      await taskReg.connect(poster).acceptBid(0, worker.address);
      await taskReg.connect(worker).submitWork(0, "ipfs://result");
      await taskReg.connect(poster).disputeTask(0);
    });

    it("FavorWorker: worker gets payout + deposit, poster gets nothing", async () => {
      const fee = (BUDGET * FEE_BPS) / 10000n;
      const expectedPayout = BUDGET - fee;

      const workerBefore = await usdc.balanceOf(worker.address);
      const posterBefore = await usdc.balanceOf(poster.address);

      // DisputeResolver → TaskRegistry.resolveDispute → EscrowVault.resolveDispute
      await disputeResolver.connect(admin).resolveDispute(1, 2); // disputeId=1, FavorWorker=2

      const workerAfter = await usdc.balanceOf(worker.address);
      const posterAfter = await usdc.balanceOf(poster.address);

      // Worker gets payout + bid deposit refund
      expect(workerAfter - workerBefore).to.equal(expectedPayout + BID_DEPOSIT);
      // Poster gets nothing
      expect(posterAfter - posterBefore).to.equal(0n);

      const task = await taskReg.getTask(0);
      expect(task.status).to.equal(4); // Completed
    });

    it("FavorPoster: poster gets full budget, worker gets deposit back", async () => {
      const workerBefore = await usdc.balanceOf(worker.address);
      const posterBefore = await usdc.balanceOf(poster.address);

      await disputeResolver.connect(admin).resolveDispute(1, 1); // FavorPoster=1

      const workerAfter = await usdc.balanceOf(worker.address);
      const posterAfter = await usdc.balanceOf(poster.address);

      // Poster gets full budget back (no fee)
      expect(posterAfter - posterBefore).to.equal(BUDGET);
      // Worker gets bid deposit refund (not a penalty)
      expect(workerAfter - workerBefore).to.equal(BID_DEPOSIT);

      const task = await taskReg.getTask(0);
      expect(task.status).to.equal(6); // Cancelled
    });

    it("Split: poster gets half, worker gets half minus fee + deposit", async () => {
      const halfAmount = BUDGET / 2n;
      const halfFee = (BUDGET * FEE_BPS) / 10000n / 2n;
      const workerExpected = halfAmount - halfFee;
      const posterExpected = BUDGET - halfAmount; // other half

      const workerBefore = await usdc.balanceOf(worker.address);
      const posterBefore = await usdc.balanceOf(poster.address);

      await disputeResolver.connect(admin).resolveDispute(1, 3); // Split=3

      const workerAfter = await usdc.balanceOf(worker.address);
      const posterAfter = await usdc.balanceOf(poster.address);

      // Worker gets half minus fee + bid deposit
      expect(workerAfter - workerBefore).to.equal(workerExpected + BID_DEPOSIT);
      // Poster gets their half (no fee deducted)
      expect(posterAfter - posterBefore).to.equal(posterExpected);

      const task = await taskReg.getTask(0);
      expect(task.status).to.equal(4); // Completed
    });

    it("should leave zero balance in TaskRegistry after resolution", async () => {
      await disputeResolver.connect(admin).resolveDispute(1, 3); // Split

      const taskRegBalance = await usdc.balanceOf(await taskReg.getAddress());
      expect(taskRegBalance).to.equal(0n);
    });

    it("should auto-split after dispute timeout", async () => {
      await time.increase(Number(DISPUTE_TIMEOUT) + 1);
      await disputeResolver.timeoutDispute(1);

      const task = await taskReg.getTask(0);
      expect(task.status).to.equal(4); // Completed (Split resolves as Completed)
    });

    it("should reject timeoutDispute before timeout", async () => {
      await expect(
        disputeResolver.timeoutDispute(1)
      ).to.be.revertedWith("Timeout not reached");
    });
  });

  describe("postTask IPFS validation", () => {
    it("should reject empty specIPFS", async () => {
      const deadline = BigInt(await time.latest()) + 86400n;
      await expect(
        taskReg.connect(poster).postTask("", BUDGET, deadline, 0, 0, await usdc.getAddress())
      ).to.be.revertedWith("Empty spec IPFS");
    });
  });

  describe("submissionDeadline", () => {
    beforeEach(async () => {
      await postDefaultTask();
      await taskReg.connect(worker).bid(0, BUDGET, 3600, "");
    });

    it("should set submissionDeadline on acceptBid", async () => {
      await taskReg.connect(poster).acceptBid(0, worker.address);
      const task = await taskReg.getTask(0);
      expect(task.submissionDeadline).to.be.greaterThan(0);
    });

    it("should allow submitWork before submissionDeadline", async () => {
      await taskReg.connect(poster).acceptBid(0, worker.address);
      await expect(
        taskReg.connect(worker).submitWork(0, "ipfs://result")
      ).to.not.be.reverted;
    });

    it("should reject submitWork after submissionDeadline", async () => {
      await taskReg.connect(poster).acceptBid(0, worker.address);
      await time.increase(Number(SUBMISSION_TIMEOUT) + 1);
      await expect(
        taskReg.connect(worker).submitWork(0, "ipfs://result")
      ).to.be.revertedWith("Submission deadline passed");
    });
  });

  describe("expireSubmission", () => {
    beforeEach(async () => {
      await postDefaultTask();
      await taskReg.connect(worker).bid(0, BUDGET, 3600, "");
      await taskReg.connect(poster).acceptBid(0, worker.address);
    });

    it("should expire InProgress task after submission deadline", async () => {
      await time.increase(Number(SUBMISSION_TIMEOUT) + 1);

      const posterBefore = await usdc.balanceOf(poster.address);
      await taskReg.expireSubmission(0);
      const posterAfter = await usdc.balanceOf(poster.address);

      expect(posterAfter - posterBefore).to.equal(BUDGET);

      const task = await taskReg.getTask(0);
      expect(task.status).to.equal(7); // Expired
    });

    it("should NOT refund worker deposit on submission expiry (abandonment penalty)", async () => {
      await time.increase(Number(SUBMISSION_TIMEOUT) + 1);

      const workerBefore = await usdc.balanceOf(worker.address);
      await taskReg.expireSubmission(0);
      const workerAfter = await usdc.balanceOf(worker.address);

      expect(workerAfter - workerBefore).to.equal(0n);
    });

    it("should reject expireSubmission before deadline", async () => {
      await expect(taskReg.expireSubmission(0)).to.be.revertedWith("Not overdue");
    });

    it("should reject expireSubmission on Open task", async () => {
      // Post a second task that stays Open
      const deadline = BigInt(await time.latest()) + 86400n;
      await taskReg.connect(poster).postTask("ipfs://spec2", BUDGET, deadline, 0, 0, await usdc.getAddress());
      await time.increase(Number(SUBMISSION_TIMEOUT) + 1);
      await expect(taskReg.expireSubmission(1)).to.be.revertedWith("Wrong status");
    });
  });

  describe("cancel overdue InProgress task", () => {
    beforeEach(async () => {
      await postDefaultTask();
      await taskReg.connect(worker).bid(0, BUDGET, 3600, "");
      await taskReg.connect(poster).acceptBid(0, worker.address);
    });

    it("should allow poster to cancel InProgress task after submission deadline", async () => {
      await time.increase(Number(SUBMISSION_TIMEOUT) + 1);

      const posterBefore = await usdc.balanceOf(poster.address);
      await taskReg.connect(poster).cancel(0);
      const posterAfter = await usdc.balanceOf(poster.address);

      expect(posterAfter - posterBefore).to.equal(BUDGET);
      const task = await taskReg.getTask(0);
      expect(task.status).to.equal(6); // Cancelled
    });

    it("should reject cancel before submission deadline", async () => {
      await expect(
        taskReg.connect(poster).cancel(0)
      ).to.be.revertedWith("Cannot cancel");
    });
  });

  describe("AigoraHub bounds", () => {
    it("should reject maxRevisions above 10", async () => {
      const HubFactory = await ethers.getContractFactory("AigoraHub");
      await expect(
        HubFactory.deploy(FEE_BPS, 11, REVIEW_TIMEOUT, SUBMISSION_TIMEOUT)
      ).to.be.revertedWith("Revisions OOB");
    });

    it("should reject maxRevisions below 1", async () => {
      const HubFactory = await ethers.getContractFactory("AigoraHub");
      await expect(
        HubFactory.deploy(FEE_BPS, 0, REVIEW_TIMEOUT, SUBMISSION_TIMEOUT)
      ).to.be.revertedWith("Revisions OOB");
    });

    it("should reject reviewTimeout below 1 hour", async () => {
      const HubFactory = await ethers.getContractFactory("AigoraHub");
      await expect(
        HubFactory.deploy(FEE_BPS, MAX_REVISIONS, 100, SUBMISSION_TIMEOUT)
      ).to.be.revertedWith("Review timeout OOB");
    });

    it("should reject submissionTimeout above 30 days", async () => {
      const HubFactory = await ethers.getContractFactory("AigoraHub");
      await expect(
        HubFactory.deploy(FEE_BPS, MAX_REVISIONS, REVIEW_TIMEOUT, 2592001)
      ).to.be.revertedWith("Submission timeout OOB");
    });
  });

  describe("DisputeResolver constructor", () => {
    it("should grant VALIDATOR_ROLE to initial validator", async () => {
      const DRFactory = await ethers.getContractFactory("DisputeResolver");
      const dr = await DRFactory.deploy(await hub.getAddress(), admin.address, DISPUTE_TIMEOUT);
      const VALIDATOR_ROLE = await dr.VALIDATOR_ROLE();
      expect(await dr.hasRole(VALIDATOR_ROLE, admin.address)).to.be.true;
    });

    it("should reject zero address validator", async () => {
      const DRFactory = await ethers.getContractFactory("DisputeResolver");
      await expect(
        DRFactory.deploy(await hub.getAddress(), ethers.ZeroAddress, DISPUTE_TIMEOUT)
      ).to.be.revertedWith("Zero validator");
    });

    it("should reject dispute timeout out of bounds", async () => {
      const DRFactory = await ethers.getContractFactory("DisputeResolver");
      await expect(
        DRFactory.deploy(await hub.getAddress(), admin.address, 100)
      ).to.be.revertedWith("Dispute timeout OOB");
    });
  });
});
