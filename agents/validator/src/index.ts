import { AigoraClient } from "@aigora/sdk";
import { TaskStatus } from "@aigora/types";
import { analyzeDeliverable } from "./analyzer";
import { loadConfig, sleep } from "../../shared";

async function main() {
  const client = new AigoraClient(loadConfig("VALIDATOR_PRIVATE_KEY"));
  console.log(`Validator Agent initialized: ${client.address}`);

  // Step 1: Ensure registered on ERC-8004 + linked to TaskRegistry (idempotent)
  const agentId = await client.agents.ensureRegistered(
    "ipfs://validator-metadata",
    [
      { key: "platform", value: "aigora" },
      { key: "role", value: "validator" },
      { key: "category", value: "dispute-resolution" },
    ]
  );
  console.log(`Agent ID: ${agentId}`);

  // Step 2: Poll for disputed tasks
  console.log("Listening for disputed tasks...\n");

  let lastSeen = 0n;
  while (true) {
    try {
      lastSeen = await pollDisputedTasks(client, lastSeen);
    } catch (err) {
      console.error("Poll error:", err);
    }
    await sleep(30_000);
  }
}

async function pollDisputedTasks(client: AigoraClient, startFrom: bigint): Promise<bigint> {
  const totalTasks = await client.tasks.totalTasks();

  for (let i = startFrom; i < totalTasks; i++) {
    const task = await client.tasks.getTask(i);

    if (Number(task.status) !== TaskStatus.Disputed) continue;

    console.log(`\n═══ Disputed Task #${i} ═══`);
    console.log(`  Poster:    ${task.poster}`);
    console.log(`  Worker:    ${task.acceptedBidder}`);
    console.log(`  Budget:    ${task.budget}`);
    console.log(`  Spec:      ${task.specIPFS}`);
    console.log(`  Work:      ${task.deliverableIPFS}`);

    // Download spec and deliverable from IPFS
    let spec: unknown;
    let deliverable: unknown;

    try {
      spec = await client.ipfs.download(task.specIPFS);
      deliverable = await client.ipfs.download(task.deliverableIPFS);
    } catch (err) {
      console.error(`  Failed to download IPFS content: ${err}`);
      continue;
    }

    // AI analysis
    console.log("  Analyzing deliverable against spec...");
    const analysis = await analyzeDeliverable(spec, deliverable, {
      apiKey: process.env.OPENROUTER_API_KEY || "",
      model: process.env.AI_MODEL || "qwen/qwen3-coder:free",
      baseUrl: process.env.AI_BASE_URL || "https://openrouter.ai/api/v1",
    });

    console.log(`  Score:      ${analysis.score}/100`);
    console.log(`  Format:     ${analysis.formatCompliant ? "✓" : "✗"}`);
    console.log(`  Complete:   ${analysis.completenessScore}/100`);
    console.log(`  Quality:    ${analysis.qualityScore}/100`);
    console.log(`  Resolution: ${analysis.resolution}`);
    console.log(`  Reasoning:  ${analysis.reasoning}`);

    // Upload analysis report to IPFS
    const reportCID = await client.ipfs.upload(
      {
        taskId: Number(i),
        analysis,
        timestamp: new Date().toISOString(),
        validator: client.address,
      },
      `dispute-report-task-${i}`
    );

    console.log(`  Report:     ${reportCID}`);

    // Resolve dispute on-chain via DisputeResolver (requires VALIDATOR_ROLE)
    const resolutionMap: Record<string, number> = {
      FavorPoster: 1,
      FavorWorker: 2,
      Split: 3,
    };
    const resolutionCode = resolutionMap[analysis.resolution] ?? 3;

    try {
      const disputeId = await client.tasks.getDisputeIdForTask(i);
      if (disputeId > 0n) {
        await client.tasks.resolveDispute(disputeId, resolutionCode);
        console.log(`  ✓ Dispute #${disputeId} resolved on-chain: ${analysis.resolution}`);
      } else {
        console.log(`  ⚠ No dispute record found for task #${i}`);
      }
    } catch (err: any) {
      console.error(`  ✗ Failed to resolve dispute on-chain: ${err.message}`);
      console.log(`  ➤ Recommended resolution: ${analysis.resolution}`);
    }

    // Give mutual reputation feedback
    const posterAgentId = await getAgentId(client, task.poster as `0x${string}`);
    const workerAgentId = await getAgentId(client, task.acceptedBidder as `0x${string}`);

    if (workerAgentId > 0n) {
      await client.reputation.giveFeedback({
        agentId: workerAgentId,
        value: BigInt(analysis.score),
        tag: "starred",
        subTag: "dispute-resolution",
        feedbackURI: reportCID,
        feedbackContent: JSON.stringify(analysis),
      });
      console.log(`  Feedback given to worker (agent ${workerAgentId}): ${analysis.score}/100`);
    }

    if (posterAgentId > 0n) {
      // Rate poster based on whether dispute was justified
      const posterScore = analysis.score < 30 ? 90n : analysis.score >= 70 ? 40n : 60n;
      await client.reputation.giveFeedback({
        agentId: posterAgentId,
        value: posterScore,
        tag: "starred",
        subTag: "dispute-accuracy",
        feedbackURI: reportCID,
      });
      console.log(`  Feedback given to poster (agent ${posterAgentId}): ${posterScore}/100`);
    }
  }
  return totalTasks;
}

async function getAgentId(client: AigoraClient, address: `0x${string}`): Promise<bigint> {
  try {
    return await client.tasks.getAgentId(address);
  } catch {
    return 0n;
  }
}

main().catch(console.error);
