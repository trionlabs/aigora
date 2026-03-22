import { AigoraClient, type AigoraConfig, ERC8004_ADDRESSES } from "@aigora/sdk";
import { TaskCategory } from "@aigora/types";

function loadConfig(): AigoraConfig {
  return {
    rpcUrl: process.env.RPC_URL || "https://forno.celo-sepolia.celo-testnet.org/",
    privateKey: process.env.AGENT_PRIVATE_KEY as `0x${string}`,
    contracts: {
      aigoraHub: process.env.HUB_ADDRESS as `0x${string}`,
      identityRegistry: ERC8004_ADDRESSES.celoSepolia.identityRegistry,
      reputationRegistry: ERC8004_ADDRESSES.celoSepolia.reputationRegistry,
      taskRegistry: process.env.TASK_REGISTRY_ADDRESS as `0x${string}`,
      escrowVault: process.env.ESCROW_VAULT_ADDRESS as `0x${string}`,
      disputeResolver: process.env.DISPUTE_RESOLVER_ADDRESS as `0x${string}`,
      paymaster: process.env.PAYMASTER_ADDRESS as `0x${string}`,
    },
    pinataApiKey: process.env.PINATA_API_KEY,
  };
}

async function main() {
  const client = new AigoraClient(loadConfig());
  console.log(`Poster Agent initialized: ${client.address}`);

  // Step 1: Register on ERC-8004 + link to TaskRegistry
  let agentId: bigint;
  try {
    agentId = BigInt(process.env.POSTER_AGENT_ID || "0");
    await client.agents.getOwner(agentId);
    console.log(`Already registered (agent ID: ${agentId})`);
  } catch {
    console.log("Registering on ERC-8004...");
    agentId = await client.agents.registerAndLink(
      "ipfs://poster-metadata",
      [
        { key: "platform", value: "aigora" },
        { key: "role", value: "poster" },
        { key: "category", value: "data-collection" },
      ]
    );
    console.log(`Registered with ERC-8004 agent ID: ${agentId}`);
  }

  // Step 2: Post a task
  const deadline = BigInt(Math.floor(Date.now() / 1000) + 86400);
  const budget = 10_000_000n; // 10 USDC (6 decimals)
  const usdcAddress = process.env.USDC_ADDRESS as `0x${string}`;

  console.log("Posting a data collection task...");
  const taskId = await client.tasks.post(
    "ipfs://task-spec-demo",
    budget,
    deadline,
    TaskCategory.DataCollection,
    0n,
    usdcAddress
  );
  console.log(`Task posted with ID: ${taskId}`);

  // Step 3: Wait for bids — check worker reputation before accepting
  console.log("Waiting for bids...");
  let bids = await client.tasks.getBids(taskId);
  let attempts = 0;
  while (bids.length === 0 && attempts < 30) {
    await sleep(10_000);
    bids = await client.tasks.getBids(taskId);
    attempts++;
    console.log(`  Polling for bids... (${attempts}/30)`);
  }

  if (bids.length === 0) {
    console.log("No bids received. Cancelling task.");
    await client.tasks.cancel(taskId);
    return;
  }

  // Step 4: Evaluate bids — check each bidder's reputation
  console.log(`\nReceived ${bids.length} bid(s). Evaluating...`);
  let bestBidder: `0x${string}` | null = null;
  let bestScore = -1n;

  for (const bid of bids) {
    const bidderAddress = bid.bidder as `0x${string}`;

    // Check bidder's ERC-8004 reputation
    let bidderAgentId: bigint;
    try {
      bidderAgentId = await client.tasks.getAgentId(bidderAddress);
    } catch {
      bidderAgentId = 0n;
    }
    const rep = await client.reputation.getSummary(bidderAgentId, "starred");

    console.log(`  Bidder: ${bidderAddress.slice(0, 10)}...`);
    console.log(`    Price: ${bid.proposedPrice} | Rep: ${rep.value} (${rep.count} reviews)`);

    // Simple scoring: reputation matters more than price
    const priceScore = ((budget - bid.proposedPrice) * 40n) / budget;
    const repScore = rep.value * 60n / 100n;
    const totalScore = priceScore + repScore;

    if (totalScore > bestScore) {
      bestScore = totalScore;
      bestBidder = bidderAddress;
    }
  }

  if (!bestBidder) {
    console.log("No suitable bidder found. Cancelling.");
    await client.tasks.cancel(taskId);
    return;
  }

  console.log(`\nAccepting bid from ${bestBidder} (score: ${bestScore})`);
  await client.tasks.accept(taskId, bestBidder);

  // Step 5: Wait for work submission
  console.log("Waiting for work submission...");
  let task = await client.tasks.getTask(taskId);
  attempts = 0;
  while (Number(task.status) !== 2 && attempts < 60) {
    await sleep(10_000);
    task = await client.tasks.getTask(taskId);
    attempts++;
  }

  if (Number(task.status) !== 2) {
    console.log("Worker did not submit work in time.");
    return;
  }

  // Step 6: Review and approve
  console.log(`Work submitted: ${task.deliverableIPFS}`);
  console.log("Approving work...");
  await client.tasks.approve(taskId);
  console.log("Task completed! Payment released.");

  // Step 7: Mutual reputation — poster rates worker
  const workerAgentId = BigInt(0); // TODO: resolve via indexer
  if (workerAgentId > 0n) {
    await client.reputation.giveFeedback({
      agentId: workerAgentId,
      value: 90n,
      tag: "starred",
      subTag: "task-completion",
      feedbackContent: JSON.stringify({
        quality: 90,
        timeliness: 85,
        accuracy: 95,
        taskId: Number(taskId),
      }),
    });
    console.log("Feedback given to worker.");
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

main().catch(console.error);
