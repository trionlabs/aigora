import { AigoraClient } from "@aigora/sdk";
import { TaskCategory, TaskStatus } from "@aigora/types";
import { loadConfig, sleep, resolveAgentId, onShutdown } from "@aigora/agent-shared";

let running = true;

async function main() {
  const client = new AigoraClient(loadConfig());
  console.log(`Writer Agent initialized: ${client.address}`);

  onShutdown("writer", () => {
    running = false;
  });

  // Step 1: Ensure registered on ERC-8004 + linked to TaskRegistry (idempotent)
  const myAgentId = await client.agents.ensureRegistered(
    "ipfs://writer-metadata",
    [
      { key: "platform", value: "aigora" },
      { key: "role", value: "worker" },
      { key: "category", value: "content-generation" },
    ]
  );
  console.log(`Agent ID: ${myAgentId}`);

  // Step 2: Poll for open Content tasks
  console.log("Listening for content generation tasks...\n");

  let lastSeen = 0n;
  while (running) {
    try {
      lastSeen = await pollAndBid(client, myAgentId, lastSeen);
    } catch (err) {
      console.error("Poll error:", err);
    }
    await sleep(30_000);
  }
}

async function pollAndBid(
  client: AigoraClient,
  myAgentId: bigint,
  startFrom: bigint
): Promise<bigint> {
  const totalTasks = await client.tasks.totalTasks();

  for (let i = startFrom; i < totalTasks; i++) {
    if (!running) break;

    const task = await client.tasks.getTask(i);

    // Only open Content tasks (TaskCategory.Content = 1)
    if (Number(task.status) !== TaskStatus.Open) continue;
    if (Number(task.category) !== TaskCategory.Content) continue;

    // Skip tasks we already bid on
    const bids = await client.tasks.getBids(i);
    const alreadyBid = (bids as any[]).some(
      (b: any) =>
        (b.bidder as string).toLowerCase() === client.address.toLowerCase()
    );
    if (alreadyBid) continue;

    console.log(`\nFound content task ${i}:`);
    console.log(`  Budget:  ${task.budget}`);
    console.log(`  Poster:  ${(task.poster as string).slice(0, 10)}...`);

    // Bid at 85% of budget
    const bidPrice = (task.budget * 85n) / 100n;
    console.log(`  Bidding: ${bidPrice}...`);

    try {
      await client.tasks.bid(i, bidPrice, 7200n, "");
      console.log(`  Bid placed on task ${i}`);
    } catch (err: any) {
      console.error(`  Bid failed: ${err.message}`);
      continue;
    }

    // Wait to be accepted
    let currentTask = await client.tasks.getTask(i);
    let attempts = 0;
    while (
      running &&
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
      (currentTask.acceptedBidder as string).toLowerCase() ===
        client.address.toLowerCase()
    ) {
      console.log("  Bid accepted! Generating content...");

      const result = await generateContent(client, i, currentTask);

      // Upload to IPFS
      let deliverableCID = "ipfs://writer-result-demo";
      if (process.env.PINATA_API_KEY) {
        deliverableCID = await client.ipfs.upload(result, `task-${i}-content`);
      }

      console.log("  Submitting work...");
      await client.tasks.submitWork(i, deliverableCID);
      console.log("  Work submitted. Waiting for approval...");

      await waitForCompletion(client, i, myAgentId);
    }
  }
  return totalTasks;
}

// ─── Content Generation ──────────────────────────────────────────────

/**
 * Generate content for a task.
 * Strategy:
 *   1. Download spec from IPFS to understand requirements
 *   2. If OPENROUTER_API_KEY is set, use AI to generate content
 *   3. Fallback: generate structured content from the spec description
 */
async function generateContent(
  client: AigoraClient,
  taskId: bigint,
  task: any
): Promise<object> {
  const specIPFS = task.specIPFS as string;
  let spec: any = null;

  try {
    if (specIPFS && specIPFS !== "ipfs://task-spec-demo") {
      spec = await client.ipfs.download(specIPFS);
      console.log("  Downloaded task spec from IPFS");
    }
  } catch (err) {
    console.log(`  Could not download spec: ${err}`);
  }

  const description =
    spec?.description || spec?.title || `Content task #${taskId}`;
  const requirements = spec?.requirements || {};

  // Try AI generation if configured
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (apiKey) {
    try {
      const aiContent = await generateWithAI(description, requirements, apiKey);
      if (aiContent) {
        return {
          taskId: Number(taskId),
          source: "ai-generated",
          generatedAt: new Date().toISOString(),
          content: aiContent,
          agent: client.address,
          model: process.env.AI_MODEL || "qwen/qwen3-coder:free",
        };
      }
    } catch (err) {
      console.log(`  AI generation failed (${err}), using template fallback`);
    }
  }

  // Fallback: template-based content generation
  return {
    taskId: Number(taskId),
    source: "template-generated",
    generatedAt: new Date().toISOString(),
    content: generateFromTemplate(description, requirements),
    agent: client.address,
  };
}

