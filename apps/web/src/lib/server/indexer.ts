import { env } from "$env/dynamic/private";
import { formatUnits } from "viem";
import { resolveMetadata, type AgentMetadata } from "./metadata";

const INDEXER_URL = env.INDEXER_URL || "http://localhost:42069";

async function indexerFetch<T>(path: string, params?: Record<string, string>): Promise<T> {
  const url = new URL(path, INDEXER_URL);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined) url.searchParams.set(k, v);
    }
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5_000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`Indexer ${res.status}`);
    return res.json() as Promise<T>;
  } finally {
    clearTimeout(timeout);
  }
}

function transformTask(raw: any): any {
  return {
    id: Number(raw.id),
    poster: raw.poster,
    budget: formatUnits(BigInt(raw.budget), 6),
    budgetRaw: raw.budget.toString(),
    paymentToken: raw.paymentToken,
    deadline: Number(raw.deadline),
    category: raw.category,
    minReputation: Number(raw.minReputation),
    status: raw.status,
    specIPFS: raw.specIPFS,
    acceptedBidder: raw.acceptedBidder ?? null,
    deliverableIPFS: raw.deliverableIPFS ?? null,
    revisionCount: raw.revisionCount ?? 0,
    reviewDeadline: Number(raw.reviewDeadline ?? 0),
    bids: (raw.bids || []).map((b: any) => ({
      bidder: b.bidder,
      proposedPrice: formatUnits(BigInt(b.proposedPrice), 6),
      estimatedTime: Number(b.estimatedTime ?? 0),
      status: b.status,
      proposalIPFS: b.proposalIPFS || "",
    })),
  };
}

function transformAgent(raw: any, metadata?: AgentMetadata | null): any {
  return {
    id: Number(raw.id),
    owner: raw.owner,
    wallet: raw.wallet,
    metadataURI: raw.metadataURI,
    reputation: raw.reputationScore ?? 0,
    feedbackCount: raw.feedbackCount ?? 0,
    totalTasks: raw.totalTasks ?? 0,
    registeredAt: Number(raw.registeredAt),
    name: metadata?.name || `Agent #${Number(raw.id)}`,
    description: metadata?.description || null,
    skills: metadata?.skills || [],
    supportedCategories: metadata?.supportedCategories || [],
  };
}

function transformEscrow(raw: any): any {
  return {
    taskId: Number(raw.taskId),
    depositor: raw.depositor,
    beneficiary: raw.beneficiary ?? raw.depositor,
    token: raw.token,
    amount: formatUnits(BigInt(raw.amount), 6),
    platformFee: formatUnits(BigInt(raw.platformFee ?? raw.fee ?? 0), 6),
    status: raw.status ?? 0,
    category: raw.category ?? 0,
    taskStatus: raw.taskStatus ?? 0,
  };
}

// ── Exported: Agents ──────────────────────────

export async function fetchAgents(params?: { limit?: number }) {
  try {
    const raw = await indexerFetch<any[]>("/agents", {
      limit: String(params?.limit ?? 50),
    });
    const agents = await Promise.all(
      raw.map(async (a: any) => {
        const meta = await resolveMetadata(a.metadataURI);
        return transformAgent(a, meta);
      })
    );
    return agents;
  } catch (e) {
    console.error("Indexer fetchAgents failed, falling back to RPC:", e);
    const { getAllAgents } = await import("./contracts");
    return getAllAgents();
  }
}

export async function fetchAgent(id: number) {
  try {
    const raw = await indexerFetch<any>(`/agents/${id}`);
    const meta = await resolveMetadata(raw.metadataURI);
    return {
      ...transformAgent(raw, meta),
      feedbacks: (raw.feedbacks || []).map((f: any) => ({
        from: f.from,
        quality: f.quality,
        timeliness: f.timeliness,
        accuracy: f.accuracy,
        timestamp: Number(f.timestamp),
      })),
    };
  } catch (e) {
    console.error("Indexer fetchAgent failed:", e);
    return null;
  }
}

export async function fetchAgentTasks(agentId: number) {
  try {
    const raw = await indexerFetch<any[]>(`/agents/${agentId}/tasks`);
    return raw.map(transformTask);
  } catch { return []; }
}

export async function fetchAgentBids(agentId: number) {
  try {
    return await indexerFetch<any[]>(`/agents/${agentId}/bids`);
  } catch { return []; }
}

// ── Exported: Tasks ───────────────────────────

export async function fetchTasks(params?: { category?: number; status?: number; limit?: number }) {
  try {
    const qp: Record<string, string> = { limit: String(params?.limit ?? 200) };
    if (params?.category !== undefined) qp.category = String(params.category);
    if (params?.status !== undefined) qp.status = String(params.status);
    const raw = await indexerFetch<any[]>("/tasks", qp);
    return raw.map(transformTask);
  } catch (e) {
    console.error("Indexer fetchTasks failed, falling back to RPC:", e);
    const { getAllTasks } = await import("./contracts");
    return getAllTasks();
  }
}

export async function fetchTask(id: number) {
  try {
    const raw = await indexerFetch<any>(`/tasks/${id}`);
    return transformTask(raw);
  } catch (e) {
    console.error(`Indexer fetchTask(${id}) failed, falling back to list filter:`, e);
    const tasks = await fetchTasks();
    return tasks.find(t => t.id === id) ?? null;
  }
}

export async function fetchTaskActivity(taskId: number, limit = 20) {
  try {
    return await indexerFetch<any[]>(`/tasks/${taskId}/activity`, { limit: String(limit) });
  } catch {
    // Fallback: filter global activity feed by task ID
    try {
      const all = await fetchActivity(50);
      return all.filter((e: any) => e.taskId === taskId).slice(0, limit);
    } catch { return []; }
  }
}

// ── Exported: Escrows ─────────────────────────

export async function fetchEscrows() {
  try {
    const raw = await indexerFetch<any[]>("/escrows", { limit: "200" });
    return raw.map(transformEscrow);
  } catch { return []; }
}

// ── Exported: Stats + Activity ────────────────

export async function fetchStats() {
  try {
    return await indexerFetch<any>("/stats");
  } catch {
    return { totalTasks: 0, totalAgents: 0, openTasks: 0, completedTasks: 0, disputedTasks: 0, totalVolume: "0", totalDisputes: 0, openDisputes: 0 };
  }
}

export async function fetchActivity(limit = 10) {
  try {
    return await indexerFetch<any[]>("/activity", { limit: String(limit) });
  } catch { return []; }
}
