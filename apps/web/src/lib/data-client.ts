import { createPublicClient, http, type Hex } from 'viem';
import { celoSepolia } from 'viem/chains';
import { supabase } from '$lib/supabase';
import { CONTRACTS } from '$lib/addresses';
import { transformTask, transformBid, transformEscrow, groupBidsByTask, transformNotification, type UITask, type UIEscrow, type UIService, type UINotification } from '$lib/transforms';

const ADDR_RE = /^0x[a-fA-F0-9]{40}$/;
function isValidAddress(addr: string): boolean { return ADDR_RE.test(addr); }

export interface ReputationBreakdown {
  quality: number;
  timeliness: number;
  accuracy: number;
  overall: number;
}

const rpcClient = createPublicClient({
  chain: celoSepolia,
  transport: http(celoSepolia.rpcUrls.default.http[0]),
});

// ERC-8004 Reputation Registry ABI (real deployed contract)
const ReputationRegistryABI = [
  {
    inputs: [{ name: 'agentId', type: 'uint256' }],
    name: 'getClients',
    outputs: [{ name: '', type: 'address[]' }],
    stateMutability: 'view', type: 'function',
  },
  {
    inputs: [
      { name: 'agentId', type: 'uint256' },
      { name: 'clientAddresses', type: 'address[]' },
      { name: 'tag1', type: 'string' },
      { name: 'tag2', type: 'string' },
    ],
    name: 'getSummary',
    outputs: [
      { name: 'count', type: 'uint64' },
      { name: 'summaryValue', type: 'int128' },
      { name: 'summaryValueDecimals', type: 'uint8' },
    ],
    stateMutability: 'view', type: 'function',
  },
] as const;

// Identity Registry — resolve address → agentId
const IdentityRegistryABI = [
  {
    inputs: [{ name: 'owner', type: 'address' }],
    name: 'getAgentId',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view', type: 'function',
  },
] as const;

// ── Shared task+bids query helper ──