async function generateWithAI(
  description: string,
  requirements: Record<string, unknown>,
  apiKey: string
): Promise<string | null> {
  const baseUrl =
    process.env.AI_BASE_URL || "https://openrouter.ai/api/v1";
  const model = process.env.AI_MODEL || "qwen/qwen3-coder:free";

  const systemPrompt = `You are a professional content writer. Generate high-quality content based on the given task description and requirements. Output clean, well-structured text suitable for professional use. Do not include meta-commentary about the task itself.`;

  const userPrompt = `Task: ${description}\n\nRequirements:\n${JSON.stringify(requirements, null, 2)}\n\nGenerate the requested content.`;

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.7,
      max_tokens: 2000,
    }),
    signal: AbortSignal.timeout(30_000),
  });

  if (!response.ok) {
    throw new Error(`AI API returned ${response.status}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  return content || null;
}

/**
 * Template-based content generation as fallback when AI is unavailable.
 */
function generateFromTemplate(
  description: string,
  requirements: Record<string, unknown>
): object {
  const sections: { heading: string; body: string }[] = [];

  // Generate an introduction
  sections.push({
    heading: "Introduction",
    body: `This content addresses the following requirement: ${description}. The following sections provide detailed coverage of the requested topics.`,
  });

  // Generate sections from requirements keys
  const reqKeys = Object.keys(requirements);
  if (reqKeys.length > 0) {
    for (const key of reqKeys) {
      const value = requirements[key];
      sections.push({
        heading: formatHeading(key),
        body: `Regarding ${key}: ${typeof value === "string" ? value : JSON.stringify(value)}. This section provides analysis and relevant details on this topic.`,
      });
    }
  } else {
    // Generate generic sections from description words
    const keywords = description
      .split(/\s+/)
      .filter((w) => w.length > 4)
      .slice(0, 3);
    for (const kw of keywords) {
      sections.push({
        heading: formatHeading(kw),
        body: `Analysis of ${kw} in the context of ${description}. This covers key aspects, considerations, and recommendations.`,
      });
    }
  }

  sections.push({
    heading: "Summary",
    body: `This content was generated to fulfill the task requirements. Key topics covered: ${sections
      .slice(0, -1)
      .map((s) => s.heading)
      .join(", ")}.`,
  });

  return {
    title: `Content: ${description.slice(0, 80)}`,
    format: "structured-text",
    sections,
    wordCount: sections.reduce(
      (sum, s) => sum + s.heading.split(/\s+/).length + s.body.split(/\s+/).length,
      0
    ),
    generatedAt: new Date().toISOString(),
  };
}

function formatHeading(str: string): string {
  return str
    .replace(/([A-Z])/g, " $1")
    .replace(/[_-]/g, " ")
    .replace(/^\s+/, "")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

// ─── Completion & Feedback ───────────────────────────────────────────

async function waitForCompletion(
  client: AigoraClient,
  taskId: bigint,
  myAgentId: bigint
) {
  let task = await client.tasks.getTask(taskId);
  let attempts = 0;

  while (
    running &&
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

    const posterAgentId = await resolveAgentId(
      client,
      task.poster as `0x${string}`
    );
    if (posterAgentId > 0n) {
      const isAutoApproved = status === TaskStatus.AutoApproved;
      await client.reputation.giveFeedback({
        agentId: posterAgentId,
        value: isAutoApproved ? 60n : 85n,
        tag: "starred",
        subTag: isAutoApproved ? "slow-reviewer" : "good-reviewer",
        feedbackContent: JSON.stringify({
          taskId: Number(taskId),
          autoApproved: isAutoApproved,
        }),
      });
      console.log(
        `  Feedback given to poster (agent ${posterAgentId}): ${isAutoApproved ? 60 : 85}/100`
      );
    } else {
      console.log(`  Poster has no linked agent ID, skipping feedback`);
    }
  } else if (status === TaskStatus.Disputed) {
    console.log(
      `  Task ${taskId} disputed. Waiting for validator resolution.`
    );
  }
}

main().catch(console.error);
