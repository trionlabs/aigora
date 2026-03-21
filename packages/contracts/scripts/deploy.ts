import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying with:", deployer.address);

  const FEE_BPS = 250; // 2.5%
  const MAX_REVISIONS = 3;
  const REVIEW_TIMEOUT = 86400; // 1 day
  const BID_DEPOSIT = ethers.parseUnits("1", 6); // 1 USDC
  const MAX_SPONSORED = 5;

  // 1. Deploy AigoraHub
  const Hub = await ethers.getContractFactory("AigoraHub");
  const hub = await Hub.deploy(FEE_BPS, MAX_REVISIONS, REVIEW_TIMEOUT);
  await hub.waitForDeployment();
  const hubAddr = await hub.getAddress();
  console.log("AigoraHub:", hubAddr);

  // 2. Deploy AgentRegistry
  const AgentReg = await ethers.getContractFactory("AgentRegistry");
  const agentReg = await AgentReg.deploy();
  await agentReg.waitForDeployment();
  const agentRegAddr = await agentReg.getAddress();
  console.log("AgentRegistry:", agentRegAddr);

  // 3. Deploy ReputationManager
  const RepMgr = await ethers.getContractFactory("ReputationManager");
  const repMgr = await RepMgr.deploy();
  await repMgr.waitForDeployment();
  const repMgrAddr = await repMgr.getAddress();
  console.log("ReputationManager:", repMgrAddr);

  // 4. Deploy EscrowVault
  const Escrow = await ethers.getContractFactory("EscrowVault");
  const escrow = await Escrow.deploy(hubAddr, deployer.address, FEE_BPS);
  await escrow.waitForDeployment();
  const escrowAddr = await escrow.getAddress();
  console.log("EscrowVault:", escrowAddr);

  // 5. Deploy TaskRegistry
  const TaskReg = await ethers.getContractFactory("TaskRegistry");
  const taskReg = await TaskReg.deploy(
    hubAddr,
    agentRegAddr,
    repMgrAddr,
    escrowAddr,
    BID_DEPOSIT
  );
  await taskReg.waitForDeployment();
  const taskRegAddr = await taskReg.getAddress();
  console.log("TaskRegistry:", taskRegAddr);

  // 6. Deploy Paymaster
  const Paymaster = await ethers.getContractFactory("Paymaster");
  const paymaster = await Paymaster.deploy(MAX_SPONSORED);
  await paymaster.waitForDeployment();
  const paymasterAddr = await paymaster.getAddress();
  console.log("Paymaster:", paymasterAddr);

  // 7. Wire contracts via AigoraHub
  console.log("\nWiring contracts...");
  await hub.setContract("taskRegistry", taskRegAddr);
  await hub.setContract("escrowVault", escrowAddr);
  await hub.setContract("agentRegistry", agentRegAddr);
  await hub.setContract("reputationManager", repMgrAddr);
  await hub.setContract("paymaster", paymasterAddr);

  // 8. Set task registry on escrow
  await escrow.setTaskRegistry(taskRegAddr);

  console.log("All contracts wired!\n");

  // Save deployment addresses
  const network = await ethers.provider.getNetwork();
  const deployment = {
    network: network.name,
    chainId: Number(network.chainId),
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
    contracts: {
      AigoraHub: hubAddr,
      AgentRegistry: agentRegAddr,
      ReputationManager: repMgrAddr,
      EscrowVault: escrowAddr,
      TaskRegistry: taskRegAddr,
      Paymaster: paymasterAddr,
    },
    config: {
      platformFeeBps: FEE_BPS,
      maxRevisions: MAX_REVISIONS,
      reviewTimeout: REVIEW_TIMEOUT,
      bidDeposit: BID_DEPOSIT.toString(),
      maxSponsored: MAX_SPONSORED,
    },
  };

  const deployDir = path.join(__dirname, "..", "deployments");
  if (!fs.existsSync(deployDir)) {
    fs.mkdirSync(deployDir, { recursive: true });
  }
  const filename = `${network.name || "localhost"}.json`;
  fs.writeFileSync(
    path.join(deployDir, filename),
    JSON.stringify(deployment, null, 2)
  );
  console.log(`Deployment saved to deployments/${filename}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