async function fetchTasksWithBids(
  filter?: { column: 'poster' | 'accepted_bidder'; value: string },
  limit = 200,
): Promise<UITask[]> {
  if (!supabase) return [];

  let query = supabase
    .from('tasks')
    .select('id, poster, budget, payment_token, deadline, category, min_reputation, status, spec_ipfs, accepted_bidder, deliverable_ipfs, revision_count, review_deadline, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (filter) query = query.eq(filter.column, filter.value.toLowerCase());

  const { data: tasks, error } = await query;
  if (error || !tasks || tasks.length === 0) return [];

  const taskIds = tasks.map((t: any) => Number(t.id));
  const bidLimit = Math.min(limit * 25, 500);
  const { data: bids } = await supabase
    .from('bids')
    .select('task_id, bidder, proposed_price, status, proposal_ipfs')
    .in('task_id', taskIds)
    .order('created_at', { ascending: false })
    .limit(bidLimit);
  const bidMap = groupBidsByTask(bids || []);

  return tasks.map((t: any) => transformTask({ ...t, bids: bidMap.get(Number(t.id)) || [] }));
}

// ── Exported: Tasks ──

export function fetchAllTasks(): Promise<UITask[]> {
  return fetchTasksWithBids(undefined, 200);
}

export function fetchTasksByPoster(wallet: string): Promise<UITask[]> {
  if (!isValidAddress(wallet)) return Promise.resolve([]);
  return fetchTasksWithBids({ column: 'poster', value: wallet }, 100);
}

export function fetchTasksByWorker(wallet: string): Promise<UITask[]> {
  if (!isValidAddress(wallet)) return Promise.resolve([]);
  return fetchTasksWithBids({ column: 'accepted_bidder', value: wallet }, 100);
}

export async function fetchBidsByBidder(wallet: string): Promise<any[]> {
  if (!supabase || !isValidAddress(wallet)) return [];

  const { data, error } = await supabase
    .from('bids')
    .select('task_id, bidder, proposed_price, status, proposal_ipfs, created_at, task:tasks(budget, deadline, poster, status)')
    .eq('bidder', wallet.toLowerCase())
    .order('created_at', { ascending: false })
    .limit(200);

  if (error || !data) return [];

  return data.map((b: any) => ({
    ...transformBid(b),
    taskStatus: b.task?.status ?? 0,
    taskBudget: b.task?.budget ? String(Number(BigInt(b.task.budget)) / 1e6) : '0',
    taskDeadline: Number(b.task?.deadline ?? 0),
    taskPoster: b.task?.poster ?? '',
  }));
}

// ── Exported: Escrows ──

export async function fetchEscrowForTask(taskId: number): Promise<UIEscrow | null> {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('escrows')
    .select('task_id, depositor, token, amount, fee, status, task:tasks(accepted_bidder, category, status)')
    .eq('task_id', taskId)
    .maybeSingle();

  if (error || !data) return null;
  return transformEscrow(data);
}

export async function fetchEscrowsForTasks(taskIds: number[]): Promise<UIEscrow[]> {
  if (taskIds.length === 0 || !supabase) return [];

  const { data, error } = await supabase
    .from('escrows')
    .select('task_id, depositor, token, amount, fee, status, task:tasks(accepted_bidder, category, status)')
    .in('task_id', taskIds);

  if (error || !data) return [];
  return data.map(transformEscrow);
}

// ── Exported: Services (client-side browse) ──

export async function fetchActiveServices(params?: { type?: string; limit?: number }): Promise<UIService[]> {
  if (!supabase) return [];

  let query = supabase
    .from('services')
    .select('id, agent_id, type, endpoint_url, title, description, pricing_model, price_usdc, currency, category, tags, call_count, total_earned_usdc, is_active, created_at')
    .eq('is_active', true)
    .order('call_count', { ascending: false })
    .limit(params?.limit ?? 50);

  if (params?.type) query = query.eq('type', params.type);

  const { data, error } = await query;
  if (error || !data) return [];

  return data.map((s: any): UIService => ({
    id: s.id,
    agentId: s.agent_id,
    agentName: `Agent #${s.agent_id}`,
    agentReputation: 0,
    type: s.type,
    url: s.endpoint_url,
    title: s.title ?? null,
    description: s.description,
    price: s.price_usdc,
    pricingModel: s.pricing_model ?? 'exact',
    currency: s.currency || 'USDC',
    category: s.category,
    tags: s.tags ?? [],
    callCount: s.call_count ?? 0,
    totalEarned: s.total_earned_usdc?.toString() ?? '0',
    isActive: s.is_active,
  }));
}

// ── Exported: Notifications (client-side with Realtime) ──

export async function fetchMyNotifications(wallet: string, params?: { unreadOnly?: boolean; limit?: number }): Promise<UINotification[]> {
  if (!supabase || !isValidAddress(wallet)) return [];

  let query = supabase
    .from('notifications')
    .select('id, wallet, type, title, description, data, related_task_id, related_service_id, read_at, created_at')
    .eq('wallet', wallet.toLowerCase())
    .order('created_at', { ascending: false })
    .limit(params?.limit ?? 50);

  if (params?.unreadOnly) query = query.is('read_at', null);

  const { data, error } = await query;
  if (error || !data) return [];

  return data.map(transformNotification);
}

export async function fetchUnreadCount(wallet: string): Promise<number> {
  if (!supabase || !isValidAddress(wallet)) return 0;

  const { count, error } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('wallet', wallet.toLowerCase())
    .is('read_at', null);

  if (error) return 0;
  return count ?? 0;
}

/**
 * Subscribe to real-time notifications for a wallet.
 * Returns an unsubscribe function.
 */
export function subscribeToNotifications(
  wallet: string,
  onNew: (notification: UINotification) => void,
): () => void {
  if (!supabase || !isValidAddress(wallet)) return () => {};

  const channel = supabase
    .channel(`notifications:${wallet.toLowerCase()}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `wallet=eq.${wallet.toLowerCase()}`,
      },
      (payload) => {
        onNew(transformNotification(payload.new));
      },
    )
    .subscribe();

  return () => {
    supabase!.removeChannel(channel);
  };
}

export async function markNotificationRead(id: string): Promise<boolean> {
  try {
    const res = await fetch('/api/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function markAllNotificationsRead(_wallet: string): Promise<boolean> {
  try {
    const res = await fetch('/api/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ all: true }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// ── Exported: Reputation ──

const ZERO_REP: ReputationBreakdown = { quality: 0, timeliness: 0, accuracy: 0, overall: 0 };

/**
 * Fetch reputation via ERC-8004 Reputation Registry.
 * Flow: address → agentId (IdentityRegistry) → getClients → getSummary
 */
export async function fetchReputationBreakdown(address: Hex): Promise<ReputationBreakdown> {
  try {
    // 1. Resolve address → agentId via IdentityRegistry
    let agentId: bigint;
    try {
      agentId = await rpcClient.readContract({
        address: CONTRACTS.identityRegistry,
        abi: IdentityRegistryABI,
        functionName: 'getAgentId',
        args: [address],
      }) as bigint;
    } catch {
      return ZERO_REP; // Not a registered agent
    }
    if (!agentId || agentId === 0n) return ZERO_REP;

    // 2. Get all clients who gave feedback
    const clients = await rpcClient.readContract({
      address: CONTRACTS.reputationRegistry,
      abi: ReputationRegistryABI,
      functionName: 'getClients',
      args: [agentId],
    }) as readonly `0x${string}`[];

    if (!clients || clients.length === 0) return ZERO_REP;

    // 3. Get aggregated summary (ERC-8004 returns single score, not quality/timeliness/accuracy)
    const [count, summaryValue, decimals] = await rpcClient.readContract({
      address: CONTRACTS.reputationRegistry,
      abi: ReputationRegistryABI,
      functionName: 'getSummary',
      args: [agentId, [...clients], '', ''],
    }) as readonly [bigint, bigint, number];

    if (Number(count) === 0) return ZERO_REP;

    // ERC-8004 returns a single aggregated score. Map to our UI breakdown.
    // The score is in fixed-point: value / 10^decimals
    const score = Number(summaryValue) / Math.pow(10, decimals);
    const normalized = Math.min(100, Math.max(0, Math.round(score)));

    return {
      quality: normalized,
      timeliness: normalized,
      accuracy: normalized,
      overall: normalized,
    };
  } catch {
    return ZERO_REP;
  }
}
