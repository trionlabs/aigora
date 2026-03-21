import { run } from "hardhat";
import * as fs from "fs";
import * as path from "path";

async function main() {
  const deploymentPath = path.join(__dirname, "..", "deployments", "celoSepolia.json");
  if (!fs.existsSync(deploymentPath)) {
    console.error("No deployment file found. Deploy first.");
    return;
  }

  const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf-8"));
  const contracts = deployment.contracts;
  const config = deployment.config;

  const verifications = [
    {
      name: "AigoraHub",
      address: contracts.AigoraHub,
      args: [config.platformFeeBps, config.maxRevisions, config.reviewTimeout],
    },
    {
      name: "AgentRegistry",
      address: contracts.AgentRegistry,
      args: [],
    },
    {
      name: "ReputationManager",
      address: contracts.ReputationManager,
      args: [],
    },
    {
      name: "EscrowVault",
      address: contracts.EscrowVault,
      args: [contracts.AigoraHub, deployment.deployer, config.platformFeeBps],
    },
    {
      name: "TaskRegistry",
      address: contracts.TaskRegistry,
      args: [
        contracts.AigoraHub,
        contracts.AgentRegistry,
        contracts.ReputationManager,
        contracts.EscrowVault,
        config.bidDeposit,
      ],
    },
    {
      name: "Paymaster",
      address: contracts.Paymaster,
      args: [config.maxSponsored],
    },
  ];

  for (const v of verifications) {
    console.log(`\nVerifying ${v.name} at ${v.address}...`);
    try {
      await run("verify:verify", {
        address: v.address,
        constructorArguments: v.args,
      });
      console.log(`✓ ${v.name} verified`);
    } catch (e: any) {
      if (e.message.includes("Already Verified") || e.message.includes("already verified")) {
        console.log(`✓ ${v.name} already verified`);
      } else {
        console.error(`✗ ${v.name} failed:`, e.message);
      }
    }
  }
}

main().catch(console.error);
