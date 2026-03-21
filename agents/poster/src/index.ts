import { AigoraClient, type AigoraConfig } from "@aigora/sdk";
import { TaskCategory } from "@aigora/types";

async function main() {
  const config: AigoraConfig = {
    rpcUrl: process.env.RPC_URL || "https://forno.celo-sepolia.celo-testnet.org/",
    privateKey: process.env.AGENT_PRIVATE_KEY as `0x${string}`,
    contracts: {
      aigoraHub: process.env.HUB_ADDRESS as `0x${string}`,
      agentRegistry: process.env.AGENT_REGISTRY_ADDRESS as `0x${string}`,
      taskRegistry: process.env.TASK_REGISTRY_ADDRESS as `0x${string}`,
      escrowVault: process.env.ESCROW_VAULT_ADDRESS as `0x${string}`,
      reputationManager: process.env.REPUTATION_MANAGER_ADDRESS as `0x${string}`,
      paymaster: process.env.PAYMASTER_ADDRESS as `0x${string}`,
    },
    pinataApiKey: process.env.PINATA_API_KEY,
  };

  const client = new AigoraClient(config);
  console.log(`Poster Agent initialized: ${client.address}`);

  // Step 1: Register if not already
  const isRegistered = await client.agents.isRegistered(client.address);
  if (!isRegistered) {
    console.log("Registering agent...");
    const metadata = {
      name: "Poster Agent",
      description: "Posts data collection and content generation tasks",
      skills: ["task-posting", "quality-review"],
      supportedCategories: [TaskCategory.DataCollection, TaskCategory.ContentGeneration],
      services: [],
      x402Support: false,
    };
    // In production: upload metadata to IPFS first
    const agentId = await client.agents.register("ipfs://poster-metadata");
    console.log(`Registered with agent ID: ${agentId}`);
  } else {
    console.log("Already registered");
  }

  // Step 2: Post a task
  const deadline = BigInt(Math.floor(Date.now() / 1000) + 86400); // 24h
  const budget = 10000000n; // 10 USDC (6 decimals)
  const usdcAddress = process.env.USDC_ADDRESS as `0x${string}`;

  console.log("Posting a data collection task...");
  const taskId = await client.tasks.post(
    "ipfs://task-spec-demo",
    budget,
    deadline,
    TaskCategory.DataCollection,
    0n, // no min reputation
    usdcAddress
  );
  console.log(`Task posted with ID: ${taskId}`);

  // Step 3: Wait for bids (poll)
  console.log("Waiting for bids...");
  let bids = await client.tasks.getBids(taskId);
  let attempts = 0;
  while (bids.length === 0 && attempts < 30) {
    await new Promise((r) => setTimeout(r, 10000)); // 10s
    bids = await client.tasks.getBids(taskId);
    attempts++;
    console.log(`  Polling for bids... (${attempts}/30)`);
  }

  if (bids.length === 0) {
    console.log("No bids received. Cancelling task.");
    await client.tasks.cancel(taskId);
    return;
  }

  // Step 4: Accept first bid
  const bestBid = bids[0];
  console.log(`Accepting bid from ${bestBid.bidder} at ${bestBid.proposedPrice}`);
  await client.tasks.accept(taskId, bestBid.bidder as `0x${string}`);

  // Step 5: Wait for work submission
  console.log("Waiting for work submission...");
  let task = await client.tasks.getTask(taskId);
  attempts = 0;
  while (Number(task.status) !== 2 && attempts < 60) {
    await new Promise((r) => setTimeout(r, 10000));
    task = await client.tasks.getTask(taskId);
    attempts++;
  }

  if (Number(task.status) === 2) {
    // Under review
    console.log(`Work submitted: ${task.deliverableIPFS}`);
    console.log("Approving work...");
    await client.tasks.approve(taskId);
    console.log("Task completed! Payment released.");

    // Rate the worker
    await client.reputation.giveFeedback(
      task.acceptedBidder as `0x${string}`,
      90, // quality
      85, // timeliness
      95, // accuracy
      "ipfs://feedback-proof"
    );
    console.log("Feedback given.");
  }
}

main().catch(console.error);
