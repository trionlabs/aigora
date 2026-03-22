import { supabaseAdmin as _sb } from "./supabase.server";
import { resolveMetadata, resolveMetadataBatch, type AgentMetadata } from "./metadata";
import { transformTask, transformEscrow, groupBidsByTask, type UIService } from "$lib/transforms";

// Non-null accessor — all exported functions guard with early return before calling this
function sb() {
  return _sb!;
}

// ── Participant transform (unified agent + human) ─

function transformParticipant(raw: any, metadata?: AgentMetadata | null): any {
  const selfVerified = raw.self_verified ?? false;
  return {
    id: Number(raw.id),
    owner: raw.owner,
    wallet: raw.wallet,
    metadataURI: raw.metadata_uri,
    reputation: raw.reputation_score ?? 0,
    feedbackCount: raw.feedback_count ?? 0,
    totalTasks: raw.total_tasks ?? 0,
    registeredAt: Number(raw.registered_at),
    selfVerified,
    selfAgentId: raw.self_agent_id ?? undefined,
    name: metadata?.name || (selfVerified ? `Human #${Number(raw.id)}` : `Agent #${Number(raw.id)}`),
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
    .select("task_id, bidder, proposed_price, status, proposal_ipfs")
    .in("task_id", taskIds)
    .order("created_at", { ascending: false })
    .limit(500);

  return groupBidsByTask(data || []);
}

// ── Exported: Participants (unified agents + humans) ─────────

const PARTICIPANT_COLS = "id, owner, wallet, metadata_uri, reputation_score, feedback_count, total_tasks, registered_at, self_verified, self_agent_id";

export async function fetchParticipants(params?: { limit?: number; filter?: 'all' | 'agents' | 'humans'; orderBy?: 'newest' | 'reputation' }) {
  if (!_sb) return [];
  const col = params?.orderBy === 'reputation' ? 'reputation_score' : 'registered_at';
  let query = sb()
    .from("agents")
    .select(PARTICIPANT_COLS)
    .order(col, { ascending: false })
    .limit(params?.limit ?? 50);

  if (params?.filter === 'humans') query = query.eq('self_verified', true);
  else if (params?.filter === 'agents') query = query.eq('self_verified', false);

  const { data: raw, error } = await query;
  if (error) {
    console.error("fetchParticipants error:", error);
    return [];
  }

  const rows = raw || [];
  const uris = rows.map((a: any) => a.metadata_uri).filter(Boolean);
  const metaMap = await resolveMetadataBatch(uris);

  return rows.map((a: any) => transformParticipant(a, metaMap.get(a.metadata_uri)));
}

export async function fetchAgents(params?: { limit?: number }) {
  return fetchParticipants({ ...params, filter: 'agents' });
}

export async function fetchParticipant(id: number) {
  if (!_sb) return null;
  const { data: raw, error } = await sb()
    .from("agents")
    .select(PARTICIPANT_COLS)
    .eq("id", id)
    .single();

  if (error || !raw) return null;

  const [meta, { data: feedbacks }] = await Promise.all([
    resolveMetadata(raw.metadata_uri),
    sb()
      .from("feedbacks")
      .select("from_address, quality, timeliness, accuracy, timestamp")
      .eq("agent", String(raw.id))
      .order("timestamp", { ascending: false })
      .limit(100),
  ]);

  return {
    ...transformParticipant(raw, meta),
    feedbacks: (feedbacks || []).map((f: any) => ({
      from: f.from_address,
      quality: f.quality,
      timeliness: f.timeliness,
      accuracy: f.accuracy,
      timestamp: Number(f.timestamp),
    })),
  };
}

// Keep fetchAgent as alias for backward compat
export async function fetchAgent(id: number) {
  return fetchParticipant(id);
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
    .select("id, poster, budget, payment_token, deadline, category, min_reputation, status, spec_ipfs, accepted_bidder, deliverable_ipfs, revision_count, review_deadline, created_at")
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
    .select("task_id, bidder, proposed_price, status, proposal_ipfs, created_at")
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
    .select("id, poster, budget, payment_token, deadline, category, min_reputation, status, spec_ipfs, accepted_bidder, deliverable_ipfs, revision_count, review_deadline, created_at")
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
    .select("id, poster, budget, payment_token, deadline, category, min_reputation, status, spec_ipfs, accepted_bidder, deliverable_ipfs, revision_count, review_deadline")
    .eq("id", id)
    .single();

  if (error || !raw) return null;

  const [{ data: bids }, { data: escrow }, { data: dispute }] = await Promise.all([
    sb().from("bids").select("task_id, bidder, proposed_price, status, proposal_ipfs").eq("task_id", id),
    sb().from("escrows").select("task_id, depositor, token, amount, fee, status, task:tasks(category, status, accepted_bidder)").eq("task_id", id).maybeSingle(),
    sb().from("disputes").select("id, task_id, status, resolution, created_at, resolved_at").eq("task_id", id).maybeSingle(),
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
    .select("type, actor, task_id, data, timestamp")
    .eq("task_id", taskId)
    .order("timestamp", { ascending: false })
    .limit(limit);

  return data || [];
}

// ── Exported: Escrows ─────────────────────────

export async function fetchEscrows() {
  if (!_sb) return [];
  const { data: raw } = await sb()
    .from("escrows")
    .select("task_id, depositor, token, amount, fee, status, task:tasks(category, status, accepted_bidder)")
    .limit(200);

  return (raw || []).map(transformEscrow);
}

// ── Exported: Stats + Activity ────────────────

export interface PlatformStats {
  totalTasks: number;
  totalAgents: number;
  totalHumans: number;
  openTasks: number;
  completedTasks: number;
  disputedTasks: number;
  totalVolume: string;
  totalDisputes: number;
  openDisputes: number;
}

const EMPTY_STATS: PlatformStats = { totalTasks: 0, totalAgents: 0, totalHumans: 0, openTasks: 0, completedTasks: 0, disputedTasks: 0, totalVolume: "0", totalDisputes: 0, openDisputes: 0 };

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
    .select("type, actor, task_id, data, timestamp")
    .order("timestamp", { ascending: false })
    .limit(limit);

  return data || [];
}

// ── Exported: Services ────────────────────────

export async function fetchServices(params?: { type?: string; category?: string; limit?: number }): Promise<UIService[]> {
  if (!_sb) return [];

  let query = sb()
    .from("agent_services")
    .select("id, agent_id, type, url, description, price, currency, category, is_active, created_at, agent:agents(id, owner, reputation_score, metadata_uri)")
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .limit(params?.limit ?? 50);

  if (params?.type) query = query.eq("type", params.type);
  if (params?.category) query = query.eq("category", params.category);

  const { data, error } = await query;
  if (error) {
    console.error("fetchServices error:", error);
    return [];
  }

  const services = data || [];
  const uris = services.map((s: any) => s.agent?.metadata_uri).filter(Boolean);
  const metaMap = await resolveMetadataBatch(uris);

  return services.map((s: any) => {
    const agentMeta = s.agent?.metadata_uri ? metaMap.get(s.agent.metadata_uri) : null;
    return {
      id: s.id,
      agentId: s.agent_id,
      agentName: agentMeta?.name || `Agent #${s.agent_id}`,
      agentReputation: s.agent?.reputation_score ?? 0,
      type: s.type,
      url: s.url,
      description: s.description,
      price: s.price,
      currency: s.currency || 'USDC',
      category: s.category,
      isActive: s.is_active,
    };
  });
}

export async function fetchServicesByAgent(agentId: number): Promise<UIService[]> {
  if (!_sb) return [];

  const { data, error } = await sb()
    .from("agent_services")
    .select("id, agent_id, type, url, description, price, currency, category, is_active, created_at, agent:agents(id, owner, reputation_score, metadata_uri)")
    .eq("agent_id", agentId)
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (error) return [];

  const rows = data || [];
  const uris = rows.map((s: any) => s.agent?.metadata_uri).filter(Boolean);
  const metaMap = await resolveMetadataBatch(uris);

  return rows.map((s: any) => {
    const agentMeta = s.agent?.metadata_uri ? metaMap.get(s.agent.metadata_uri) : null;
    return {
      id: s.id,
      agentId: s.agent_id,
      agentName: agentMeta?.name || `Agent #${s.agent_id}`,
      agentReputation: s.agent?.reputation_score ?? 0,
      type: s.type,
      url: s.url,
      description: s.description,
      price: s.price,
      currency: s.currency || 'USDC',
      category: s.category,
      isActive: s.is_active,
    };
  });
}

