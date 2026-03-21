import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import {
  TaskRegistry,
  EscrowVault,
  AgentRegistry,
  ReputationManager,
  AigoraHub,
  MockERC20,
} from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("TaskRegistry", () => {
  let hub: AigoraHub;
  let agentReg: AgentRegistry;
  let repManager: ReputationManager;
  let escrow: EscrowVault;
  let taskReg: TaskRegistry;
  let usdc: MockERC20;

  let admin: SignerWithAddress;
  let treasury: SignerWithAddress;
  let poster: SignerWithAddress;
  let worker: SignerWithAddress;
  let worker2: SignerWithAddress;

  const FEE_BPS = 250n;
  const MAX_REVISIONS = 3n;
  const REVIEW_TIMEOUT = 86400n; // 1 day
  const BID_DEPOSIT = ethers.parseUnits("1", 6);
  const BUDGET = ethers.parseUnits("100", 6);

  beforeEach(async () => {
    [admin, treasury, poster, worker, worker2] = await ethers.getSigners();

    // Deploy all contracts
    const MockFactory = await ethers.getContractFactory("MockERC20");
    usdc = await MockFactory.deploy("USD Coin", "USDC");

    const HubFactory = await ethers.getContractFactory("AigoraHub");
    hub = await HubFactory.deploy(FEE_BPS, MAX_REVISIONS, REVIEW_TIMEOUT);

    const AgentFactory = await ethers.getContractFactory("AgentRegistry");
    agentReg = await AgentFactory.deploy();

    const RepFactory = await ethers.getContractFactory("ReputationManager");
    repManager = await RepFactory.deploy();

    const EscrowFactory = await ethers.getContractFactory("EscrowVault");
    escrow = await EscrowFactory.deploy(
      await hub.getAddress(),
      treasury.address,
      FEE_BPS
    );

    const TaskFactory = await ethers.getContractFactory("TaskRegistry");
    taskReg = await TaskFactory.deploy(
      await hub.getAddress(),
      await agentReg.getAddress(),
      await repManager.getAddress(),
      await escrow.getAddress(),
      BID_DEPOSIT
    );

    // Wire escrow to task registry
    await escrow
      .connect(admin)
      .setTaskRegistry(await taskReg.getAddress());

    // Register agents
    await agentReg.connect(poster).registerAgent("ipfs://poster");
    await agentReg.connect(worker).registerAgent("ipfs://worker");
    await agentReg.connect(worker2).registerAgent("ipfs://worker2");

    // Fund agents with USDC
    const usdcAddr = await usdc.getAddress();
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
    const tx = await taskReg
      .connect(poster)
      .postTask(
        "ipfs://spec",
        BUDGET,
        deadline,
        0, // DataCollection
        0, // min reputation
        await usdc.getAddress()
      );
    const receipt = await tx.wait();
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

    it("should reject unregistered poster", async () => {
      const deadline = BigInt(await time.latest()) + 86400n;
      await expect(
        taskReg
          .connect(admin)
          .postTask("ipfs://spec", BUDGET, deadline, 0, 0, await usdc.getAddress())
      ).to.be.revertedWith("Not registered");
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
      await taskReg.connect(worker).bid(0, BUDGET / 2n, 3600);

      const bids = await taskReg.getBids(0);
      expect(bids.length).to.equal(1);
      expect(bids[0].bidder).to.equal(worker.address);
      expect(bids[0].proposedPrice).to.equal(BUDGET / 2n);
    });

    it("should prevent double bid", async () => {
      await postDefaultTask();
      await taskReg.connect(worker).bid(0, BUDGET / 2n, 3600);
      await expect(
        taskReg.connect(worker).bid(0, BUDGET / 3n, 3600)
      ).to.be.revertedWith("Already bid");
    });

    it("should reject bid exceeding budget", async () => {
      await postDefaultTask();
      await expect(
        taskReg.connect(worker).bid(0, BUDGET + 1n, 3600)
      ).to.be.revertedWith("Price exceeds budget");
    });

    it("should reject unregistered bidder", async () => {
      await postDefaultTask();
      await expect(
        taskReg.connect(admin).bid(0, BUDGET / 2n, 3600)
      ).to.be.revertedWith("Not registered");
    });
  });

  describe("acceptBid", () => {
    beforeEach(async () => {
      await postDefaultTask();
      await taskReg.connect(worker).bid(0, BUDGET / 2n, 3600);
      await taskReg.connect(worker2).bid(0, BUDGET / 3n, 7200);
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
  });

  describe("submitWork + approve", () => {
    beforeEach(async () => {
      await postDefaultTask();
      await taskReg.connect(worker).bid(0, BUDGET, 3600);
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
      await taskReg.connect(worker).bid(0, BUDGET, 3600);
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
      await taskReg.connect(worker).bid(0, BUDGET, 3600);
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

    it("should reject cancel on in-progress task", async () => {
      await postDefaultTask();
      await taskReg.connect(worker).bid(0, BUDGET, 3600);
      await taskReg.connect(poster).acceptBid(0, worker.address);
      await expect(
        taskReg.connect(poster).cancel(0)
      ).to.be.revertedWith("Can only cancel open tasks");
    });
  });
});
