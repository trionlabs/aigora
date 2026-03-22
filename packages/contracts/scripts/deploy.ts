import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

// ERC-8004 deployed contracts on Celo Sepolia
const ERC8004_IDENTITY_REGISTRY = "0x8004A818BFB912233c491871b3d84c89A494BD9e";
const ERC8004_REPUTATION_REGISTRY = "0x8004B663056A597Dffe9eCcC1965A193B7388713";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying with:", deployer.address);

  const FEE_BPS = 250; // 2.5%
  const MAX_REVISIONS = 3;
  const REVIEW_TIMEOUT = 86400; // 1 day
  const SUBMISSION_TIMEOUT = 172800; // 2 days
  const DISPUTE_TIMEOUT = 604800; // 7 days
  const BID_DEPOSIT = ethers.parseUnits("1", 6); // 1 USDC
  const MAX_SPONSORED = 5;

  // 1. Deploy AigoraHub
  const Hub = await ethers.getContractFactory("AigoraHub");
  const hub = await Hub.deploy(FEE_BPS, MAX_REVISIONS, REVIEW_TIMEOUT, SUBMISSION_TIMEOUT);
  await hub.waitForDeployment();
  const hubAddr = await hub.getAddress();
  console.log("AigoraHub:", hubAddr);

  // 2. Deploy EscrowVault (reads fee from hub)
  const Escrow = await ethers.getContractFactory("EscrowVault");
  const escrow = await Escrow.deploy(hubAddr, deployer.address);
  await escrow.waitForDeployment();
  const escrowAddr = await escrow.getAddress();
  console.log("EscrowVault:", escrowAddr);

  // 3. Deploy TaskRegistry (uses ERC-8004 registries)
  const TaskReg = await ethers.getContractFactory("TaskRegistry");
  const taskReg = await TaskReg.deploy(
    hubAddr,
    ERC8004_IDENTITY_REGISTRY,
    ERC8004_REPUTATION_REGISTRY,
    escrowAddr,
    BID_DEPOSIT
  );
  await taskReg.waitForDeployment();
  const taskRegAddr = await taskReg.getAddress();
  console.log("TaskRegistry:", taskRegAddr);

  // 4. Deploy DisputeResolver (deployer gets VALIDATOR_ROLE)
  const Dispute = await ethers.getContractFactory("DisputeResolver");
  const dispute = await Dispute.deploy(hubAddr, deployer.address, DISPUTE_TIMEOUT);
  await dispute.waitForDeployment();
  const disputeAddr = await dispute.getAddress();
  console.log("DisputeResolver:", disputeAddr);

  // 5. Deploy Paymaster
  const Paymaster = await ethers.getContractFactory("Paymaster");
  const paymaster = await Paymaster.deploy(MAX_SPONSORED);
  await paymaster.waitForDeployment();
  const paymasterAddr = await paymaster.getAddress();
  console.log("Paymaster:", paymasterAddr);

  // 6. Wire contracts via AigoraHub
  console.log("\nWiring contracts...");
  await hub.setContract("taskRegistry", taskRegAddr);
  await hub.setContract("escrowVault", escrowAddr);
  await hub.setContract("identityRegistry", ERC8004_IDENTITY_REGISTRY);
  await hub.setContract("reputationRegistry", ERC8004_REPUTATION_REGISTRY);
  await hub.setContract("disputeResolver", disputeAddr);
  await hub.setContract("paymaster", paymasterAddr);

  // 7. Set task registry on escrow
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
      IdentityRegistry: ERC8004_IDENTITY_REGISTRY,
      ReputationRegistry: ERC8004_REPUTATION_REGISTRY,
      EscrowVault: escrowAddr,
      TaskRegistry: taskRegAddr,
      DisputeResolver: disputeAddr,
      Paymaster: paymasterAddr,
    },
    config: {
      platformFeeBps: FEE_BPS,
      maxRevisions: MAX_REVISIONS,
      reviewTimeout: REVIEW_TIMEOUT,
      submissionTimeout: SUBMISSION_TIMEOUT,
      disputeTimeout: DISPUTE_TIMEOUT,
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
