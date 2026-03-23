import { supabaseAdmin as _sb } from "./supabase.server";
import { resolveMetadata, resolveMetadataBatch, resolveTaskSpec, resolveTaskSpecBatch, type AgentMetadata } from "./metadata";
import { transformTask, transformEscrow, transformConversation, transformX402Payment, transformNotification, type UIAgent, type UIFeedback, type UIService, type UIConversation, type UIX402Payment, type UINotification } from "$lib/transforms";

// Non-null accessor — all exported functions guard with early return before calling this
function sb() {
  return _sb!;
}

// Validate Ethereum address format to prevent PostgREST filter injection in .or() calls
const ETH_ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;
function assertAddress(addr: string): string {
  if (!ETH_ADDRESS_RE.test(addr)) throw new Error(`Invalid address: ${addr}`);
  return addr;
}

// ── Participant transform (unified agent + human) ─

function transformParticipant(raw: Record<string, any>, metadata?: AgentMetadata | null): UIAgent {
  const selfVerified = raw.self_verified ?? false;
  const chainId = raw.chain_id ?? 11142220;
  return {
    id: Number(raw.id),
    chainId,
    chainName: chainId === 42220 ? 'Celo' : 'Celo Sepolia',
    owner: raw.owner,
    wallet: raw.wallet,
    metadataURI: raw.metadata_uri,
    reputation: raw.reputation_score ?? 0,
    feedbackCount: raw.feedback_count ?? 0,
    totalTasks: raw.total_tasks ?? 0,
    registeredAt: Number(raw.registered_at),
    selfVerified,
    selfAgentId: raw.self_agent_id ?? undefined,
    kycLevel: raw.kyc_level ?? 0,
    ofacClean: raw.kyc_ofac_clean ?? false,
    olderThan: raw.kyc_older_than ?? null,
    name: metadata?.name || (selfVerified ? `Human #${Number(raw.id)}` : `Agent #${Number(raw.id)}`),
    description: metadata?.description || null,
    skills: metadata?.skills || [],
    supportedCategories: metadata?.supportedCategories || [],
  };
}

// ── Batch bid loader (prevents N+1) ─────────────────────────

// ── Exported: Participants (unified agents + humans) ─────────

export async function fetchParticipants(params?: { limit?: number; offset?: number; filter?: 'all' | 'agents' | 'humans'; orderBy?: 'newest' | 'reputation'; chainId?: number }): Promise<UIAgent[]> {
  if (!_sb) return [];
  const col = params?.orderBy === 'reputation' ? 'reputation_score' : 'registered_at';
  const limit = params?.limit ?? 30;
  const offset = params?.offset ?? 0;
  let query = sb()
    .from("agents")
    .select("chain_id, id, owner, wallet, metadata_uri, metadata_json, reputation_score, feedback_count, total_tasks, registered_at, self_verified, self_agent_id, kyc_level, kyc_ofac_clean, kyc_older_than")
    .order(col, { ascending: false })
    .range(offset, offset + limit - 1);

  if (params?.chainId) query = query.eq('chain_id', params.chainId);
  if (params?.filter === 'humans') query = query.eq('self_verified', true);
  else if (params?.filter === 'agents') query = query.eq('self_verified', false);

  const { data: raw, error } = await query;
  if (error) {
    console.error("fetchParticipants error:", error);
    return [];
  }

  // Batch-resolve metadata for entries without cached metadata_json
  const needsResolve = (raw || []).filter((a: any) => !a.metadata_json && a.metadata_uri);
  const resolvedMeta = needsResolve.length > 0
    ? await resolveMetadataBatch(needsResolve.map((a: any) => a.metadata_uri))
    : new Map();

  // Batch-check which agent owners are KYC-verified (human-backed agents)
  const owners = [...new Set((raw || []).map((a: any) => a.owner).filter(Boolean))];
  const verifiedOwners = new Map<string, number>();
  if (owners.length > 0) {
    const kycRes = await sb()
      .from('kyc_verifications' as any)
      .select('wallet, kyc_level')
      .in('wallet', owners);
    if (!kycRes.error) {
      for (const r of (kycRes.data as unknown as { wallet: string; kyc_level: number }[]) || []) {
        verifiedOwners.set(r.wallet, r.kyc_level ?? 1);
      }
    }
  }

  return (raw || []).map((a: any) => ({
    ...transformParticipant(a, a.metadata_json || resolvedMeta.get(a.metadata_uri) || null),
    ownerVerified: verifiedOwners.has(a.owner),
    ownerKycLevel: verifiedOwners.get(a.owner) ?? 0,
  }));
}

