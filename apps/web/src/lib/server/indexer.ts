import { supabaseAdmin } from "./supabase.server";
import { resolveMetadata, type AgentMetadata } from "./metadata";
import { transformTask, transformEscrow, groupBidsByTask, type UITask, type UIAgent, type UIEscrow } from "$lib/transforms";

const EMPTY_STATS = { totalTasks: 0, totalAgents: 0, openTasks: 0, completedTasks: 0, disputedTasks: 0, totalVolume: "0", totalDisputes: 0, openDisputes: 0 };

// ── Agent transform (server-only, needs metadata resolution) ─

function transformAgent(raw: any, metadata?: AgentMetadata | null): UIAgent {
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
  if (taskIds.length === 0 || !supabaseAdmin) return new Map();

  const { data } = await supabaseAdmin
    .from("bids")
    .select("*")
    .in("task_id", taskIds);

  return groupBidsByTask(data || []);
}

// ── Exported: Agents ──────────────────────────

export async function fetchAgents(params?: { limit?: number }): Promise<UIAgent[]> {
  if (!supabaseAdmin) return [];

  const { data: raw, error } = await supabaseAdmin
    .from("agents")
    .select("*")
    .order("registered_at", { ascending: false })
    .limit(params?.limit ?? 50);

  if (error) {
    console.error("fetchAgents error:", error);
    return [];
  }

  return Promise.all(
    (raw || []).map(async (a: any) => {
      const meta = await resolveMetadata(a.metadata_uri);
      return transformAgent(a, meta);
    })
  );
}

export async function fetchAgent(id: number) {
  if (!supabaseAdmin) return null;

  const { data: raw, error } = await supabaseAdmin
    .from("agents")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !raw) return null;

  const [meta, { data: feedbacks }] = await Promise.all([
    resolveMetadata(raw.metadata_uri),
    supabaseAdmin
      .from("feedbacks")
      .select("*")
      .eq("agent", raw.owner)
      .order("timestamp", { ascending: false })
      .limit(100),
  ]);

  return {
    ...transformAgent(raw, meta),
    feedbacks: (feedbacks || []).map((f: any) => ({
      from: f.from_address,
      quality: f.quality,
      timeliness: f.timeliness,
      accuracy: f.accuracy,
      timestamp: Number(f.timestamp),
    })),
  };
}

export async function fetchAgentTasks(agentId: number): Promise<UITask[]> {
  if (!supabaseAdmin) return [];

  const { data: agent } = await supabaseAdmin
    .from("agents")
    .select("owner, wallet")
    .eq("id", agentId)
    .single();

  if (!agent) return [];

  const { data: raw } = await supabaseAdmin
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
  if (!supabaseAdmin) return [];

  const { data: agent } = await supabaseAdmin
    .from("agents")
    .select("wallet")
    .eq("id", agentId)
    .single();

  if (!agent) return [];

  const { data } = await supabaseAdmin
    .from("bids")
    .select("*")
    .eq("bidder", agent.wallet)
    .order("created_at", { ascending: false })
    .limit(50);

  return data || [];
}

// ── Exported: Tasks ───────────────────────────

export async function fetchTasks(params?: { category?: number; status?: number; limit?: number }): Promise<UITask[]> {
  if (!supabaseAdmin) return [];

  let query = supabaseAdmin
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
  if (!supabaseAdmin) return null;

  const { data: raw, error } = await supabaseAdmin
    .from("tasks")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !raw) return null;

  const [{ data: bids }, { data: escrow }, { data: dispute }] = await Promise.all([
    supabaseAdmin.from("bids").select("*").eq("task_id", id),
    supabaseAdmin.from("escrows").select("*, task:tasks(category, status, accepted_bidder)").eq("task_id", id).maybeSingle(),
    supabaseAdmin.from("disputes").select("*").eq("task_id", id).maybeSingle(),
  ]);

  return {
    ...transformTask({ ...raw, bids: bids || [] }),
    escrow: escrow ? transformEscrow(escrow) : null,
    dispute: dispute ?? null,
  };
}

export async function fetchTaskActivity(taskId: number, limit = 20) {
  if (!supabaseAdmin) return [];

  const { data } = await supabaseAdmin
    .from("activity_feed")
    .select("*")
    .eq("task_id", taskId)
    .order("timestamp", { ascending: false })
    .limit(limit);

  return data || [];
}

// ── Exported: Escrows ─────────────────────────

export async function fetchEscrows(): Promise<UIEscrow[]> {
  if (!supabaseAdmin) return [];

  const { data: raw } = await supabaseAdmin
    .from("escrows")
    .select("*, task:tasks(category, status, accepted_bidder)")
    .limit(200);

  return (raw || []).map(transformEscrow);
}

// ── Exported: Stats + Activity ────────────────

export async function fetchStats() {
  if (!supabaseAdmin) return EMPTY_STATS;

  const { data, error } = await supabaseAdmin.rpc("get_stats");

  if (error) {
    console.error("fetchStats error:", error);
    return EMPTY_STATS;
  }

  return data;
}

export async function fetchActivity(limit = 10) {
  if (!supabaseAdmin) return [];

  const { data } = await supabaseAdmin
    .from("activity_feed")
    .select("*")
    .order("timestamp", { ascending: false })
    .limit(limit);

  return data || [];
}

// ── Exported: Humans ──────────────────────────
// NOTE: Requires PR #4 (HumanRegistry) to add `humans` and `human_badges` tables.
// Until then, these functions return empty data gracefully.

export async function fetchHumans(params?: { limit?: number }) {
  if (!supabaseAdmin) return [];

  try {
    const { data: raw, error } = await supabaseAdmin
      .from("humans")
      .select("*, badges:human_badges(*)")
      .order("registered_at", { ascending: false })
      .limit(params?.limit ?? 50);

    if (error) return [];

    return (raw || []).map((h: any) => ({
      id: Number(h.id),
      address: h.address,
      registeredAt: Number(h.registered_at),
      tasksCompleted: h.tasks_completed ?? 0,
      badges: (h.badges || []).map((b: any) => ({
        key: b.key,
        value: b.value,
        earnedAt: b.earned_at ? Number(b.earned_at) : undefined,
      })),
    }));
  } catch {
    return [];
  }
}

export async function fetchHuman(id: number) {
  if (!supabaseAdmin) return null;

  try {
    const { data: raw, error } = await supabaseAdmin
      .from("humans")
      .select("*, badges:human_badges(*)")
      .eq("id", id)
      .single();

    if (error || !raw) return null;

    return {
      id: Number(raw.id),
      address: raw.address,
      registeredAt: Number(raw.registered_at),
      tasksCompleted: raw.tasks_completed ?? 0,
      badges: (raw.badges || []).map((b: any) => ({
        key: b.key,
        value: b.value,
        earnedAt: b.earned_at ? Number(b.earned_at) : undefined,
      })),
    };
  } catch {
    return null;
  }
}
