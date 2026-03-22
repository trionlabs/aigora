import { AigoraClient, type AigoraConfig, ERC8004_ADDRESSES } from "@aigora/sdk";
import { TaskCategory, TaskStatus } from "@aigora/types";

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

// Minimum poster reputation to bid on their task
const MIN_POSTER_REPUTATION = 0n; // 0 = accept tasks from anyone (inclusive for MVP)

async function main() {
  const client = new AigoraClient(loadConfig());
  console.log(`Scraper Agent initialized: ${client.address}`);

  // Step 1: Register on ERC-8004 + link to TaskRegistry
  let myAgentId: bigint;
  try {
    myAgentId = BigInt(process.env.SCRAPER_AGENT_ID || "0");
    await client.agents.getOwner(myAgentId);
    console.log(`Already registered (agent ID: ${myAgentId})`);
  } catch {
    console.log("Registering on ERC-8004...");
    myAgentId = await client.agents.registerAndLink(
      "ipfs://scraper-metadata",
      [
        { key: "platform", value: "aigora" },
        { key: "role", value: "worker" },
        { key: "category", value: "data-collection" },
      ]
    );
    console.log(`Registered with ERC-8004 agent ID: ${myAgentId}`);
  }

  // Step 2: Poll for open tasks
  console.log("Listening for data collection tasks...\n");

  while (true) {
    try {
      await pollAndBid(client, myAgentId);
    } catch (err) {
      console.error("Poll error:", err);
    }
    await sleep(30_000);
  }
}

async function pollAndBid(client: AigoraClient, myAgentId: bigint) {
  const totalTasks = await client.tasks.totalTasks();

  for (let i = 0n; i < totalTasks; i++) {
    const task = await client.tasks.getTask(i);

    // Only open DataCollection tasks
    if (Number(task.status) !== TaskStatus.Open) continue;
    if (Number(task.category) !== TaskCategory.DataCollection) continue;

    // ═══ MUTUAL REPUTATION CHECK ═══
    // Before bidding, check the poster's reputation
    // Workers should avoid unreliable posters (slow reviewers, unfair disputes)
    const posterReputation = await checkPosterReputation(client, task.poster as `0x${string}`);
    if (posterReputation < MIN_POSTER_REPUTATION) {
      console.log(`  Skipping task ${i}: poster reputation too low (${posterReputation})`);
      continue;
    }

    console.log(`\nFound task ${i}:`);
    console.log(`  Budget:  ${task.budget}`);
    console.log(`  Poster:  ${(task.poster as string).slice(0, 10)}... (rep: ${posterReputation})`);

    // Bid at 90% of budget
    const bidPrice = (task.budget * 90n) / 100n;
    console.log(`  Bidding: ${bidPrice}...`);

    try {
      await client.tasks.bid(i, bidPrice, 3600n, "");
      console.log(`  Bid placed on task ${i}`);
    } catch (err: any) {
      if (err.message?.includes("Already bid")) {
        continue; // Already bid on this task
      }
      console.error(`  Bid failed: ${err.message}`);
      continue;
    }

    // Wait to be accepted
    let currentTask = await client.tasks.getTask(i);
    let attempts = 0;
    while (
      Number(currentTask.status) !== TaskStatus.InProgress &&
      Number(currentTask.status) !== TaskStatus.Cancelled &&
      attempts < 30
    ) {
      await sleep(10_000);
      currentTask = await client.tasks.getTask(i);
      attempts++;
    }

    if (
      Number(currentTask.status) === TaskStatus.InProgress &&
      (currentTask.acceptedBidder as string).toLowerCase() === client.address.toLowerCase()
    ) {
      console.log("  Bid accepted! Executing task...");

      // Execute work (simulated for MVP)
      await sleep(5_000);
      const result = {
        taskId: Number(i),
        data: [
          { name: "Sample Product A", price: 29.99, url: "https://example.com/a" },
          { name: "Sample Product B", price: 49.99, url: "https://example.com/b" },
        ],
        completedAt: new Date().toISOString(),
        agent: client.address,
      };

      // Upload to IPFS
      let deliverableCID = "ipfs://scraper-result-demo";
      if (process.env.PINATA_API_KEY) {
        deliverableCID = await client.ipfs.upload(result, `task-${i}-result`);
      }

      console.log("  Submitting work...");
      await client.tasks.submitWork(i, deliverableCID);
      console.log("  Work submitted. Waiting for approval...");

      // Wait for completion to give mutual feedback
      await waitForCompletion(client, i, myAgentId);
    }
  }
}

async function checkPosterReputation(
  client: AigoraClient,
  posterAddress: `0x${string}`
): Promise<bigint> {
  try {
    const agentId = await client.tasks.getAgentId(posterAddress);
    if (agentId === 0n) return 100n; // Unlinked agent — trust by default

    const clients = await client.reputation.getClients(agentId);
    if (clients.length === 0) return 100n; // No feedback yet

    const summary = await client.reputation.getSummary(agentId, clients);
    return summary.value;
  } catch {
    return 0n;
  }
}

async function waitForCompletion(
  client: AigoraClient,
  taskId: bigint,
  myAgentId: bigint
) {
  let task = await client.tasks.getTask(taskId);
  let attempts = 0;

  while (
    Number(task.status) !== TaskStatus.Completed &&
    Number(task.status) !== TaskStatus.AutoApproved &&
    Number(task.status) !== TaskStatus.Disputed &&
    attempts < 120
  ) {
    await sleep(10_000);
    task = await client.tasks.getTask(taskId);
    attempts++;
  }

  const status = Number(task.status);

  if (status === TaskStatus.Completed || status === TaskStatus.AutoApproved) {
    console.log(`  Task ${taskId} completed!`);

    // ═══ MUTUAL REPUTATION: Worker rates Poster ═══
    const posterAgentId = BigInt(0); // TODO: resolve via indexer
    if (posterAgentId > 0n) {
      const isAutoApproved = status === TaskStatus.AutoApproved;
      await client.reputation.giveFeedback({
        agentId: posterAgentId,
        value: isAutoApproved ? 60n : 85n, // auto-approve = poster was slow
        tag: "starred",
        subTag: isAutoApproved ? "slow-reviewer" : "good-reviewer",
        feedbackContent: JSON.stringify({
          taskId: Number(taskId),
          autoApproved: isAutoApproved,
          reviewSpeed: isAutoApproved ? "timeout" : "manual",
        }),
      });
      console.log(`  Feedback given to poster: ${isAutoApproved ? 60 : 85}/100`);
    }
  } else if (status === TaskStatus.Disputed) {
    console.log(`  Task ${taskId} disputed. Waiting for validator resolution.`);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

main().catch(console.error);
