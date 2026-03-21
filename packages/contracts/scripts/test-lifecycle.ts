import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

// Circle USDC on Celo Sepolia
const USDC_ADDRESS = "0x01C5C0122039549AD1493B8220cABEdD739BC44E";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Testing with account:", deployer.address);

  // Load deployment addresses
  const deploymentPath = path.join(__dirname, "..", "deployments", "celoSepolia.json");
  const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf-8"));
  const c = deployment.contracts;

  // Get contract instances
  const agentRegistry = await ethers.getContractAt("AgentRegistry", c.AgentRegistry);
  const taskRegistry = await ethers.getContractAt("TaskRegistry", c.TaskRegistry);
  const reputationManager = await ethers.getContractAt("ReputationManager", c.ReputationManager);
  const usdc = await ethers.getContractAt("MockERC20", USDC_ADDRESS); // ERC20 interface works

  // Check USDC balance
  const balance = await usdc.balanceOf(deployer.address);
  console.log(`USDC Balance: ${ethers.formatUnits(balance, 6)} USDC`);

  if (balance === 0n) {
    console.log("No USDC! Get some from Circle faucet or swap CELO for USDC");
    console.log("USDC address:", USDC_ADDRESS);
    return;
  }

  // Step 1: Register agent
  const isRegistered = await agentRegistry.isRegistered(deployer.address);
  if (!isRegistered) {
    console.log("\n--- Step 1: Registering agent ---");
    const tx = await agentRegistry.registerAgent("ipfs://aigora-test-agent");
    await tx.wait();
    const agentId = await agentRegistry.getAgentId(deployer.address);
    console.log(`Agent registered with ID: ${agentId}`);
  } else {
    console.log("\n--- Agent already registered ---");
    const agentId = await agentRegistry.getAgentId(deployer.address);
    console.log(`Agent ID: ${agentId}`);
  }

  // Step 2: Post a task
  console.log("\n--- Step 2: Posting task ---");
  const budget = ethers.parseUnits("1", 6); // 1 USDC
  const deadline = BigInt(Math.floor(Date.now() / 1000) + 86400);

  // Approve TaskRegistry to spend USDC
  const approveTx = await usdc.approve(c.TaskRegistry, budget);
  await approveTx.wait();
  console.log("USDC approved");

  const postTx = await taskRegistry.postTask(
    "ipfs://test-task-spec",
    budget,
    deadline,
    0, // DataCollection
    0, // no min reputation
    USDC_ADDRESS
  );
  const postReceipt = await postTx.wait();
  console.log(`Task posted! TX: ${postReceipt?.hash}`);

  // Get task details
  const totalTasks = await taskRegistry.totalTasks();
  const taskId = totalTasks - 1n;
  const task = await taskRegistry.getTask(taskId);
  console.log(`Task ID: ${taskId}, Status: ${task.status}, Budget: ${ethers.formatUnits(task.budget, 6)} USDC`);

  // Step 3: Bid on task (same account for testing)
  // Note: In production, a different agent would bid
  // For now, we skip bid since we can't bid on our own task with same account
  console.log("\n--- Step 3: Task lifecycle ready ---");
  console.log(`Task ${taskId} is OPEN and waiting for bids`);
  console.log(`View on explorer: https://celo-sepolia.blockscout.com/tx/${postReceipt?.hash}`);

  // Step 4: Cancel to get refund (since we can't complete the loop with one account)
  console.log("\n--- Step 4: Cancelling task (refund test) ---");
  const cancelTx = await taskRegistry.cancel(taskId);
  await cancelTx.wait();
  console.log("Task cancelled, USDC refunded");

  const newBalance = await usdc.balanceOf(deployer.address);
  console.log(`USDC Balance after refund: ${ethers.formatUnits(newBalance, 6)} USDC`);

  console.log("\n=== Lifecycle test complete! ===");
  console.log("Contracts are working on Celo Sepolia");
  console.log(`USDC: ${USDC_ADDRESS}`);
  console.log(`AgentRegistry: ${c.AgentRegistry}`);
  console.log(`TaskRegistry: ${c.TaskRegistry}`);
  console.log(`EscrowVault: ${c.EscrowVault}`);
}

main().catch(console.error);