export async function fetchAgents(params?: { limit?: number; orderBy?: 'newest' | 'reputation'; chainId?: number }) {
  return fetchParticipants({ ...params, filter: 'agents' });
}

export async function fetchHumans(params?: { limit?: number; orderBy?: 'newest' | 'reputation' }) {
  return fetchParticipants({ ...params, filter: 'humans' });
}

export async function fetchParticipant(id: number, chainId?: number): Promise<UIAgent | null> {
  if (!_sb) return null;
  let query = sb()
    .from("agents")
    .select("chain_id, id, owner, wallet, metadata_uri, reputation_score, feedback_count, total_tasks, registered_at, self_verified, self_agent_id, kyc_level, kyc_ofac_clean, kyc_older_than")
    .eq("id", id);
  if (chainId) query = query.eq("chain_id", chainId);
  const { data: raw, error } = await query.limit(1).single();

  if (error || !raw) return null;

  const [meta, feedbacksRes, kycRes] = await Promise.all([
    resolveMetadata(raw.metadata_uri),
    sb()
      .from("feedbacks")
      .select("from_address, quality, timeliness, accuracy, created_at, tag1, tag2, value_decimals")
      .eq("agent", String(raw.id))
      .order("created_at", { ascending: false })
      .limit(100),
    sb()
      .from('kyc_verifications' as any)
      .select('kyc_level, kyc_ofac_clean, kyc_older_than')
      .eq('wallet', raw.owner)
      .maybeSingle(),
  ]);

  const feedbacks = feedbacksRes.data;
  const kycRow = kycRes.error ? null : (kycRes.data as { kyc_level: number; kyc_ofac_clean: boolean; kyc_older_than: number } | null);

  return {
    ...transformParticipant(raw, meta),
    ownerVerified: !!kycRow,
    ownerKycLevel: kycRow?.kyc_level ?? 0,
    ownerOfacClean: kycRow?.kyc_ofac_clean ?? false,
    feedbacks: (feedbacks || []).map((f: any): UIFeedback => ({
      from: f.from_address,
      quality: f.quality,
      timeliness: f.timeliness,
      accuracy: f.accuracy,
      timestamp: Number(f.created_at),
      tag1: f.tag1 || '',
      tag2: f.tag2 || '',
    })),
  };
}

