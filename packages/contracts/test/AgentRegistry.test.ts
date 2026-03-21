import { expect } from "chai";
import { ethers } from "hardhat";
import { AgentRegistry } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("AgentRegistry", () => {
  let registry: AgentRegistry;
  let owner: SignerWithAddress;
  let agent1: SignerWithAddress;
  let agent2: SignerWithAddress;

  beforeEach(async () => {
    [owner, agent1, agent2] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("AgentRegistry");
    registry = await Factory.deploy();
  });

  describe("registerAgent", () => {
    it("should register an agent and mint NFT", async () => {
      const tx = await registry
        .connect(agent1)
        .registerAgent("ipfs://QmAgent1");
      await expect(tx)
        .to.emit(registry, "AgentRegistered")
        .withArgs(0, agent1.address, "ipfs://QmAgent1");
      expect(await registry.isRegistered(agent1.address)).to.be.true;
      expect(await registry.ownerOf(0)).to.equal(agent1.address);
      expect(await registry.tokenURI(0)).to.equal("ipfs://QmAgent1");
    });

    it("should prevent double registration", async () => {
      await registry.connect(agent1).registerAgent("ipfs://QmAgent1");
      await expect(
        registry.connect(agent1).registerAgent("ipfs://QmAgent2")
      ).to.be.revertedWith("Already registered");
    });

    it("should assign sequential agent IDs", async () => {
      await registry.connect(agent1).registerAgent("ipfs://QmAgent1");
      await registry.connect(agent2).registerAgent("ipfs://QmAgent2");
      expect(await registry.getAgentId(agent1.address)).to.equal(0);
      expect(await registry.getAgentId(agent2.address)).to.equal(1);
    });
  });

  describe("setAgentWallet", () => {
    it("should set agent wallet", async () => {
      await registry.connect(agent1).registerAgent("ipfs://QmAgent1");
      const tx = await registry
        .connect(agent1)
        .setAgentWallet(0, agent2.address);
      await expect(tx)
        .to.emit(registry, "AgentWalletSet")
        .withArgs(0, agent2.address);
      expect(await registry.agentWallets(0)).to.equal(agent2.address);
    });

    it("should reject non-owner setting wallet", async () => {
      await registry.connect(agent1).registerAgent("ipfs://QmAgent1");
      await expect(
        registry.connect(agent2).setAgentWallet(0, agent2.address)
      ).to.be.revertedWith("Not agent owner");
    });
  });

  describe("updateMetadata", () => {
    it("should update metadata URI", async () => {
      await registry.connect(agent1).registerAgent("ipfs://QmAgent1");
      const tx = await registry
        .connect(agent1)
        .updateMetadata(0, "ipfs://QmUpdated");
      await expect(tx)
        .to.emit(registry, "AgentMetadataUpdated")
        .withArgs(0, "ipfs://QmUpdated");
      expect(await registry.tokenURI(0)).to.equal("ipfs://QmUpdated");
    });

    it("should reject non-owner updating metadata", async () => {
      await registry.connect(agent1).registerAgent("ipfs://QmAgent1");
      await expect(
        registry.connect(agent2).updateMetadata(0, "ipfs://QmHack")
      ).to.be.revertedWith("Not agent owner");
    });
  });

  describe("totalAgents", () => {
    it("should track total agents", async () => {
      expect(await registry.totalAgents()).to.equal(0);
      await registry.connect(agent1).registerAgent("ipfs://Qm1");
      expect(await registry.totalAgents()).to.equal(1);
      await registry.connect(agent2).registerAgent("ipfs://Qm2");
      expect(await registry.totalAgents()).to.equal(2);
    });
  });

  describe("getAgentId", () => {
    it("should revert for unregistered address", async () => {
      await expect(
        registry.getAgentId(agent1.address)
      ).to.be.revertedWith("Not registered");
    });
  });
});
