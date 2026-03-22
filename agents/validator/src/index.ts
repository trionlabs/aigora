import { AigoraClient, type AigoraConfig, ERC8004_ADDRESSES } from "@aigora/sdk";
import { TaskStatus } from "@aigora/types";
import { analyzeDeliverable, type AnalysisResult } from "./analyzer";

function loadConfig(): AigoraConfig {
  return {
    rpcUrl: process.env.RPC_URL || "https://forno.celo-sepolia.celo-testnet.org/",
    privateKey: process.env.VALIDATOR_PRIVATE_KEY as `0x${string}`,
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
  console.log(`Validator Agent initialized: ${client.address}`);

  // Step 1: Register on ERC-8004 if needed
  try {
    await client.agents.getOwner(BigInt(process.env.VALIDATOR_AGENT_ID || "0"));
    console.log("Already registered on ERC-8004");
  } catch {
    console.log("Registering validator agent on ERC-8004...");
    const agentId = await client.agents.registerAndLink(
      "ipfs://validator-metadata",
      [
        { key: "platform", value: "aigora" },
        { key: "role", value: "validator" },
        { key: "category", value: "dispute-resolution" },
      ]
    );
    console.log(`Registered with ERC-8004 agent ID: ${agentId}`);
  }

  // Step 2: Poll for disputed tasks
  console.log("Listening for disputed tasks...\n");

  while (true) {
    try {
      await pollDisputedTasks(client);
    } catch (err) {
      console.error("Poll error:", err);
    }
    await sleep(30_000);
  }
}

async function pollDisputedTasks(client: AigoraClient) {
  const totalTasks = await client.tasks.totalTasks();

  for (let i = 0n; i < totalTasks; i++) {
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
      model: process.env.AI_MODEL || "openai/gpt-4o",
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
}

async function getAgentId(client: AigoraClient, address: `0x${string}`): Promise<bigint> {
  try {
    return await client.tasks.getAgentId(address);
  } catch {
    return 0n;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

main().catch(console.error);