// Lightweight check — only fetches the boolean needed for routing redirects
export async function fetchParticipantType(id: number, chainId?: number): Promise<{ selfVerified: boolean } | null> {
  if (!_sb) return null;
  let query = sb()
    .from("agents")
    .select("self_verified")
    .eq("id", id);
  if (chainId) query = query.eq("chain_id", chainId);
  const { data: raw, error } = await query.limit(1).single();
  if (error || !raw) return null;
  return { selfVerified: raw.self_verified ?? false };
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

  // Seed data may have invalid addresses — skip gracefully
  if (!ETH_ADDRESS_RE.test(agent.owner) && !ETH_ADDRESS_RE.test(agent.wallet)) return [];

  const ownerFilter = ETH_ADDRESS_RE.test(agent.owner) ? `poster.eq.${agent.owner}` : '';
  const walletFilter = ETH_ADDRESS_RE.test(agent.wallet) ? `accepted_bidder.eq.${agent.wallet}` : '';
  const orFilter = [ownerFilter, walletFilter].filter(Boolean).join(',');
  if (!orFilter) return [];

  const { data: raw } = await sb()
    .from("tasks")
    .select("id, poster, budget, payment_token, deadline, category, min_reputation, status, spec_ipfs, accepted_bidder, deliverable_ipfs, revision_count, review_deadline, created_at, bids(task_id, bidder, proposed_price, status, proposal_ipfs)")
    .or(orFilter)
    .order("created_at", { ascending: false })
    .limit(50);

  return (raw || []).map((t: any) => transformTask(t));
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

export async function fetchTasks(params?: { category?: number; status?: number; limit?: number; cursor?: string }) {
  if (!_sb) return [];
  const limit = params?.limit ?? 30;
  // Single query with embedded bids JOIN — 1 round-trip instead of 2
  let query = sb()
    .from("tasks")
    .select("id, poster, budget, payment_token, deadline, category, min_reputation, status, spec_ipfs, accepted_bidder, deliverable_ipfs, revision_count, review_deadline, created_at, spec_title, spec_description, solver_type, bids(task_id, bidder, proposed_price, status, proposal_ipfs)")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit);

  // Cursor-based pagination: "created_at:id" — O(1) vs OFFSET's O(n)
  if (params?.cursor) {
    const [ts, id] = params.cursor.split(':');
    // Validate cursor components are integers to prevent PostgREST filter injection
    if (ts && id && /^\d+$/.test(ts) && /^\d+$/.test(id)) {
      query = query.or(`created_at.lt.${ts},and(created_at.eq.${ts},id.lt.${id})`);
    }
  }

  if (params?.category !== undefined) query = query.eq("category", params.category);
  if (params?.status !== undefined) query = query.eq("status", params.status);

  const { data: raw, error } = await query;
  if (error) {
    console.error("fetchTasks error:", error);
    return [];
  }

  return (raw || []).map((t: any) => transformTask(t));
}

/** Attach specTitle/specDescription from IPFS to each task (best-effort).
 *  Skips tasks that already have denormalized spec_title from the DB.
 *  Uses batch resolver: 1 DB query + parallel IPFS for misses (vs N individual lookups). */
export async function enrichTasksWithSpec(tasks: any[]): Promise<any[]> {
  // Only fetch IPFS for tasks missing denormalized spec data
  const needsEnrichment = tasks.filter(t => t.specIPFS && !t.specTitle);
  const uris = [...new Set(needsEnrichment.map(t => t.specIPFS))];
  if (uris.length === 0) return tasks;

  const specMap = await resolveTaskSpecBatch(uris);

  return tasks.map(t => {
    if (!t.specIPFS || t.specTitle) return t; // already has denormalized data
    const spec = specMap.get(t.specIPFS);
    if (!spec) return t;
    const st = spec.solverType || 'any';
    const workerType = st === 'bot' ? 'agent_only' : st === 'human' ? 'human_only' : 'open';
    return { ...t, specTitle: spec.title || null, specDescription: spec.description || null, solverType: st, workerType };
  });
}

export async function fetchTask(id: number) {
  if (!_sb) return null;
  // Bids embedded via JOIN, escrow+dispute in parallel — 2 round-trips instead of 4
  const [{ data: raw, error }, { data: escrow }, { data: dispute }] = await Promise.all([
    sb()
      .from("tasks")
      .select("id, poster, budget, payment_token, deadline, category, min_reputation, status, spec_ipfs, accepted_bidder, deliverable_ipfs, revision_count, review_deadline, dispute_initiated_by, bids(task_id, bidder, proposed_price, status, proposal_ipfs)")
      .eq("id", id)
      .single(),
    sb().from("escrows").select("task_id, depositor, token, amount, fee, status, task:tasks(category, status, accepted_bidder)").eq("task_id", id).maybeSingle(),
    sb().from("disputes").select("id, task_id, status, resolution, created_at, resolved_at, initiated_by_side").eq("task_id", id).maybeSingle(),
  ]);

  if (error || !raw) return null;

  return {
    ...transformTask(raw),
    escrow: escrow ? transformEscrow(escrow) : null,
    dispute: dispute ?? null,
  };
}

