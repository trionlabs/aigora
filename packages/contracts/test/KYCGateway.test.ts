import { expect } from "chai";
import { ethers } from "hardhat";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";
import { KYCGateway, MockSelfRegistry } from "../typechain-types";

describe("KYCGateway", () => {
  let gateway: KYCGateway;
  let mockRegistry: MockSelfRegistry;
  let deployer: SignerWithAddress;
  let alice: SignerWithAddress;
  let bob: SignerWithAddress;
  let charlie: SignerWithAddress;

  const ALICE_AGENT_ID = 1n;
  const BOB_AGENT_ID = 2n;
  const CHARLIE_AGENT_ID = 3n;

  beforeEach(async () => {
    [deployer, alice, bob, charlie] = await ethers.getSigners();

    const MockFactory = await ethers.getContractFactory("MockSelfRegistry");
    mockRegistry = await MockFactory.deploy();

    const GatewayFactory = await ethers.getContractFactory("KYCGateway");
    gateway = await GatewayFactory.deploy(await mockRegistry.getAddress());
  });

  /** Helper: set up a fully valid agent in the mock registry */
  async function setupValidAgent(
    agentId: bigint,
    owner: SignerWithAddress
  ) {
    await mockRegistry.setOwner(agentId, owner.address);
    await mockRegistry.setHumanProof(agentId, true);
    await mockRegistry.setProofFresh(agentId, true);
  }

  describe("deployment", () => {
    it("should deploy with correct selfRegistry address", async () => {
      expect(await gateway.selfRegistry()).to.equal(
        await mockRegistry.getAddress()
      );
    });
  });

  describe("linkSelfAgent", () => {
    it("should succeed with all checks passing", async () => {
      await setupValidAgent(ALICE_AGENT_ID, alice);
      await expect(gateway.connect(alice).linkSelfAgent(ALICE_AGENT_ID)).to.not
        .be.reverted;
    });

    it("should emit HumanVerified event", async () => {
      await setupValidAgent(ALICE_AGENT_ID, alice);
      await expect(gateway.connect(alice).linkSelfAgent(ALICE_AGENT_ID))
        .to.emit(gateway, "HumanVerified")
        .withArgs(alice.address, ALICE_AGENT_ID);
    });

    it("should store correct attestation (verified, selfAgentId, verifiedAt)", async () => {
      await setupValidAgent(ALICE_AGENT_ID, alice);
      const tx = await gateway.connect(alice).linkSelfAgent(ALICE_AGENT_ID);
      const receipt = await tx.wait();
      const block = await ethers.provider.getBlock(receipt!.blockNumber);

      const attestation = await gateway.getAttestation(alice.address);
      expect(attestation.verified).to.be.true;
      expect(attestation.selfAgentId).to.equal(ALICE_AGENT_ID);
      expect(attestation.verifiedAt).to.equal(block!.timestamp);
    });

    it("should increment totalVerified", async () => {
      expect(await gateway.totalVerified()).to.equal(0);
      await setupValidAgent(ALICE_AGENT_ID, alice);
      await gateway.connect(alice).linkSelfAgent(ALICE_AGENT_ID);
      expect(await gateway.totalVerified()).to.equal(1);
    });

    it("should revert with AlreadyVerified if already verified", async () => {
      await setupValidAgent(ALICE_AGENT_ID, alice);
      await gateway.connect(alice).linkSelfAgent(ALICE_AGENT_ID);

      await expect(
        gateway.connect(alice).linkSelfAgent(ALICE_AGENT_ID)
      ).to.be.revertedWithCustomError(gateway, "AlreadyVerified");
    });

    it("should revert with NotOwnerOfAgent if caller doesn't own agent", async () => {
      // alice is set as owner, but bob tries to link
      await mockRegistry.setOwner(ALICE_AGENT_ID, alice.address);
      await mockRegistry.setHumanProof(ALICE_AGENT_ID, true);
      await mockRegistry.setProofFresh(ALICE_AGENT_ID, true);

      await expect(
        gateway.connect(bob).linkSelfAgent(ALICE_AGENT_ID)
      ).to.be.revertedWithCustomError(gateway, "NotOwnerOfAgent");
    });

    it("should revert with NotVerifiedOnSelf if no human proof", async () => {
      await mockRegistry.setOwner(ALICE_AGENT_ID, alice.address);
      await mockRegistry.setHumanProof(ALICE_AGENT_ID, false);
      await mockRegistry.setProofFresh(ALICE_AGENT_ID, true);

      await expect(
        gateway.connect(alice).linkSelfAgent(ALICE_AGENT_ID)
      ).to.be.revertedWithCustomError(gateway, "NotVerifiedOnSelf");
    });

    it("should revert with ProofNotFresh if proof expired", async () => {
      await mockRegistry.setOwner(ALICE_AGENT_ID, alice.address);
      await mockRegistry.setHumanProof(ALICE_AGENT_ID, true);
      await mockRegistry.setProofFresh(ALICE_AGENT_ID, false);

      await expect(
        gateway.connect(alice).linkSelfAgent(ALICE_AGENT_ID)
      ).to.be.revertedWithCustomError(gateway, "ProofNotFresh");
    });
  });

  describe("isVerified", () => {
    it("should return true after linking", async () => {
      await setupValidAgent(ALICE_AGENT_ID, alice);
      await gateway.connect(alice).linkSelfAgent(ALICE_AGENT_ID);
      expect(await gateway.isVerified(alice.address)).to.be.true;
    });

    it("should return false for unlinked address", async () => {
      expect(await gateway.isVerified(bob.address)).to.be.false;
    });
  });

  describe("getAttestation", () => {
    it("should return correct struct after linking", async () => {
      await setupValidAgent(ALICE_AGENT_ID, alice);
      await gateway.connect(alice).linkSelfAgent(ALICE_AGENT_ID);

      const att = await gateway.getAttestation(alice.address);
      expect(att.verified).to.be.true;
      expect(att.selfAgentId).to.equal(ALICE_AGENT_ID);
      expect(att.verifiedAt).to.be.greaterThan(0);
    });

    it("should return default struct for unlinked address", async () => {
      const att = await gateway.getAttestation(bob.address);
      expect(att.verified).to.be.false;
      expect(att.selfAgentId).to.equal(0);
      expect(att.verifiedAt).to.equal(0);
    });
  });

  describe("multiple users", () => {
    it("should allow multiple users to verify independently", async () => {
      await setupValidAgent(ALICE_AGENT_ID, alice);
      await setupValidAgent(BOB_AGENT_ID, bob);
      await setupValidAgent(CHARLIE_AGENT_ID, charlie);

      await gateway.connect(alice).linkSelfAgent(ALICE_AGENT_ID);
      await gateway.connect(bob).linkSelfAgent(BOB_AGENT_ID);
      await gateway.connect(charlie).linkSelfAgent(CHARLIE_AGENT_ID);

      expect(await gateway.isVerified(alice.address)).to.be.true;
      expect(await gateway.isVerified(bob.address)).to.be.true;
      expect(await gateway.isVerified(charlie.address)).to.be.true;

      const attAlice = await gateway.getAttestation(alice.address);
      const attBob = await gateway.getAttestation(bob.address);
      expect(attAlice.selfAgentId).to.equal(ALICE_AGENT_ID);
      expect(attBob.selfAgentId).to.equal(BOB_AGENT_ID);
    });

    it("should count totalVerified correctly across multiple users", async () => {
      await setupValidAgent(ALICE_AGENT_ID, alice);
      await setupValidAgent(BOB_AGENT_ID, bob);
      await setupValidAgent(CHARLIE_AGENT_ID, charlie);

      expect(await gateway.totalVerified()).to.equal(0);

      await gateway.connect(alice).linkSelfAgent(ALICE_AGENT_ID);
      expect(await gateway.totalVerified()).to.equal(1);

      await gateway.connect(bob).linkSelfAgent(BOB_AGENT_ID);
      expect(await gateway.totalVerified()).to.equal(2);

      await gateway.connect(charlie).linkSelfAgent(CHARLIE_AGENT_ID);
      expect(await gateway.totalVerified()).to.equal(3);
    });
  });
});
