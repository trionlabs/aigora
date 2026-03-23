import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import {
  TaskRegistry,
  EscrowVault,
  AigoraHub,
  MockERC20,
  DisputeResolver,
} from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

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

describe("Security & Edge Cases", () => {
  let hub: AigoraHub;
  let escrow: EscrowVault;
  let taskReg: TaskRegistry;
  let disputeResolver: DisputeResolver;
  let usdc: MockERC20;
  let mockIdentity: any;
  let mockReputation: any;

  let admin: SignerWithAddress;
  let treasury: SignerWithAddress;
  let poster: SignerWithAddress;
  let worker: SignerWithAddress;
  let worker2: SignerWithAddress;
  let random: SignerWithAddress;

  const FEE_BPS = 250n;
  const MAX_REVISIONS = 3n;
  const REVIEW_TIMEOUT = 86400n; // 1 day
  const SUBMISSION_TIMEOUT = 172800n; // 2 days
  const DISPUTE_TIMEOUT = 604800n; // 7 days
  const BID_DEPOSIT = ethers.parseUnits("1", 6);
  const BUDGET = ethers.parseUnits("100", 6);

  beforeEach(async () => {
    [admin, treasury, poster, worker, worker2, random] =
      await ethers.getSigners();

    // Deploy mock tokens
    const MockFactory = await ethers.getContractFactory("MockERC20");
    usdc = await MockFactory.deploy("USD Coin", "USDC");

    // Deploy hub
    const HubFactory = await ethers.getContractFactory("AigoraHub");
    hub = await HubFactory.deploy(
      FEE_BPS,
      MAX_REVISIONS,
      REVIEW_TIMEOUT,
      SUBMISSION_TIMEOUT
    );

    // Deploy mock ERC-8004 registries
    mockIdentity = await deployMockIdentityRegistry();
    mockReputation = await deployMockReputationRegistry();

    // Deploy escrow
    const EscrowFactory = await ethers.getContractFactory("EscrowVault");
    escrow = await EscrowFactory.deploy(
      await hub.getAddress(),
      treasury.address
    );

    // Deploy task registry
    const TaskFactory = await ethers.getContractFactory("TaskRegistry");
    taskReg = await TaskFactory.deploy(
      await hub.getAddress(),
      await mockIdentity.getAddress(),
      await mockReputation.getAddress(),
      await escrow.getAddress(),
      BID_DEPOSIT
    );

    // Deploy dispute resolver
    const DRFactory = await ethers.getContractFactory("DisputeResolver");
    disputeResolver = await DRFactory.deploy(
      await hub.getAddress(),
      admin.address,
      DISPUTE_TIMEOUT
    );

    // Wire everything
    await escrow
      .connect(admin)
      .setTaskRegistry(await taskReg.getAddress());
    await hub
      .connect(admin)
      .setContract("disputeResolver", await disputeResolver.getAddress());
    await hub
      .connect(admin)
      .setContract("taskRegistry", await taskReg.getAddress());

    // Register agent IDs on mock identity registry
    await mockIdentity.connect(poster).mockRegister(1);
    await mockIdentity.connect(worker).mockRegister(2);
    await mockIdentity.connect(worker2).mockRegister(3);

    // Set agent IDs on task registry
    await taskReg.connect(poster).setAgentId(1);
    await taskReg.connect(worker).setAgentId(2);
    await taskReg.connect(worker2).setAgentId(3);

    // Fund agents with USDC
    await usdc.mint(poster.address, BUDGET * 20n);
    await usdc.mint(worker.address, BID_DEPOSIT * 20n);
    await usdc.mint(worker2.address, BID_DEPOSIT * 20n);
    await usdc.mint(random.address, BUDGET * 5n);

    // Approve task registry for spending
    const taskRegAddr = await taskReg.getAddress();
    await usdc.connect(poster).approve(taskRegAddr, BUDGET * 20n);
    await usdc.connect(worker).approve(taskRegAddr, BID_DEPOSIT * 20n);
    await usdc.connect(worker2).approve(taskRegAddr, BID_DEPOSIT * 20n);
    await usdc.connect(random).approve(taskRegAddr, BUDGET * 5n);
  });

  // ── Helpers ──────────────────────────────────────────────────────────

  async function postDefaultTask(): Promise<bigint> {
    const deadline = BigInt(await time.latest()) + 86400n;
    const tx = await taskReg
      .connect(poster)
      .postTask(
        "ipfs://spec",
        BUDGET,
        deadline,
        0,
        0,
        await usdc.getAddress()
      );
    await tx.wait();
    return (await taskReg.totalTasks()) - 1n;
  }

  async function postTaskWithReputation(minRep: bigint): Promise<bigint> {
    const deadline = BigInt(await time.latest()) + 86400n;
    const tx = await taskReg
      .connect(poster)
      .postTask(
        "ipfs://spec",
        BUDGET,
        deadline,
        0,
        minRep,
        await usdc.getAddress()
      );
    await tx.wait();
    return (await taskReg.totalTasks()) - 1n;
  }

  /** Post task, bid, accept -> InProgress */
  async function progressToInProgress(): Promise<bigint> {
    const taskId = await postDefaultTask();
    await taskReg.connect(worker).bid(taskId, BUDGET, 3600, "ipfs://proposal");
    await taskReg.connect(poster).acceptBid(taskId, worker.address);
    return taskId;
  }

  /** Post task, bid, accept, submit -> UnderReview */
  async function progressToUnderReview(): Promise<bigint> {
    const taskId = await progressToInProgress();
    await taskReg
      .connect(worker)
      .submitWork(taskId, "ipfs://deliverable");
    return taskId;
  }

  /** Post task, bid, accept, submit, approve -> Completed */
  async function progressToCompleted(): Promise<bigint> {
    const taskId = await progressToUnderReview();
    await taskReg.connect(poster).approve(taskId);
    return taskId;
  }

  /** Post task, bid, accept, submit, dispute -> Disputed */
  async function progressToDisputed(): Promise<bigint> {
    const taskId = await progressToUnderReview();
    await taskReg.connect(poster).disputeTask(taskId);
    return taskId;
  }

  // ── 1. IPFS Edge Cases ──────────────────────────────────────────────

  describe("IPFS edge cases", () => {
    it("should reject postTask with empty specIPFS", async () => {
      const deadline = BigInt(await time.latest()) + 86400n;
      await expect(
        taskReg
          .connect(poster)
          .postTask("", BUDGET, deadline, 0, 0, await usdc.getAddress())
      ).to.be.revertedWith("Empty spec IPFS");
    });

    it("should allow bid with empty proposalIPFS", async () => {
      const taskId = await postDefaultTask();
      // Contract does not validate proposalIPFS — documenting this gap
      await expect(
        taskReg.connect(worker).bid(taskId, BUDGET / 2n, 3600, "")
      ).to.not.be.reverted;

      const bids = await taskReg.getBids(taskId);
      expect(bids[0].proposalIPFS).to.equal("");
    });

    it("should allow submitWork with empty deliverableIPFS", async () => {
      const taskId = await progressToInProgress();
      // Contract does not validate deliverableIPFS — documenting this gap
      await expect(
        taskReg.connect(worker).submitWork(taskId, "")
      ).to.not.be.reverted;

      const task = await taskReg.getTask(taskId);
      expect(task.deliverableIPFS).to.equal("");
    });

    it("should allow requestRevision with empty feedbackIPFS", async () => {
      const taskId = await progressToUnderReview();
      // Contract does not validate feedbackIPFS — documenting this gap
      await expect(
        taskReg.connect(poster).requestRevision(taskId, "")
      ).to.not.be.reverted;

      const task = await taskReg.getTask(taskId);
      expect(task.status).to.equal(3); // Revision
    });

    it("should store very long IPFS string in postTask", async () => {
      // Gas griefing test: a 10KB IPFS string
      const longIPFS = "ipfs://" + "a".repeat(10000);
      const deadline = BigInt(await time.latest()) + 86400n;
      await expect(
        taskReg
          .connect(poster)
          .postTask(longIPFS, BUDGET, deadline, 0, 0, await usdc.getAddress())
      ).to.not.be.reverted;

      const task = await taskReg.getTask(0);
      expect(task.specIPFS).to.equal(longIPFS);
    });

    it("should store correct deliverableIPFS after resubmission", async () => {
      const taskId = await progressToUnderReview();

      // First deliverable
      let task = await taskReg.getTask(taskId);
      expect(task.deliverableIPFS).to.equal("ipfs://deliverable");

      // Revision -> resubmit overwrites
      await taskReg.connect(poster).requestRevision(taskId, "ipfs://feedback");
      await taskReg
        .connect(worker)
        .submitWork(taskId, "ipfs://deliverable-v2");

      task = await taskReg.getTask(taskId);
      expect(task.deliverableIPFS).to.equal("ipfs://deliverable-v2");
    });

    it("should track IPFS fields through full lifecycle", async () => {
      // postTask
      const deadline = BigInt(await time.latest()) + 86400n;
      await taskReg
        .connect(poster)
        .postTask(
          "ipfs://full-spec",
          BUDGET,
          deadline,
          0,
          0,
          await usdc.getAddress()
        );
      const taskId = 0n;

      let task = await taskReg.getTask(taskId);
      expect(task.specIPFS).to.equal("ipfs://full-spec");
      expect(task.deliverableIPFS).to.equal("");

      // bid with proposal
      await taskReg
        .connect(worker)
        .bid(taskId, BUDGET, 3600, "ipfs://my-proposal");
      const bids = await taskReg.getBids(taskId);
      expect(bids[0].proposalIPFS).to.equal("ipfs://my-proposal");

      // accept + submit
      await taskReg.connect(poster).acceptBid(taskId, worker.address);
      await taskReg
        .connect(worker)
        .submitWork(taskId, "ipfs://result-v1");

      task = await taskReg.getTask(taskId);
      expect(task.deliverableIPFS).to.equal("ipfs://result-v1");

      // revision
      await taskReg
        .connect(poster)
        .requestRevision(taskId, "ipfs://feedback-v1");
      task = await taskReg.getTask(taskId);
      expect(task.status).to.equal(3); // Revision

      // resubmit
      await taskReg
        .connect(worker)
        .submitWork(taskId, "ipfs://result-v2");
      task = await taskReg.getTask(taskId);
      expect(task.deliverableIPFS).to.equal("ipfs://result-v2");

      // approve
      await taskReg.connect(poster).approve(taskId);
      task = await taskReg.getTask(taskId);
      expect(task.status).to.equal(4); // Completed
      expect(task.specIPFS).to.equal("ipfs://full-spec");
      expect(task.deliverableIPFS).to.equal("ipfs://result-v2");
    });
  });

  // ── 2. Access Control Attacks ────────────────────────────────────────

  describe("access control attacks", () => {
    it("should reject worker calling approve", async () => {
      const taskId = await progressToUnderReview();
      await expect(
        taskReg.connect(worker).approve(taskId)
      ).to.be.revertedWith("Not poster");
    });

    it("should reject poster calling submitWork", async () => {
      const taskId = await progressToInProgress();
      await expect(
        taskReg.connect(poster).submitWork(taskId, "ipfs://hack")
      ).to.be.revertedWith("Not accepted bidder");
    });

    it("should reject random address calling approve", async () => {
      const taskId = await progressToUnderReview();
      await expect(
        taskReg.connect(random).approve(taskId)
      ).to.be.revertedWith("Not poster");
    });

    it("should reject random address calling requestRevision", async () => {
      const taskId = await progressToUnderReview();
      await expect(
        taskReg.connect(random).requestRevision(taskId, "ipfs://feedback")
      ).to.be.revertedWith("Not poster");
    });

    it("should reject random address calling cancel on active task", async () => {
      const taskId = await progressToInProgress();
      await time.increase(Number(SUBMISSION_TIMEOUT) + 1);
      await expect(
        taskReg.connect(random).cancel(taskId)
      ).to.be.revertedWith("Not poster");
    });

    it("should reject non-admin calling setTaskRegistry on escrow", async () => {
      await expect(
        escrow.connect(random).setTaskRegistry(random.address)
      ).to.be.revertedWith("Only hub admin");
    });

    it("should reject non-admin calling setTreasury on escrow", async () => {
      await expect(
        escrow.connect(random).setTreasury(random.address)
      ).to.be.revertedWith("Only hub admin");
    });

    it("should reject direct deposit call on escrow from non-TaskRegistry", async () => {
      await expect(
        escrow
          .connect(random)
          .deposit(999, random.address, await usdc.getAddress(), BUDGET)
      ).to.be.revertedWith("Only TaskRegistry");
    });

    it("should reject direct release call on escrow from non-TaskRegistry", async () => {
      await expect(
        escrow.connect(random).release(0)
      ).to.be.revertedWith("Only TaskRegistry");
    });

    it("should reject direct refund call on escrow from non-TaskRegistry", async () => {
      await expect(
        escrow.connect(random).refund(0)
      ).to.be.revertedWith("Only TaskRegistry");
    });

    it("should reject direct dispute call on escrow from non-TaskRegistry", async () => {
      await expect(
        escrow.connect(random).dispute(0)
      ).to.be.revertedWith("Only TaskRegistry");
    });

    it("should reject direct resolveDispute call on escrow from non-TaskRegistry", async () => {
      await expect(
        escrow.connect(random).resolveDispute(0, 1) // FavorPoster
      ).to.be.revertedWith("Only TaskRegistry");
    });

    it("should reject direct setBeneficiary call on escrow from non-TaskRegistry", async () => {
      await expect(
        escrow.connect(random).setBeneficiary(0, random.address)
      ).to.be.revertedWith("Only TaskRegistry");
    });

    it("should reject direct initiateDispute on DisputeResolver from non-TaskRegistry", async () => {
      await expect(
        disputeResolver.connect(random).initiateDispute(0)
      ).to.be.revertedWith("Only TaskRegistry");
    });
  });

  // ── 3. State Transition Violations ──────────────────────────────────

  describe("state transition violations", () => {
    it("should reject submitWork on Open task", async () => {
      const taskId = await postDefaultTask();
      await expect(
        taskReg.connect(worker).submitWork(taskId, "ipfs://result")
      ).to.be.revertedWith("Not accepted bidder");
    });

    it("should reject submitWork on Completed task", async () => {
      const taskId = await progressToCompleted();
      await expect(
        taskReg.connect(worker).submitWork(taskId, "ipfs://result")
      ).to.be.revertedWith("Wrong status");
    });

    it("should reject submitWork on Cancelled task", async () => {
      const taskId = await postDefaultTask();
      await taskReg.connect(poster).cancel(taskId);
      await expect(
        taskReg.connect(worker).submitWork(taskId, "ipfs://result")
      ).to.be.revertedWith("Not accepted bidder");
    });

    it("should reject approve on InProgress task", async () => {
      const taskId = await progressToInProgress();
      await expect(
        taskReg.connect(poster).approve(taskId)
      ).to.be.revertedWith("Not under review");
    });

    it("should reject approve on Completed task", async () => {
      const taskId = await progressToCompleted();
      await expect(
        taskReg.connect(poster).approve(taskId)
      ).to.be.revertedWith("Not under review");
    });

    it("should reject requestRevision on InProgress task", async () => {
      const taskId = await progressToInProgress();
      await expect(
        taskReg.connect(poster).requestRevision(taskId, "ipfs://fb")
      ).to.be.revertedWith("Not under review");
    });

    it("should reject dispute on Open task", async () => {
      const taskId = await postDefaultTask();
      await expect(
        taskReg.connect(poster).disputeTask(taskId)
      ).to.be.revertedWith("Not under review");
    });

    it("should reject dispute on InProgress task", async () => {
      const taskId = await progressToInProgress();
      await expect(
        taskReg.connect(poster).disputeTask(taskId)
      ).to.be.revertedWith("Not under review");
    });

    it("should reject dispute on Completed task", async () => {
      const taskId = await progressToCompleted();
      await expect(
        taskReg.connect(poster).disputeTask(taskId)
      ).to.be.revertedWith("Not under review");
    });

    it("should reject cancel on InProgress task before deadline", async () => {
      const taskId = await progressToInProgress();
      await expect(
        taskReg.connect(poster).cancel(taskId)
      ).to.be.revertedWith("Cannot cancel");
    });

    it("should reject acceptBid on InProgress task", async () => {
      const taskId = await progressToInProgress();
      // worker2 bid before accept would have changed state; bid on a fresh task instead
      // Since task is already InProgress, bidding is blocked too. Try acceptBid with worker2.
      await expect(
        taskReg.connect(poster).acceptBid(taskId, worker2.address)
      ).to.be.revertedWith("Not open");
    });

    it("should reject bid on non-Open task", async () => {
      const taskId = await progressToInProgress();
      await expect(
        taskReg.connect(worker2).bid(taskId, BUDGET / 2n, 3600, "")
      ).to.be.revertedWith("Not open");
    });

    it("should reject triggerAutoApprove on non-UnderReview task", async () => {
      const taskId = await progressToInProgress();
      await expect(
        taskReg.triggerAutoApprove(taskId)
      ).to.be.revertedWith("Not under review");
    });

    it("should reject triggerAutoApprove before reviewDeadline", async () => {
      const taskId = await progressToUnderReview();
      await expect(
        taskReg.triggerAutoApprove(taskId)
      ).to.be.revertedWith("Review period active");
    });
  });

  // ── 4. Financial Edge Cases ─────────────────────────────────────────

  describe("financial edge cases", () => {
    it("should calculate correct fee for 1 USDC budget (minimum)", async () => {
      const smallBudget = ethers.parseUnits("1", 6); // 1_000_000
      // fee = 1_000_000 * 250 / 10000 = 25000 (0.025 USDC)
      const deadline = BigInt(await time.latest()) + 86400n;
      await taskReg
        .connect(poster)
        .postTask(
          "ipfs://small",
          smallBudget,
          deadline,
          0,
          0,
          await usdc.getAddress()
        );

      const taskId = (await taskReg.totalTasks()) - 1n;
      const escrowData = await escrow.getEscrow(taskId);
      expect(escrowData.platformFee).to.equal(25000n); // 0.025 USDC with 6 decimals
    });

    it("should calculate correct fee for max budget", async () => {
      const maxBudget = ethers.parseUnits("1000000", 6); // 1M USDC
      await usdc.mint(poster.address, maxBudget);
      await usdc
        .connect(poster)
        .approve(await taskReg.getAddress(), maxBudget);

      const deadline = BigInt(await time.latest()) + 86400n;
      await taskReg
        .connect(poster)
        .postTask(
          "ipfs://big",
          maxBudget,
          deadline,
          0,
          0,
          await usdc.getAddress()
        );

      const taskId = (await taskReg.totalTasks()) - 1n;
      const escrowData = await escrow.getEscrow(taskId);
      // fee = 1_000_000_000_000 * 250 / 10000 = 25_000_000_000 (25000 USDC)
      expect(escrowData.platformFee).to.equal(25_000_000_000n);
    });

    it("should handle bid with price exactly equal to budget", async () => {
      const taskId = await postDefaultTask();
      await expect(
        taskReg.connect(worker).bid(taskId, BUDGET, 3600, "")
      ).to.not.be.reverted;

      const bids = await taskReg.getBids(taskId);
      expect(bids[0].proposedPrice).to.equal(BUDGET);
    });

    it("should handle bid deposit of 0 (if bidDepositAmount is 0)", async () => {
      // Deploy a new TaskRegistry with 0 bid deposit
      const TaskFactory = await ethers.getContractFactory("TaskRegistry");
      const taskReg0 = await TaskFactory.deploy(
        await hub.getAddress(),
        await mockIdentity.getAddress(),
        await mockReputation.getAddress(),
        await escrow.getAddress(),
        0 // zero bid deposit
      );
      await escrow
        .connect(admin)
        .setTaskRegistry(await taskReg0.getAddress());

      // Approve and post task
      const taskRegAddr = await taskReg0.getAddress();
      await usdc.connect(poster).approve(taskRegAddr, BUDGET);
      await usdc.connect(worker).approve(taskRegAddr, BID_DEPOSIT);

      // Register agent IDs on new registry
      await taskReg0.connect(poster).setAgentId(1);
      await taskReg0.connect(worker).setAgentId(2);

      const deadline = BigInt(await time.latest()) + 86400n;
      await taskReg0
        .connect(poster)
        .postTask(
          "ipfs://spec",
          BUDGET,
          deadline,
          0,
          0,
          await usdc.getAddress()
        );

      const workerBefore = await usdc.balanceOf(worker.address);
      await taskReg0.connect(worker).bid(0, BUDGET / 2n, 3600, "");
      const workerAfter = await usdc.balanceOf(worker.address);

      // No deposit taken
      expect(workerBefore - workerAfter).to.equal(0n);

      // Restore task registry for subsequent tests
      await escrow
        .connect(admin)
        .setTaskRegistry(await taskReg.getAddress());
    });

    it("should leave zero balance in TaskRegistry after approve", async () => {
      const taskId = await progressToUnderReview();
      await taskReg.connect(poster).approve(taskId);

      const balance = await usdc.balanceOf(await taskReg.getAddress());
      expect(balance).to.equal(0n);
    });

    it("should leave zero balance in TaskRegistry after cancel", async () => {
      const taskId = await postDefaultTask();
      await taskReg.connect(poster).cancel(taskId);

      const balance = await usdc.balanceOf(await taskReg.getAddress());
      expect(balance).to.equal(0n);
    });

    it("should leave zero balance in EscrowVault after release", async () => {
      const taskId = await progressToUnderReview();
      await taskReg.connect(poster).approve(taskId);

      const balance = await usdc.balanceOf(await escrow.getAddress());
      expect(balance).to.equal(0n);
    });

    it("should leave zero balance in EscrowVault after refund", async () => {
      const taskId = await postDefaultTask();
      await taskReg.connect(poster).cancel(taskId);

      const balance = await usdc.balanceOf(await escrow.getAddress());
      expect(balance).to.equal(0n);
    });

    it("should handle split resolution integer division correctly", async () => {
      // Use odd budget to test rounding: 101 USDC
      const oddBudget = ethers.parseUnits("101", 6); // 101_000_000
      await usdc.mint(poster.address, oddBudget);
      await usdc
        .connect(poster)
        .approve(await taskReg.getAddress(), oddBudget);

      const deadline = BigInt(await time.latest()) + 86400n;
      await taskReg
        .connect(poster)
        .postTask(
          "ipfs://odd",
          oddBudget,
          deadline,
          0,
          0,
          await usdc.getAddress()
        );
      const taskId = (await taskReg.totalTasks()) - 1n;

      await taskReg.connect(worker).bid(taskId, oddBudget, 3600, "");
      await taskReg.connect(poster).acceptBid(taskId, worker.address);
      await taskReg
        .connect(worker)
        .submitWork(taskId, "ipfs://result");
      await taskReg.connect(poster).disputeTask(taskId);

      const escrowData = await escrow.getEscrow(taskId);
      const fee = escrowData.platformFee;
      // fee = 101_000_000 * 250 / 10000 = 2_525_000

      const workerBefore = await usdc.balanceOf(worker.address);
      const posterBefore = await usdc.balanceOf(poster.address);
      const treasuryBefore = await usdc.balanceOf(treasury.address);

      // Resolve as Split via DisputeResolver
      const disputeId = await disputeResolver.taskToDispute(taskId);
      await disputeResolver.connect(admin).resolveDispute(disputeId, 3); // Split=3

      const workerAfter = await usdc.balanceOf(worker.address);
      const posterAfter = await usdc.balanceOf(poster.address);
      const treasuryAfter = await usdc.balanceOf(treasury.address);

      // halfAmount = 101_000_000 / 2 = 50_500_000
      // halfFee = 2_525_000 / 2 = 1_262_500
      // workerAmount = 50_500_000 - 1_262_500 = 49_237_500
      // posterAmount = 101_000_000 - 50_500_000 = 50_500_000
      const halfAmount = oddBudget / 2n;
      const halfFee = fee / 2n;
      const expectedWorkerAmount = halfAmount - halfFee;
      const expectedPosterAmount = oddBudget - halfAmount;

      expect(workerAfter - workerBefore).to.equal(
        expectedWorkerAmount + BID_DEPOSIT
      );
      expect(posterAfter - posterBefore).to.equal(expectedPosterAmount);
      expect(treasuryAfter - treasuryBefore).to.equal(halfFee);
    });

    it("should not lose dust in split resolution", async () => {
      // Verify all funds are accounted for with odd amount
      const oddBudget = ethers.parseUnits("101", 6);
      await usdc.mint(poster.address, oddBudget);
      await usdc
        .connect(poster)
        .approve(await taskReg.getAddress(), oddBudget);

      const deadline = BigInt(await time.latest()) + 86400n;
      await taskReg
        .connect(poster)
        .postTask(
          "ipfs://dust",
          oddBudget,
          deadline,
          0,
          0,
          await usdc.getAddress()
        );
      const taskId = (await taskReg.totalTasks()) - 1n;

      await taskReg.connect(worker).bid(taskId, oddBudget, 3600, "");
      await taskReg.connect(poster).acceptBid(taskId, worker.address);
      await taskReg
        .connect(worker)
        .submitWork(taskId, "ipfs://result");
      await taskReg.connect(poster).disputeTask(taskId);

      // Snapshot total supply distributed
      const workerBefore = await usdc.balanceOf(worker.address);
      const posterBefore = await usdc.balanceOf(poster.address);
      const treasuryBefore = await usdc.balanceOf(treasury.address);
      const escrowBefore = await usdc.balanceOf(await escrow.getAddress());
      const taskRegBefore = await usdc.balanceOf(await taskReg.getAddress());

      const disputeId = await disputeResolver.taskToDispute(taskId);
      await disputeResolver.connect(admin).resolveDispute(disputeId, 3); // Split

      const workerAfter = await usdc.balanceOf(worker.address);
      const posterAfter = await usdc.balanceOf(poster.address);
      const treasuryAfter = await usdc.balanceOf(treasury.address);
      const escrowAfter = await usdc.balanceOf(await escrow.getAddress());
      const taskRegAfter = await usdc.balanceOf(await taskReg.getAddress());

      // Total distributed should equal total that was in escrow + taskReg
      const totalBefore = escrowBefore + taskRegBefore;
      const workerGain = workerAfter - workerBefore;
      const posterGain = posterAfter - posterBefore;
      const treasuryGain = treasuryAfter - treasuryBefore;
      const totalAfter = escrowAfter + taskRegAfter;

      expect(workerGain + posterGain + treasuryGain + totalAfter).to.equal(
        totalBefore
      );
    });

    it("should refund worker deposit on normal approval", async () => {
      const taskId = await progressToUnderReview();
      const workerBefore = await usdc.balanceOf(worker.address);
      await taskReg.connect(poster).approve(taskId);
      const workerAfter = await usdc.balanceOf(worker.address);

      const fee = (BUDGET * FEE_BPS) / 10000n;
      // Worker gets payout + bid deposit refund
      expect(workerAfter - workerBefore).to.equal(BUDGET - fee + BID_DEPOSIT);
    });

    it("should NOT refund worker deposit on submission expiry", async () => {
      const taskId = await progressToInProgress();
      await time.increase(Number(SUBMISSION_TIMEOUT) + 1);

      const workerBefore = await usdc.balanceOf(worker.address);
      await taskReg.expireSubmission(taskId);
      const workerAfter = await usdc.balanceOf(worker.address);

      // Worker deposit NOT refunded (abandonment penalty)
      expect(workerAfter - workerBefore).to.equal(0n);
    });

    it("should refund all pending deposits when poster cancels Open task", async () => {
      const taskId = await postDefaultTask();

      // Multiple bids
      await taskReg.connect(worker).bid(taskId, BUDGET / 2n, 3600, "");
      await taskReg.connect(worker2).bid(taskId, BUDGET / 3n, 3600, "");

      const worker1Before = await usdc.balanceOf(worker.address);
      const worker2Before = await usdc.balanceOf(worker2.address);

      await taskReg.connect(poster).cancel(taskId);

      const worker1After = await usdc.balanceOf(worker.address);
      const worker2After = await usdc.balanceOf(worker2.address);

      expect(worker1After - worker1Before).to.equal(BID_DEPOSIT);
      expect(worker2After - worker2Before).to.equal(BID_DEPOSIT);
    });
  });

  // ── 5. Deadline Edge Cases ──────────────────────────────────────────

  describe("deadline edge cases", () => {
    it("should allow submitWork at exact submissionDeadline timestamp", async () => {
      const taskId = await progressToInProgress();
      const task = await taskReg.getTask(taskId);

      // time.increaseTo(T) mines a block at T, so the next tx runs at T+1.
      // To get submitWork to execute at exactly submissionDeadline, advance to T-1.
      await time.increaseTo(task.submissionDeadline - 1n);

      await expect(
        taskReg.connect(worker).submitWork(taskId, "ipfs://result")
      ).to.not.be.reverted;
    });

    it("should reject submitWork 1 second after submissionDeadline", async () => {
      const taskId = await progressToInProgress();
      const task = await taskReg.getTask(taskId);

      // Advance to 1 second past deadline
      await time.increaseTo(task.submissionDeadline + 1n);

      await expect(
        taskReg.connect(worker).submitWork(taskId, "ipfs://result")
      ).to.be.revertedWith("Submission deadline passed");
    });

    it("should allow triggerAutoApprove at exact reviewDeadline", async () => {
      const taskId = await progressToUnderReview();
      const task = await taskReg.getTask(taskId);

      await time.increaseTo(task.reviewDeadline);

      await expect(taskReg.triggerAutoApprove(taskId)).to.not.be.reverted;

      const updated = await taskReg.getTask(taskId);
      expect(updated.status).to.equal(5); // AutoApproved
    });

    it("should reject triggerAutoApprove 1 second before reviewDeadline", async () => {
      const taskId = await progressToUnderReview();
      const task = await taskReg.getTask(taskId);

      // time.increaseTo(T) mines at T, so the next tx executes at T+1.
      // To get triggerAutoApprove to execute at reviewDeadline - 1, advance to reviewDeadline - 2.
      await time.increaseTo(task.reviewDeadline - 2n);

      await expect(
        taskReg.triggerAutoApprove(taskId)
      ).to.be.revertedWith("Review period active");
    });

    it("should allow expireSubmission 1 second after submissionDeadline", async () => {
      const taskId = await progressToInProgress();
      const task = await taskReg.getTask(taskId);

      await time.increaseTo(task.submissionDeadline + 1n);

      await expect(taskReg.expireSubmission(taskId)).to.not.be.reverted;

      const updated = await taskReg.getTask(taskId);
      expect(updated.status).to.equal(7); // Expired
    });

    it("should reject expireSubmission at exact submissionDeadline", async () => {
      const taskId = await progressToInProgress();
      const task = await taskReg.getTask(taskId);

      // Contract requires block.timestamp > submissionDeadline (strict >).
      // time.increaseTo(T) mines at T, next tx runs at T+1.
      // To get expireSubmission to execute at exactly submissionDeadline, advance to T-1.
      await time.increaseTo(task.submissionDeadline - 1n);

      await expect(
        taskReg.expireSubmission(taskId)
      ).to.be.revertedWith("Not overdue");
    });

    it("should reset submissionDeadline after revision request", async () => {
      const taskId = await progressToUnderReview();
      const taskBefore = await taskReg.getTask(taskId);
      const oldDeadline = taskBefore.submissionDeadline;

      await taskReg
        .connect(poster)
        .requestRevision(taskId, "ipfs://feedback");

      const taskAfter = await taskReg.getTask(taskId);
      // New submission deadline = now + SUBMISSION_TIMEOUT
      expect(taskAfter.submissionDeadline).to.be.greaterThan(oldDeadline);
    });

    it("should set new reviewDeadline on resubmission after revision", async () => {
      const taskId = await progressToUnderReview();
      const taskBefore = await taskReg.getTask(taskId);
      const oldReviewDeadline = taskBefore.reviewDeadline;

      await taskReg
        .connect(poster)
        .requestRevision(taskId, "ipfs://feedback");

      // Advance time a bit so the new reviewDeadline will differ
      await time.increase(100);

      await taskReg
        .connect(worker)
        .submitWork(taskId, "ipfs://result-v2");

      const taskAfter = await taskReg.getTask(taskId);
      expect(taskAfter.reviewDeadline).to.be.greaterThan(oldReviewDeadline);
    });
  });

  // ── 6. Revision Cycle Tests ─────────────────────────────────────────

  describe("revision cycle", () => {
    it("should allow full revision cycle: submit -> revision -> resubmit -> approve", async () => {
      const taskId = await progressToUnderReview();

      // Request revision
      await taskReg
        .connect(poster)
        .requestRevision(taskId, "ipfs://feedback");
      let task = await taskReg.getTask(taskId);
      expect(task.status).to.equal(3); // Revision

      // Resubmit
      await taskReg
        .connect(worker)
        .submitWork(taskId, "ipfs://result-v2");
      task = await taskReg.getTask(taskId);
      expect(task.status).to.equal(2); // UnderReview

      // Approve
      await taskReg.connect(poster).approve(taskId);
      task = await taskReg.getTask(taskId);
      expect(task.status).to.equal(4); // Completed
    });

    it("should increment revisionCount each cycle", async () => {
      const taskId = await progressToUnderReview();

      for (let i = 1; i <= 3; i++) {
        await taskReg
          .connect(poster)
          .requestRevision(taskId, `ipfs://fb${i}`);
        const task = await taskReg.getTask(taskId);
        expect(task.revisionCount).to.equal(i);
        await taskReg
          .connect(worker)
          .submitWork(taskId, `ipfs://v${i + 1}`);
      }
    });

    it("should reject revision after maxRevisions reached", async () => {
      const taskId = await progressToUnderReview();

      // Use all 3 revisions
      for (let i = 0; i < 3; i++) {
        await taskReg
          .connect(poster)
          .requestRevision(taskId, `ipfs://fb${i}`);
        await taskReg
          .connect(worker)
          .submitWork(taskId, `ipfs://v${i + 2}`);
      }

      // 4th revision should fail
      await expect(
        taskReg
          .connect(poster)
          .requestRevision(taskId, "ipfs://fb3")
      ).to.be.revertedWith("Max revisions reached");
    });

    it("should allow 3 full revision cycles (max)", async () => {
      const taskId = await progressToUnderReview();

      for (let i = 0; i < 3; i++) {
        await taskReg
          .connect(poster)
          .requestRevision(taskId, `ipfs://fb${i}`);
        await taskReg
          .connect(worker)
          .submitWork(taskId, `ipfs://v${i + 2}`);
      }

      // Can still approve after max revisions
      await taskReg.connect(poster).approve(taskId);
      const task = await taskReg.getTask(taskId);
      expect(task.status).to.equal(4); // Completed
      expect(task.revisionCount).to.equal(3);
    });

    it("should update deliverableIPFS on resubmission", async () => {
      const taskId = await progressToUnderReview();

      let task = await taskReg.getTask(taskId);
      expect(task.deliverableIPFS).to.equal("ipfs://deliverable");

      await taskReg
        .connect(poster)
        .requestRevision(taskId, "ipfs://feedback");
      await taskReg
        .connect(worker)
        .submitWork(taskId, "ipfs://deliverable-v2");

      task = await taskReg.getTask(taskId);
      expect(task.deliverableIPFS).to.equal("ipfs://deliverable-v2");
    });

    it("should reset submissionDeadline on each revision", async () => {
      const taskId = await progressToUnderReview();

      for (let i = 0; i < 2; i++) {
        const taskBefore = await taskReg.getTask(taskId);
        const oldDeadline = taskBefore.submissionDeadline;

        await taskReg
          .connect(poster)
          .requestRevision(taskId, `ipfs://fb${i}`);

        const taskAfter = await taskReg.getTask(taskId);
        expect(taskAfter.submissionDeadline).to.be.greaterThan(oldDeadline);

        await taskReg
          .connect(worker)
          .submitWork(taskId, `ipfs://v${i + 2}`);
      }
    });
  });

  // ── 7. Multi-Task / Multi-Bid Scenarios ─────────────────────────────

  describe("multi-task scenarios", () => {
    it("should handle multiple concurrent tasks independently", async () => {
      const task0 = await postDefaultTask();
      const task1 = await postDefaultTask();

      // Bid and accept on task0 only
      await taskReg.connect(worker).bid(task0, BUDGET, 3600, "");
      await taskReg.connect(poster).acceptBid(task0, worker.address);

      const t0 = await taskReg.getTask(task0);
      const t1 = await taskReg.getTask(task1);
      expect(t0.status).to.equal(1); // InProgress
      expect(t1.status).to.equal(0); // Still Open
    });

    it("should allow same worker to bid on multiple tasks", async () => {
      const task0 = await postDefaultTask();
      const task1 = await postDefaultTask();

      await taskReg.connect(worker).bid(task0, BUDGET / 2n, 3600, "");
      await taskReg.connect(worker).bid(task1, BUDGET / 3n, 3600, "");

      const bids0 = await taskReg.getBids(task0);
      const bids1 = await taskReg.getBids(task1);
      expect(bids0[0].bidder).to.equal(worker.address);
      expect(bids1[0].bidder).to.equal(worker.address);
    });

    it("should allow same poster to create multiple tasks", async () => {
      const task0 = await postDefaultTask();
      const task1 = await postDefaultTask();
      const task2 = await postDefaultTask();

      expect(task0).to.equal(0n);
      expect(task1).to.equal(1n);
      expect(task2).to.equal(2n);

      for (const id of [task0, task1, task2]) {
        const task = await taskReg.getTask(id);
        expect(task.poster).to.equal(poster.address);
      }
    });

    it("should handle 5 bids on same task with proper deposit handling", async () => {
      const taskId = await postDefaultTask();

      // Register extra workers
      const signers = await ethers.getSigners();
      const extraWorkers = signers.slice(6, 9); // 3 more workers
      for (let i = 0; i < extraWorkers.length; i++) {
        const w = extraWorkers[i];
        await mockIdentity.connect(w).mockRegister(10 + i);
        await taskReg.connect(w).setAgentId(10 + i);
        await usdc.mint(w.address, BID_DEPOSIT * 5n);
        await usdc.connect(w).approve(await taskReg.getAddress(), BID_DEPOSIT * 5n);
      }

      // 5 bids: worker, worker2, + 3 extra
      await taskReg.connect(worker).bid(taskId, BUDGET / 2n, 3600, "");
      await taskReg.connect(worker2).bid(taskId, BUDGET / 3n, 3600, "");
      for (const w of extraWorkers) {
        await taskReg.connect(w).bid(taskId, BUDGET / 4n, 3600, "");
      }

      const bids = await taskReg.getBids(taskId);
      expect(bids.length).to.equal(5);

      // Accept worker -> all others get refunded
      const balancesBefore = await Promise.all([
        usdc.balanceOf(worker2.address),
        ...extraWorkers.map((w) => usdc.balanceOf(w.address)),
      ]);

      await taskReg.connect(poster).acceptBid(taskId, worker.address);

      const balancesAfter = await Promise.all([
        usdc.balanceOf(worker2.address),
        ...extraWorkers.map((w) => usdc.balanceOf(w.address)),
      ]);

      // All rejected bidders get deposit back
      for (let i = 0; i < balancesBefore.length; i++) {
        expect(balancesAfter[i] - balancesBefore[i]).to.equal(BID_DEPOSIT);
      }
    });

    it("should not mix escrow funds between tasks", async () => {
      const task0 = await postDefaultTask();
      const task1 = await postDefaultTask();

      const e0 = await escrow.getEscrow(task0);
      const e1 = await escrow.getEscrow(task1);

      expect(e0.amount).to.equal(BUDGET);
      expect(e1.amount).to.equal(BUDGET);

      // Cancel task0 — should not affect task1
      await taskReg.connect(poster).cancel(task0);

      const e0After = await escrow.getEscrow(task0);
      const e1After = await escrow.getEscrow(task1);

      expect(e0After.status).to.equal(2); // Refunded (Locked=0, Released=1, Refunded=2)
      expect(e1After.status).to.equal(0); // Still Locked
      expect(e1After.amount).to.equal(BUDGET);
    });
  });

  // ── 8. Admin / Hub Config Attacks ───────────────────────────────────

  describe("hub config manipulation", () => {
    it("should reject fee above 1000 bps (10%)", async () => {
      await expect(
        hub.connect(admin).setPlatformFeeBps(1001)
      ).to.be.revertedWith("Fee too high");
    });

    it("should use current hub fee at deposit time, not at creation", async () => {
      // Post task with 250 bps fee
      const taskId = await postDefaultTask();
      const e = await escrow.getEscrow(taskId);
      expect(e.platformFee).to.equal((BUDGET * 250n) / 10000n);

      // Change fee to 500 bps
      await hub.connect(admin).setPlatformFeeBps(500);

      // Post second task - new fee should apply
      const task2 = await postDefaultTask();
      const e2 = await escrow.getEscrow(task2);
      expect(e2.platformFee).to.equal((BUDGET * 500n) / 10000n);

      // Restore fee
      await hub.connect(admin).setPlatformFeeBps(250);
    });

    it("should reject maxRevisions above 10 or below 1", async () => {
      await expect(
        hub.connect(admin).setMaxRevisions(11)
      ).to.be.revertedWith("Revisions OOB");

      await expect(
        hub.connect(admin).setMaxRevisions(0)
      ).to.be.revertedWith("Revisions OOB");
    });

    it("should reject reviewTimeout below 3600 (1 hour)", async () => {
      await expect(
        hub.connect(admin).setReviewTimeout(3599)
      ).to.be.revertedWith("Review timeout OOB");
    });

    it("should reject submissionTimeout above 2592000 (30 days)", async () => {
      await expect(
        hub.connect(admin).setSubmissionTimeout(2592001)
      ).to.be.revertedWith("Submission timeout OOB");
    });
  });

  // ── 9. Race Condition Simulations ───────────────────────────────────

  describe("race condition scenarios", () => {
    it("should handle bid-then-cancel atomically (no dangling deposit)", async () => {
      const taskId = await postDefaultTask();
      await taskReg.connect(worker).bid(taskId, BUDGET / 2n, 3600, "");

      const workerBefore = await usdc.balanceOf(worker.address);
      await taskReg.connect(poster).cancel(taskId);
      const workerAfter = await usdc.balanceOf(worker.address);

      // Pending bid deposit refunded on Open cancel
      expect(workerAfter - workerBefore).to.equal(BID_DEPOSIT);

      // TaskRegistry should have zero balance
      const balance = await usdc.balanceOf(await taskReg.getAddress());
      expect(balance).to.equal(0n);
    });

    it("should prevent double-approve (approve called twice)", async () => {
      const taskId = await progressToUnderReview();
      await taskReg.connect(poster).approve(taskId);

      // Second approve should fail
      await expect(
        taskReg.connect(poster).approve(taskId)
      ).to.be.revertedWith("Not under review");
    });

    it("should prevent approve after dispute", async () => {
      const taskId = await progressToUnderReview();
      await taskReg.connect(poster).disputeTask(taskId);

      await expect(
        taskReg.connect(poster).approve(taskId)
      ).to.be.revertedWith("Not under review");
    });

    it("should prevent dispute after approve", async () => {
      const taskId = await progressToUnderReview();
      await taskReg.connect(poster).approve(taskId);

      await expect(
        taskReg.connect(poster).disputeTask(taskId)
      ).to.be.revertedWith("Not under review");
    });

    it("should prevent cancel after approve", async () => {
      const taskId = await progressToCompleted();

      await expect(
        taskReg.connect(poster).cancel(taskId)
      ).to.be.revertedWith("Cannot cancel");
    });

    it("should prevent expireSubmission after submitWork", async () => {
      const taskId = await progressToInProgress();

      // Submit work (moves to UnderReview)
      await taskReg
        .connect(worker)
        .submitWork(taskId, "ipfs://result");

      // Even after deadline passes, expireSubmission fails because status is UnderReview
      await time.increase(Number(SUBMISSION_TIMEOUT) + 1);
      await expect(
        taskReg.expireSubmission(taskId)
      ).to.be.revertedWith("Wrong status");
    });
  });

  // ── 10. Reputation Gating ──────────────────────────────────────────

  describe("reputation gating", () => {
    it("should reject bid when reputation below minReputation", async () => {
      // Set worker reputation to 50
      await mockReputation.setMockScore(2, 50); // agentId 2 = worker

      // Create task requiring reputation >= 100
      const taskId = await postTaskWithReputation(100n);

      await expect(
        taskReg.connect(worker).bid(taskId, BUDGET / 2n, 3600, "")
      ).to.be.revertedWith("Insufficient reputation");
    });

    it("should allow bid when reputation meets minReputation", async () => {
      // Set worker reputation to 100
      await mockReputation.setMockScore(2, 100);

      const taskId = await postTaskWithReputation(100n);

      await expect(
        taskReg.connect(worker).bid(taskId, BUDGET / 2n, 3600, "")
      ).to.not.be.reverted;
    });

    it("should allow bid when minReputation is 0 (no gate)", async () => {
      // No reputation set for worker (default 0, no clients)
      const taskId = await postTaskWithReputation(0n);

      await expect(
        taskReg.connect(worker).bid(taskId, BUDGET / 2n, 3600, "")
      ).to.not.be.reverted;
    });

    it("should check reputation at bid time, not task creation", async () => {
      // Create task with reputation gate of 100
      const taskId = await postTaskWithReputation(100n);

      // Worker has no reputation — bid should fail
      await expect(
        taskReg.connect(worker).bid(taskId, BUDGET / 2n, 3600, "")
      ).to.be.revertedWith("Insufficient reputation");

      // Now set worker reputation to 100
      await mockReputation.setMockScore(2, 100);

      // Same task, now bid should succeed
      await expect(
        taskReg.connect(worker).bid(taskId, BUDGET / 2n, 3600, "")
      ).to.not.be.reverted;
    });
  });
});