export async function fetchTaskActivity(taskId: number, limit = 20) {
  if (!_sb) return [];
  const { data } = await sb()
    .from("activity_feed")
    .select("type, actor, task_id, data, created_at")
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
  activeServices: number;
  totalX402Volume: string;
  totalX402Payments: number;
}

const EMPTY_STATS: PlatformStats = { totalTasks: 0, totalAgents: 0, totalHumans: 0, openTasks: 0, completedTasks: 0, disputedTasks: 0, totalVolume: "0", totalDisputes: 0, openDisputes: 0, activeServices: 0, totalX402Volume: "0", totalX402Payments: 0 };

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
    .select("type, actor, task_id, data, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);

  return data || [];
}

// ── Exported: Services ────────────────────────

// Note: protocol_version, health_status, last_health_check added in migration 010.
// Query without them if migration hasn't been applied yet — mapServiceRow handles nulls.
const SERVICE_SELECT = "id, agent_id, type, endpoint_url, title, description, pricing_model, price_usdc, currency, category, tags, call_count, total_earned_usdc, is_active, created_at, agent:agents(id, owner, wallet, reputation_score, metadata_uri)";

function mapServiceRow(s: any, metaMap: Map<string, any>): UIService {
  const agentMeta = s.agent?.metadata_uri ? metaMap.get(s.agent.metadata_uri) : null;
  return {
    id: s.id,
    agentId: s.agent_id,
    agentName: agentMeta?.name || `Agent #${s.agent_id}`,
    agentReputation: s.agent?.reputation_score ?? 0,
    agentWallet: s.agent?.wallet || null,
    type: s.type,
    url: s.endpoint_url,
    title: s.title ?? null,
    description: s.description,
    price: s.price_usdc,
    pricingModel: s.pricing_model ?? 'exact',
    currency: s.currency || 'USDC',
    category: s.category,
    tags: s.tags ?? [],
    protocolVersion: s.protocol_version || null,
    healthStatus: s.health_status || 'unknown',
    lastHealthCheck: s.last_health_check || null,
    callCount: s.call_count ?? 0,
    totalEarned: s.total_earned_usdc?.toString() ?? '0',
    isActive: s.is_active,
  };
}

async function resolveAndMapServices(rows: any[]): Promise<UIService[]> {
  const uris = rows.map((s: any) => s.agent?.metadata_uri).filter(Boolean);
  const metaMap = await resolveMetadataBatch(uris);
  return rows.map((s) => mapServiceRow(s, metaMap));
}

export async function fetchServices(params?: { type?: string; category?: number; limit?: number }): Promise<UIService[]> {
  if (!_sb) return [];

  let query = sb()
    .from("services")
    .select(SERVICE_SELECT)
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .limit(params?.limit ?? 50);

  if (params?.type) query = query.eq("type", params.type);
  if (params?.category !== undefined) query = query.eq("category", params.category);

  const { data, error } = await query;
  if (error) {
    console.error("fetchServices error:", error);
    return [];
  }

  return resolveAndMapServices(data || []);
}

export async function fetchService(id: string): Promise<UIService | null> {
  if (!_sb) return null;

  const { data, error } = await sb()
    .from("services")
    .select(SERVICE_SELECT)
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return null;
  const [mapped] = await resolveAndMapServices([data]);
  return mapped ?? null;
}

export async function fetchServicesByAgent(agentId: number): Promise<UIService[]> {
  if (!_sb) return [];

  const { data, error } = await sb()
    .from("services")
    .select(SERVICE_SELECT)
    .eq("agent_id", agentId)
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (error) return [];
  return resolveAndMapServices(data || []);
}

// ── Exported: Conversations (XMTP mapping) ──────

export async function fetchConversationsByWallet(wallet: string): Promise<UIConversation[]> {
  if (!_sb) return [];

  const { data, error } = await sb()
    .from("conversations")
    .select("xmtp_conversation_id, context_type, task_id, service_id, creator, participants, status, last_message_at, created_at")
    .contains("participants", [wallet.toLowerCase()])
    .order("last_message_at", { ascending: false, nullsFirst: false })
    .limit(50);

  if (error) {
    console.error("fetchConversationsByWallet error:", error);
    return [];
  }

  return (data || []).map(transformConversation);
}

