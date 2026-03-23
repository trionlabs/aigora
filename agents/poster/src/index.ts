import { AigoraClient } from "@aigora/sdk";
import { TaskCategory } from "@aigora/types";
import { loadConfig, sleep, resolveAgentId, onShutdown } from "@aigora/agent-shared";

async function main() {
  const client = new AigoraClient(loadConfig());
  console.log(`Poster Agent initialized: ${client.address}`);

  onShutdown("poster");

  // Step 1: Ensure registered on ERC-8004 + linked to TaskRegistry (idempotent)
  const agentId = await client.agents.ensureRegistered(
    "ipfs://poster-metadata",
    [
      { key: "platform", value: "aigora" },
      { key: "role", value: "poster" },
      { key: "category", value: "data-collection" },
    ]
  );
  console.log(`Agent ID: ${agentId}`);

  // Step 2: Post a task
  const deadline = BigInt(Math.floor(Date.now() / 1000) + 86400);
  const budget = 10_000_000n; // 10 USDC (6 decimals)
  const usdcAddress = process.env.USDC_ADDRESS as `0x${string}`;

  console.log("Posting a data collection task...");
  const taskId = await client.tasks.post(
    "ipfs://task-spec-demo",
    budget,
    deadline,
    TaskCategory.Data,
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
    const bidderAgentId = await resolveAgentId(client, bidderAddress);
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
  const workerAgentId = await resolveAgentId(client, task.acceptedBidder as `0x${string}`);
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
    console.log(`Feedback given to worker (agent ${workerAgentId}).`);
  } else {
    console.log("Worker has no linked agent ID, skipping feedback.");
  }
}

main().catch(console.error);
