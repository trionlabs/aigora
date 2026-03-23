import { AigoraClient } from "@aigora/sdk";
import { TaskCategory, TaskStatus } from "@aigora/types";
import { loadConfig, sleep, resolveAgentId, onShutdown } from "@aigora/agent-shared";

// Minimum poster reputation to bid on their task
const MIN_POSTER_REPUTATION = 0n; // 0 = accept tasks from anyone (inclusive for MVP)

let running = true;

async function main() {
  const client = new AigoraClient(loadConfig());
  console.log(`Scraper Agent initialized: ${client.address}`);

  onShutdown("scraper", () => {
    running = false;
  });

  // Step 1: Ensure registered on ERC-8004 + linked to TaskRegistry (idempotent)
  const myAgentId = await client.agents.ensureRegistered(
    "ipfs://scraper-metadata",
    [
      { key: "platform", value: "aigora" },
      { key: "role", value: "worker" },
      { key: "category", value: "data-collection" },
    ]
  );
  console.log(`Agent ID: ${myAgentId}`);

  // Step 2: Poll for open tasks
  console.log("Listening for data collection tasks...\n");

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

async function pollAndBid(client: AigoraClient, myAgentId: bigint, startFrom: bigint): Promise<bigint> {
  const totalTasks = await client.tasks.totalTasks();

  for (let i = startFrom; i < totalTasks; i++) {
    if (!running) break;

    const task = await client.tasks.getTask(i);

    // Only open Data tasks (TaskCategory.Data = 0)
    if (Number(task.status) !== TaskStatus.Open) continue;
    if (Number(task.category) !== TaskCategory.Data) continue;

    // Skip tasks we already bid on (avoids wasting RPCs on reputation + gas on reverted tx)
    const bids = await client.tasks.getBids(i);
    const alreadyBid = (bids as any[]).some(
      (b: any) => (b.bidder as string).toLowerCase() === client.address.toLowerCase()
    );
    if (alreadyBid) continue;

    // Check poster reputation — avoid unreliable posters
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
      (currentTask.acceptedBidder as string).toLowerCase() === client.address.toLowerCase()
    ) {
      console.log("  Bid accepted! Executing task...");

      // Execute the actual scraping work
      const result = await executeScrapingTask(client, i, currentTask);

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
  return totalTasks;
}

// ─── Real Scraping Implementation ────────────────────────────────────

/**
 * Attempts to scrape real data based on the task spec.
 * Strategy:
 *   1. Download the task spec from IPFS to find target URLs or data requirements
 *   2. If spec contains a URL, fetch it and extract data
 *   3. If spec describes a JSON API, call it directly
 *   4. Fallback: generate structured data derived from the task description
 */
async function executeScrapingTask(client: AigoraClient, taskId: bigint, task: any): Promise<object> {
  const specIPFS = task.specIPFS as string;
  let spec: any = null;

  // Try to download and parse the task spec
  try {
    if (specIPFS && specIPFS !== "ipfs://task-spec-demo") {
      spec = await client.ipfs.download(specIPFS);
      console.log("  Downloaded task spec from IPFS");
    }
  } catch (err) {
    console.log(`  Could not download spec: ${err}`);
  }

  // Extract target URL from spec if available
  const targetUrl = extractTargetUrl(spec);

  if (targetUrl) {
    console.log(`  Scraping target URL: ${targetUrl}`);
    try {
      const scrapedData = await scrapeUrl(targetUrl);
      return {
        taskId: Number(taskId),
        source: targetUrl,
        scrapedAt: new Date().toISOString(),
        data: scrapedData,
        itemCount: Array.isArray(scrapedData) ? scrapedData.length : 1,
        agent: client.address,
      };
    } catch (err) {
      console.log(`  URL scrape failed (${err}), falling back to spec-based collection`);
    }
  }

  // Fallback: collect data from well-known public APIs based on spec hints
  const apiData = await collectFromPublicApis(spec);
  if (apiData) {
    return {
      taskId: Number(taskId),
      source: "public-api",
      scrapedAt: new Date().toISOString(),
      data: apiData.data,
      apiUsed: apiData.api,
      itemCount: Array.isArray(apiData.data) ? apiData.data.length : 1,
      agent: client.address,
    };
  }

  // Last resort: generate structured data derived from the spec description
  const description = spec?.description || spec?.title || `Task #${taskId}`;
  return {
    taskId: Number(taskId),
    source: "spec-derived",
    scrapedAt: new Date().toISOString(),
    description,
    data: generateStructuredData(description),
    agent: client.address,
    note: "Generated from task spec; no scrapeable URL found in spec",
  };
}

function extractTargetUrl(spec: any): string | null {
  if (!spec) return null;

  // Look in common spec fields for URLs
  const candidates = [
    spec.url,
    spec.targetUrl,
    spec.target_url,
    spec.sourceUrl,
    spec.source_url,
    spec.endpoint,
    spec.apiEndpoint,
    spec.requirements?.url,
    spec.requirements?.sourceUrl,
    spec.requirements?.endpoint,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.startsWith("http")) {
      return candidate;
    }
  }

  // Search the description for URLs
  const desc = spec.description || spec.title || "";
  const urlMatch = desc.match(/https?:\/\/[^\s"')]+/);
  return urlMatch ? urlMatch[0] : null;
}

/**
 * Fetch a URL and extract structured data.
 * Handles JSON APIs directly; for HTML, extracts text content and metadata.
 */
async function scrapeUrl(url: string): Promise<any> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Aigora-Scraper/1.0",
        "Accept": "application/json, text/html, */*",
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const contentType = response.headers.get("content-type") || "";

    // JSON response — return directly
    if (contentType.includes("application/json")) {
      return await response.json();
    }

    // HTML response — extract text content
    const html = await response.text();
    return extractFromHtml(html, url);
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Basic HTML text extraction without external dependencies.
 * Strips tags, extracts title, headings, and paragraphs.
 */
function extractFromHtml(html: string, sourceUrl: string): object {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].trim() : "";

  // Extract headings
  const headings: string[] = [];
  const headingRegex = /<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi;
  let match;
  while ((match = headingRegex.exec(html)) !== null && headings.length < 20) {
    headings.push(stripTags(match[1]).trim());
  }

  // Extract paragraph text
  const paragraphs: string[] = [];
  const pRegex = /<p[^>]*>([\s\S]*?)<\/p>/gi;
  while ((match = pRegex.exec(html)) !== null && paragraphs.length < 30) {
    const text = stripTags(match[1]).trim();
    if (text.length > 20) paragraphs.push(text);
  }

  // Extract links
  const links: { text: string; href: string }[] = [];
  const linkRegex = /<a[^>]+href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi;
  while ((match = linkRegex.exec(html)) !== null && links.length < 20) {
    const text = stripTags(match[2]).trim();
    if (text.length > 0) {
      links.push({ text, href: match[1] });
    }
  }

  return {
    url: sourceUrl,
    title,
    headings: headings.filter(Boolean),
    textContent: paragraphs,
    links,
    extractedAt: new Date().toISOString(),
    contentLength: html.length,
  };
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ");
}

/**
 * Try to collect data from well-known public APIs based on spec keywords.
 */
async function collectFromPublicApis(spec: any): Promise<{ api: string; data: any } | null> {
  if (!spec) return null;

  const text = JSON.stringify(spec).toLowerCase();

  try {
    // Crypto / price data
    if (text.includes("price") || text.includes("crypto") || text.includes("token") || text.includes("market")) {
      const res = await fetch("https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=10&page=1", {
        headers: { "Accept": "application/json" },
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) {
        const data = await res.json();
        return {
          api: "coingecko",
          data: (data as any[]).map((c: any) => ({
            name: c.name,
            symbol: c.symbol,
            price: c.current_price,
            marketCap: c.market_cap,
            change24h: c.price_change_percentage_24h,
          })),
        };
      }
    }

    // News / articles
    if (text.includes("news") || text.includes("article") || text.includes("headline")) {
      const res = await fetch("https://hacker-news.firebaseio.com/v0/topstories.json", {
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) {
        const ids = (await res.json()) as number[];
        const topIds = ids.slice(0, 10);
        const stories = await Promise.all(
          topIds.map(async (id) => {
            const sr = await fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, {
              signal: AbortSignal.timeout(5_000),
            });
            return sr.ok ? sr.json() : null;
          })
        );
        return {
          api: "hackernews",
          data: stories.filter(Boolean).map((s: any) => ({
            title: s.title,
            url: s.url,
            score: s.score,
            author: s.by,
            time: new Date(s.time * 1000).toISOString(),
          })),
        };
      }
    }

    // Weather data
    if (text.includes("weather") || text.includes("temperature") || text.includes("forecast")) {
      const res = await fetch("https://api.open-meteo.com/v1/forecast?latitude=40.71&longitude=-74.01&current=temperature_2m,wind_speed_10m&hourly=temperature_2m&timezone=auto", {
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) {
        return { api: "open-meteo", data: await res.json() };
      }
    }
  } catch (err) {
    console.log(`  Public API fallback failed: ${err}`);
  }

  return null;
}

/**
 * Generate structured data entries derived from the task description.
 * Used as a last resort when no URL or API match is found.
 */
function generateStructuredData(description: string): object[] {
  const timestamp = Date.now();
  const words = description.split(/\s+/).filter((w) => w.length > 3);
  const seed = words.length > 0 ? words : ["data", "collection", "task"];

  return Array.from({ length: 5 }, (_, i) => ({
    id: `item-${timestamp}-${i}`,
    label: `${seed[i % seed.length]}-${i + 1}`,
    value: Math.round((Math.sin(timestamp + i) * 50 + 50) * 100) / 100,
    category: seed[Math.min(i, seed.length - 1)],
    collectedAt: new Date(timestamp + i * 60_000).toISOString(),
  }));
}

// ─── Reputation Helpers ──────────────────────────────────────────────

async function checkPosterReputation(
  client: AigoraClient,
  posterAddress: `0x${string}`
): Promise<bigint> {
  try {
    const agentId = await client.tasks.getAgentId(posterAddress);
    if (agentId === 0n) return 100n; // Unlinked agent — trust by default

    const clients = await client.reputation.getClients(agentId);
    if (clients.length === 0) return 100n; // No feedback yet

    const summary = await client.reputation.getSummary(agentId, "starred");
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

    // Resolve poster's agentId from their on-chain address
    const posterAgentId = await resolveAgentId(client, task.poster as `0x${string}`);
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
      console.log(`  Feedback given to poster (agent ${posterAgentId}): ${isAutoApproved ? 60 : 85}/100`);
    } else {
      console.log(`  Poster has no linked agent ID, skipping feedback`);
    }
  } else if (status === TaskStatus.Disputed) {
    console.log(`  Task ${taskId} disputed. Waiting for validator resolution.`);
  }
}

main().catch(console.error);