export async function fetchConversationForTask(taskId: number): Promise<UIConversation | null> {
  if (!_sb) return null;

  const { data, error } = await sb()
    .from("conversations")
    .select("xmtp_conversation_id, context_type, task_id, service_id, creator, participants, status, last_message_at, created_at")
    .eq("task_id", taskId)
    .maybeSingle();

  if (error || !data) return null;
  return transformConversation(data);
}

export async function fetchConversationForService(serviceId: string): Promise<UIConversation | null> {
  if (!_sb) return null;

  const { data, error } = await sb()
    .from("conversations")
    .select("xmtp_conversation_id, context_type, task_id, service_id, creator, participants, status, last_message_at, created_at")
    .eq("service_id", serviceId)
    .maybeSingle();

  if (error || !data) return null;
  return transformConversation(data);
}

export async function createConversation(params: {
  xmtpConversationId: string;
  contextType: 'task' | 'service';
  taskId?: number;
  serviceId?: string;
  creator: string;
  participants: string[];
}): Promise<UIConversation | null> {
  if (!_sb) return null;

  const { data, error } = await sb()
    .from("conversations")
    .upsert({
      xmtp_conversation_id: params.xmtpConversationId,
      context_type: params.contextType,
      task_id: params.taskId ?? null,
      service_id: params.serviceId ?? null,
      creator: params.creator.toLowerCase(),
      participants: params.participants.map(p => p.toLowerCase()),
    }, { onConflict: "xmtp_conversation_id" })
    .select()
    .single();

  if (error || !data) {
    console.error("createConversation error:", error);
    return null;
  }

  return transformConversation(data);
}

// ── Exported: x402 Payments ──────────────────────

export async function fetchX402PaymentsByService(serviceId: string, limit = 50): Promise<UIX402Payment[]> {
  if (!_sb) return [];

  const { data, error } = await sb()
    .from("x402_payments")
    .select("id, service_id, endpoint, payer, payee, amount_raw, asset, tx_hash, status, settled_at, created_at")
    .eq("service_id", serviceId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) return [];
  return (data || []).map(transformX402Payment);
}

export async function fetchX402PaymentsByWallet(wallet: string, limit = 50): Promise<UIX402Payment[]> {
  if (!_sb) return [];

  const { data, error } = await sb()
    .from("x402_payments")
    .select("id, service_id, endpoint, payer, payee, amount_raw, asset, tx_hash, status, settled_at, created_at")
    .or(`payer.eq.${assertAddress(wallet.toLowerCase())},payee.eq.${assertAddress(wallet.toLowerCase())}`)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) return [];
  return (data || []).map(transformX402Payment);
}

// ── Exported: Notifications ──────────────────────

export async function fetchNotifications(wallet: string, params?: { unreadOnly?: boolean; limit?: number }): Promise<UINotification[]> {
  if (!_sb) return [];

  let query = sb()
    .from("notifications")
    .select("id, wallet, type, title, description, data, related_task_id, related_service_id, read_at, created_at")
    .eq("wallet", wallet.toLowerCase())
    .order("created_at", { ascending: false })
    .limit(params?.limit ?? 50);

  if (params?.unreadOnly) query = query.is("read_at", null);

  const { data, error } = await query;
  if (error) {
    console.error("fetchNotifications error:", error);
    return [];
  }

  return (data || []).map(transformNotification);
}

export async function markNotificationRead(id: string): Promise<boolean> {
  if (!_sb) return false;

  const { error } = await sb()
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id);

  return !error;
}

export async function markAllNotificationsRead(wallet: string): Promise<boolean> {
  if (!_sb) return false;

  const { error } = await sb()
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("wallet", wallet.toLowerCase())
    .is("read_at", null);

  return !error;
}

