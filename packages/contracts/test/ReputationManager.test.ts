import { expect } from "chai";
import { ethers } from "hardhat";
import { ReputationManager } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("ReputationManager", () => {
  let reputation: ReputationManager;
  let owner: SignerWithAddress;
  let reviewer1: SignerWithAddress;
  let reviewer2: SignerWithAddress;
  let reviewer3: SignerWithAddress;
  let agent1: SignerWithAddress;
  let agent2: SignerWithAddress;

  beforeEach(async () => {
    [owner, reviewer1, reviewer2, reviewer3, agent1, agent2] =
      await ethers.getSigners();
    const Factory = await ethers.getContractFactory("ReputationManager");
    reputation = await Factory.deploy();
  });

  describe("giveFeedback", () => {
    it("should store feedback with correct fields", async () => {
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 80, 70, 90, "ipfs://QmProof1");

      const fb = await reputation.feedbacks(agent1.address, 0);
      expect(fb.from).to.equal(reviewer1.address);
      expect(fb.quality).to.equal(80);
      expect(fb.timeliness).to.equal(70);
      expect(fb.accuracy).to.equal(90);
      expect(fb.proofIPFS).to.equal("ipfs://QmProof1");
      expect(fb.timestamp).to.be.greaterThan(0);
    });

    it("should emit FeedbackGiven event with correct args", async () => {
      const tx = await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 80, 70, 90, "ipfs://QmProof1");

      await expect(tx)
        .to.emit(reputation, "FeedbackGiven")
        .withArgs(agent1.address, reviewer1.address, 80, 70, 90);
    });

    it("should increment totalFeedbacks in summary", async () => {
      const before = await reputation.summaries(agent1.address);
      expect(before.totalFeedbacks).to.equal(0);

      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 50, 50, 50, "");

      const after = await reputation.summaries(agent1.address);
      expect(after.totalFeedbacks).to.equal(1);
    });

    it("should accumulate qualitySum, timelinessSum, accuracySum correctly", async () => {
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 80, 70, 60, "");
      await reputation
        .connect(reviewer2)
        .giveFeedback(agent1.address, 40, 30, 20, "");

      const s = await reputation.summaries(agent1.address);
      expect(s.qualitySum).to.equal(120); // 80 + 40
      expect(s.timelinessSum).to.equal(100); // 70 + 30
      expect(s.accuracySum).to.equal(80); // 60 + 20
      expect(s.totalFeedbacks).to.equal(2);
    });

    it("should allow multiple feedbacks from different addresses", async () => {
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 80, 80, 80, "ipfs://Qm1");
      await reputation
        .connect(reviewer2)
        .giveFeedback(agent1.address, 60, 60, 60, "ipfs://Qm2");
      await reputation
        .connect(reviewer3)
        .giveFeedback(agent1.address, 40, 40, 40, "ipfs://Qm3");

      const s = await reputation.summaries(agent1.address);
      expect(s.totalFeedbacks).to.equal(3);
    });

    it("should allow multiple feedbacks from same address", async () => {
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 80, 80, 80, "");
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 60, 60, 60, "");

      const s = await reputation.summaries(agent1.address);
      expect(s.totalFeedbacks).to.equal(2);
      expect(s.qualitySum).to.equal(140);
    });

    it("should allow zero scores (quality=0, timeliness=0, accuracy=0)", async () => {
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 0, 0, 0, "ipfs://QmZero");

      const fb = await reputation.feedbacks(agent1.address, 0);
      expect(fb.quality).to.equal(0);
      expect(fb.timeliness).to.equal(0);
      expect(fb.accuracy).to.equal(0);

      const s = await reputation.summaries(agent1.address);
      expect(s.totalFeedbacks).to.equal(1);
      expect(s.qualitySum).to.equal(0);
      expect(s.timelinessSum).to.equal(0);
      expect(s.accuracySum).to.equal(0);
    });

    it("should allow max scores (quality=100, timeliness=100, accuracy=100)", async () => {
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 100, 100, 100, "ipfs://QmPerfect");

      const fb = await reputation.feedbacks(agent1.address, 0);
      expect(fb.quality).to.equal(100);
      expect(fb.timeliness).to.equal(100);
      expect(fb.accuracy).to.equal(100);
    });

    it("should revert if quality > 100", async () => {
      await expect(
        reputation
          .connect(reviewer1)
          .giveFeedback(agent1.address, 101, 50, 50, "")
      ).to.be.revertedWith("Score out of range");
    });

    it("should revert if timeliness > 100", async () => {
      await expect(
        reputation
          .connect(reviewer1)
          .giveFeedback(agent1.address, 50, 101, 50, "")
      ).to.be.revertedWith("Score out of range");
    });

    it("should revert if accuracy > 100", async () => {
      await expect(
        reputation
          .connect(reviewer1)
          .giveFeedback(agent1.address, 50, 50, 101, "")
      ).to.be.revertedWith("Score out of range");
    });

    it("should revert if all three > 100", async () => {
      await expect(
        reputation
          .connect(reviewer1)
          .giveFeedback(agent1.address, 200, 200, 200, "")
      ).to.be.revertedWith("Score out of range");
    });

    it("should store proofIPFS correctly (non-empty string)", async () => {
      const proof = "ipfs://QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG";
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 50, 50, 50, proof);

      const fb = await reputation.feedbacks(agent1.address, 0);
      expect(fb.proofIPFS).to.equal(proof);
    });

    it("should store proofIPFS correctly (empty string)", async () => {
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 50, 50, 50, "");

      const fb = await reputation.feedbacks(agent1.address, 0);
      expect(fb.proofIPFS).to.equal("");
    });
  });

  describe("getReputation", () => {
    it("should return 0 for agent with no feedbacks", async () => {
      expect(await reputation.getReputation(agent1.address)).to.equal(0);
    });

    it("should return correct average for single feedback", async () => {
      // (80 + 70 + 90) / (1 * 3) = 240 / 3 = 80
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 80, 70, 90, "");

      expect(await reputation.getReputation(agent1.address)).to.equal(80);
    });

    it("should return correct weighted average for multiple feedbacks", async () => {
      // Feedback 1: 80, 60, 40
      // Feedback 2: 40, 80, 60
      // sums: quality=120, timeliness=140, accuracy=100 → total=360
      // avg = 360 / (2 * 3) = 360 / 6 = 60
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 80, 60, 40, "");
      await reputation
        .connect(reviewer2)
        .giveFeedback(agent1.address, 40, 80, 60, "");

      expect(await reputation.getReputation(agent1.address)).to.equal(60);
    });

    it("should handle integer division (rounds down)", async () => {
      // (33 + 33 + 34) / (1 * 3) = 100 / 3 = 33 (integer division)
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 33, 33, 34, "");

      expect(await reputation.getReputation(agent1.address)).to.equal(33);
    });

    it("should return 0 if all scores are 0", async () => {
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 0, 0, 0, "");

      expect(await reputation.getReputation(agent1.address)).to.equal(0);
    });

    it("should return 100 if all scores are 100", async () => {
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 100, 100, 100, "");

      expect(await reputation.getReputation(agent1.address)).to.equal(100);
    });

    it("should handle large number of feedbacks (10+)", async () => {
      const signers = await ethers.getSigners();
      // Give 10 feedbacks, all with quality=70, timeliness=80, accuracy=90
      for (let i = 0; i < 10; i++) {
        await reputation
          .connect(signers[i])
          .giveFeedback(agent1.address, 70, 80, 90, "");
      }
      // sums: quality=700, timeliness=800, accuracy=900 → total=2400
      // avg = 2400 / (10 * 3) = 2400 / 30 = 80
      expect(await reputation.getReputation(agent1.address)).to.equal(80);
    });

    it("should handle integer division rounding for multiple feedbacks", async () => {
      // Feedback 1: 50, 50, 50
      // Feedback 2: 51, 51, 51
      // sums: quality=101, timeliness=101, accuracy=101 → total=303
      // avg = 303 / (2 * 3) = 303 / 6 = 50 (integer division, not 50.5)
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 50, 50, 50, "");
      await reputation
        .connect(reviewer2)
        .giveFeedback(agent1.address, 51, 51, 51, "");

      expect(await reputation.getReputation(agent1.address)).to.equal(50);
    });
  });

  describe("meetsThreshold", () => {
    it("should return true when minScore=0 and no feedbacks", async () => {
      expect(await reputation.meetsThreshold(agent1.address, 0)).to.be.true;
    });

    it("should return false when minScore > 0 and no feedbacks", async () => {
      expect(await reputation.meetsThreshold(agent1.address, 1)).to.be.false;
      expect(await reputation.meetsThreshold(agent1.address, 50)).to.be.false;
      expect(await reputation.meetsThreshold(agent1.address, 100)).to.be.false;
    });

    it("should return true when reputation >= minScore", async () => {
      // reputation = (80 + 80 + 80) / 3 = 80
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 80, 80, 80, "");

      expect(await reputation.meetsThreshold(agent1.address, 50)).to.be.true;
      expect(await reputation.meetsThreshold(agent1.address, 79)).to.be.true;
      expect(await reputation.meetsThreshold(agent1.address, 0)).to.be.true;
    });

    it("should return false when reputation < minScore", async () => {
      // reputation = (50 + 50 + 50) / 3 = 50
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 50, 50, 50, "");

      expect(await reputation.meetsThreshold(agent1.address, 51)).to.be.false;
      expect(await reputation.meetsThreshold(agent1.address, 100)).to.be.false;
    });

    it("should return true for exact boundary (reputation == minScore)", async () => {
      // reputation = (60 + 60 + 60) / 3 = 60
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 60, 60, 60, "");

      expect(await reputation.meetsThreshold(agent1.address, 60)).to.be.true;
    });

    it("should return true when minScore=0 and feedbacks exist", async () => {
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 50, 50, 50, "");

      expect(await reputation.meetsThreshold(agent1.address, 0)).to.be.true;
    });
  });

  describe("getFeedbackCount", () => {
    it("should return 0 for new agent", async () => {
      expect(await reputation.getFeedbackCount(agent1.address)).to.equal(0);
    });

    it("should return correct count after feedbacks", async () => {
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 50, 50, 50, "");
      expect(await reputation.getFeedbackCount(agent1.address)).to.equal(1);

      await reputation
        .connect(reviewer2)
        .giveFeedback(agent1.address, 60, 60, 60, "");
      expect(await reputation.getFeedbackCount(agent1.address)).to.equal(2);

      await reputation
        .connect(reviewer3)
        .giveFeedback(agent1.address, 70, 70, 70, "");
      expect(await reputation.getFeedbackCount(agent1.address)).to.equal(3);
    });

    it("should track counts independently per agent", async () => {
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 50, 50, 50, "");
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 60, 60, 60, "");
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent2.address, 70, 70, 70, "");

      expect(await reputation.getFeedbackCount(agent1.address)).to.equal(2);
      expect(await reputation.getFeedbackCount(agent2.address)).to.equal(1);
    });
  });

  describe("Edge cases", () => {
    it("should allow self-feedback (agent gives feedback to self)", async () => {
      await reputation
        .connect(agent1)
        .giveFeedback(agent1.address, 100, 100, 100, "ipfs://QmSelf");

      const fb = await reputation.feedbacks(agent1.address, 0);
      expect(fb.from).to.equal(agent1.address);
      expect(await reputation.getFeedbackCount(agent1.address)).to.equal(1);
      expect(await reputation.getReputation(agent1.address)).to.equal(100);
    });

    it("should allow feedback to zero address", async () => {
      await reputation
        .connect(reviewer1)
        .giveFeedback(ethers.ZeroAddress, 50, 50, 50, "");

      expect(
        await reputation.getFeedbackCount(ethers.ZeroAddress)
      ).to.equal(1);
      expect(await reputation.getReputation(ethers.ZeroAddress)).to.equal(50);
    });

    it("should handle integer rounding: quality=33, timeliness=33, accuracy=34 → avg=33", async () => {
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 33, 33, 34, "");

      // (33 + 33 + 34) / (1 * 3) = 100 / 3 = 33
      expect(await reputation.getReputation(agent1.address)).to.equal(33);
    });

    it("should handle boundary values: quality=100, timeliness=0, accuracy=0", async () => {
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 100, 0, 0, "");

      // (100 + 0 + 0) / (1 * 3) = 100 / 3 = 33
      expect(await reputation.getReputation(agent1.address)).to.equal(33);
    });

    it("should handle boundary values: quality=0, timeliness=0, accuracy=100", async () => {
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 0, 0, 100, "");

      // (0 + 0 + 100) / (1 * 3) = 100 / 3 = 33
      expect(await reputation.getReputation(agent1.address)).to.equal(33);
    });

    it("should keep summaries isolated between agents", async () => {
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 100, 100, 100, "");
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent2.address, 20, 20, 20, "");

      expect(await reputation.getReputation(agent1.address)).to.equal(100);
      expect(await reputation.getReputation(agent2.address)).to.equal(20);

      const s1 = await reputation.summaries(agent1.address);
      const s2 = await reputation.summaries(agent2.address);
      expect(s1.qualitySum).to.equal(100);
      expect(s2.qualitySum).to.equal(20);
    });

    it("should handle score of 1 across all dimensions", async () => {
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 1, 1, 1, "");

      // (1 + 1 + 1) / (1 * 3) = 3 / 3 = 1
      expect(await reputation.getReputation(agent1.address)).to.equal(1);
      expect(await reputation.meetsThreshold(agent1.address, 1)).to.be.true;
      expect(await reputation.meetsThreshold(agent1.address, 2)).to.be.false;
    });

    it("should handle asymmetric scores correctly", async () => {
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 99, 1, 50, "");

      // (99 + 1 + 50) / (1 * 3) = 150 / 3 = 50
      expect(await reputation.getReputation(agent1.address)).to.equal(50);
    });

    it("should set timestamp from block.timestamp", async () => {
      const tx = await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 50, 50, 50, "");
      const receipt = await tx.wait();
      const block = await ethers.provider.getBlock(receipt!.blockNumber);

      const fb = await reputation.feedbacks(agent1.address, 0);
      expect(fb.timestamp).to.equal(block!.timestamp);
    });

    it("should handle feedback at exact boundary 100 for each score independently", async () => {
      // quality=100 only
      await reputation
        .connect(reviewer1)
        .giveFeedback(agent1.address, 100, 0, 0, "");
      // timeliness=100 only
      await reputation
        .connect(reviewer2)
        .giveFeedback(agent1.address, 0, 100, 0, "");
      // accuracy=100 only
      await reputation
        .connect(reviewer3)
        .giveFeedback(agent1.address, 0, 0, 100, "");

      // sums: quality=100, timeliness=100, accuracy=100 → total=300
      // avg = 300 / (3 * 3) = 300 / 9 = 33
      expect(await reputation.getReputation(agent1.address)).to.equal(33);
    });

    it("should handle many feedbacks accumulating correctly", async () => {
      const signers = await ethers.getSigners();
      // 15 feedbacks of (100, 100, 100)
      for (let i = 0; i < 15; i++) {
        await reputation
          .connect(signers[i])
          .giveFeedback(agent1.address, 100, 100, 100, "");
      }

      expect(await reputation.getFeedbackCount(agent1.address)).to.equal(15);
      expect(await reputation.getReputation(agent1.address)).to.equal(100);

      const s = await reputation.summaries(agent1.address);
      expect(s.qualitySum).to.equal(1500);
      expect(s.timelinessSum).to.equal(1500);
      expect(s.accuracySum).to.equal(1500);
    });

    it("should revert with quality=101 even if timeliness and accuracy are valid", async () => {
      await expect(
        reputation
          .connect(reviewer1)
          .giveFeedback(agent1.address, 101, 0, 0, "")
      ).to.be.revertedWith("Score out of range");
    });

    it("should revert with timeliness=101 even if quality and accuracy are valid", async () => {
      await expect(
        reputation
          .connect(reviewer1)
          .giveFeedback(agent1.address, 0, 101, 0, "")
      ).to.be.revertedWith("Score out of range");
    });

    it("should revert with accuracy=101 even if quality and timeliness are valid", async () => {
      await expect(
        reputation
          .connect(reviewer1)
          .giveFeedback(agent1.address, 0, 0, 101, "")
      ).to.be.revertedWith("Score out of range");
    });
  });
});
