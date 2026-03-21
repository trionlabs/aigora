import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Account:", deployer.address);

  const deploymentPath = path.join(__dirname, "..", "deployments", "celoSepolia.json");
  const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf-8"));

  const agentRegistry = await ethers.getContractAt("AgentRegistry", deployment.contracts.AgentRegistry);

  const isRegistered = await agentRegistry.isRegistered(deployer.address);
  if (isRegistered) {
    const agentId = await agentRegistry.getAgentId(deployer.address);
    console.log(`Already registered! Agent ID: ${agentId}`);
    const uri = await agentRegistry.tokenURI(agentId);
    console.log(`Metadata URI: ${uri}`);
    const total = await agentRegistry.totalAgents();
    console.log(`Total agents: ${total}`);
    return;
  }

  console.log("Registering agent on Celo Sepolia...");
  const tx = await agentRegistry.registerAgent("ipfs://aigora-poster-agent-v1");
  console.log(`TX sent: ${tx.hash}`);
  const receipt = await tx.wait();
  console.log(`Confirmed in block ${receipt?.blockNumber}`);

  const agentId = await agentRegistry.getAgentId(deployer.address);
  console.log(`Agent registered! ID: ${agentId}`);
  console.log(`Explorer: https://celo-sepolia.blockscout.com/tx/${tx.hash}`);
}

main().catch(console.error);
