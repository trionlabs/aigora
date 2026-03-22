import { supabaseAdmin as _sb } from "./supabase.server";
import { resolveMetadata, resolveMetadataBatch, type AgentMetadata } from "./metadata";
import { transformTask, transformEscrow, groupBidsByTask } from "$lib/transforms";

// Non-null accessor — all exported functions guard with early return before calling this
function sb() {
  return _sb!;
}

// ── Agent transform (server-only, needs metadata resolution) ─

function transformAgent(raw: any, metadata?: AgentMetadata | null): any {
  return {
    id: Number(raw.id),
    owner: raw.owner,
    wallet: raw.wallet,
    metadataURI: raw.metadata_uri,
    reputation: raw.reputation_score ?? 0,
    feedbackCount: raw.feedback_count ?? 0,
    totalTasks: raw.total_tasks ?? 0,
    registeredAt: Number(raw.registered_at),
    name: metadata?.name || `Agent #${Number(raw.id)}`,
    description: metadata?.description || null,
    skills: metadata?.skills || [],
    supportedCategories: metadata?.supportedCategories || [],
  };
}

// ── Batch bid loader (prevents N+1) ─────────────────────────

async function fetchBidsForTasks(taskIds: number[]): Promise<Map<number, any[]>> {
  if (taskIds.length === 0 || !_sb) return new Map();

  const { data } = await sb()
    .from("bids")
    .select("*")
    .in("task_id", taskIds)
    .limit(5000);

  return groupBidsByTask(data || []);
}

// ── Exported: Agents ──────────────────────────

export async function fetchAgents(params?: { limit?: number }) {
  if (!_sb) return [];
  const { data: raw, error } = await sb()
    .from("agents")
    .select("*")
    .order("registered_at", { ascending: false })
    .limit(params?.limit ?? 50);

  if (error) {
    console.error("fetchAgents error:", error);
    return [];
  }

  const agents = raw || [];
  const uris = agents.map((a: any) => a.metadata_uri).filter(Boolean);
  const metaMap = await resolveMetadataBatch(uris);

  return agents.map((a: any) => transformAgent(a, metaMap.get(a.metadata_uri)));
}

export async function fetchAgent(id: number) {
  if (!_sb) return null;
  const { data: raw, error } = await sb()
    .from("agents")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !raw) return null;

  const [meta, { data: feedbacks }] = await Promise.all([
    resolveMetadata(raw.metadata_uri),
    sb()
      .from("feedbacks")
      .select("*")
      .eq("agent", String(raw.id))
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  return {
    ...transformAgent(raw, meta),
    feedbacks: (feedbacks || []).map((f: any) => ({
      from: f.from_address,
      quality: f.quality,
      timeliness: f.timeliness,
      accuracy: f.accuracy,
      timestamp: Number(f.created_at),
    })),
  };
}

export async function fetchAgentTasks(agentId: number) {
  if (!_sb) return [];
  const { data: agent } = await sb()
    .from("agents")
    .select("owner, wallet")
    .eq("id", agentId)
    .single();

  if (!agent) return [];

  const { data: raw } = await sb()
    .from("tasks")
    .select("*")
    .or(`poster.eq.${agent.owner},accepted_bidder.eq.${agent.wallet}`)
    .order("created_at", { ascending: false })
    .limit(50);

  const tasks = raw || [];
  const bidMap = await fetchBidsForTasks(tasks.map((t: any) => Number(t.id)));
  return tasks.map((t: any) => transformTask({ ...t, bids: bidMap.get(Number(t.id)) || [] }));
}

export async function fetchAgentBids(agentId: number) {
  if (!_sb) return [];
  const { data: agent } = await sb()
    .from("agents")
    .select("wallet")
    .eq("id", agentId)
    .single();

  if (!agent) return [];

  const { data } = await sb()
    .from("bids")
    .select("*")
    .eq("bidder", agent.wallet)
    .order("created_at", { ascending: false })
    .limit(50);

  return data || [];
}

// ── Exported: Tasks ───────────────────────────

export async function fetchTasks(params?: { category?: number; status?: number; limit?: number }) {
  if (!_sb) return [];
  let query = sb()
    .from("tasks")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(params?.limit ?? 200);

  if (params?.category !== undefined) query = query.eq("category", params.category);
  if (params?.status !== undefined) query = query.eq("status", params.status);

  const { data: raw, error } = await query;
  if (error) {
    console.error("fetchTasks error:", error);
    return [];
  }

  const tasks = raw || [];
  const bidMap = await fetchBidsForTasks(tasks.map((t: any) => Number(t.id)));
  return tasks.map((t: any) => transformTask({ ...t, bids: bidMap.get(Number(t.id)) || [] }));
}

export async function fetchTask(id: number) {
  if (!_sb) return null;
  const { data: raw, error } = await sb()
    .from("tasks")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !raw) return null;

  const [{ data: bids }, { data: escrow }, { data: dispute }] = await Promise.all([
    sb().from("bids").select("*").eq("task_id", id),
    sb().from("escrows").select("*, task:tasks(category, status, accepted_bidder)").eq("task_id", id).maybeSingle(),
    sb().from("disputes").select("*").eq("task_id", id).maybeSingle(),
  ]);

  return {
    ...transformTask({ ...raw, bids: bids || [] }),
    escrow: escrow ? transformEscrow(escrow) : null,
    dispute: dispute ?? null,
  };
}

export async function fetchTaskActivity(taskId: number, limit = 20) {
  if (!_sb) return [];
  const { data } = await sb()
    .from("activity_feed")
    .select("*")
    .eq("task_id", taskId)
    .order("created_at", { ascending: false })
    .limit(limit);

  return data || [];
}

// ── Exported: Escrows ─────────────────────────

export async function fetchEscrows() {
  if (!_sb) return [];
  const { data: raw } = await sb()
    .from("escrows")
    .select("*, task:tasks(category, status, accepted_bidder)")
    .limit(200);

  return (raw || []).map(transformEscrow);
}

// ── Exported: Stats + Activity ────────────────

export interface PlatformStats {
  totalTasks: number;
  totalAgents: number;
  openTasks: number;
  completedTasks: number;
  disputedTasks: number;
  totalVolume: string;
  totalDisputes: number;
  openDisputes: number;
}

const EMPTY_STATS: PlatformStats = { totalTasks: 0, totalAgents: 0, openTasks: 0, completedTasks: 0, disputedTasks: 0, totalVolume: "0", totalDisputes: 0, openDisputes: 0 };

export async function fetchStats(): Promise<PlatformStats> {
  if (!_sb) return EMPTY_STATS;

  const { data, error } = await sb().rpc("get_stats");

  if (error) {
    console.error("fetchStats error:", error);
    return EMPTY_STATS;
  }

  return data as unknown as PlatformStats;
}

export async function fetchActivity(limit = 10) {
  if (!_sb) return [];
  const { data } = await sb()
    .from("activity_feed")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  return data || [];
}

// ── Exported: Humans (still via RPC — not in Supabase yet) ──

export async function fetchHumans(params?: { limit?: number }) {
  try {
    const { getAllHumans } = await import("./contracts");
    const humans = await getAllHumans();
    return humans.slice(0, params?.limit ?? 50);
  } catch {
    return [];
  }
}

export async function fetchHuman(id: number) {
  try {
    const { getAllHumans } = await import("./contracts");
    const humans = await getAllHumans();
    return humans.find((h: any) => h.id === id) ?? null;
  } catch {
    return null;
  }
}
