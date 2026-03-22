import { createPublicClient, http, type Hex } from 'viem';
import { celoSepolia } from 'viem/chains';
import { supabase } from '$lib/supabase';
import { CONTRACTS } from '$lib/addresses';
import { transformTask, transformBid, transformEscrow, groupBidsByTask, type UITask, type UIEscrow } from '$lib/transforms';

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

const ReputationSummaryABI = [
  {
    inputs: [{ type: 'address' }], name: 'summaries',
    outputs: [
      { name: 'qualitySum', type: 'uint256' },
      { name: 'timelinessSum', type: 'uint256' },
      { name: 'accuracySum', type: 'uint256' },
      { name: 'totalFeedbacks', type: 'uint256' },
    ],
    stateMutability: 'view', type: 'function',
  },
] as const;

// ── Shared task+bids query helper ──

async function fetchTasksWithBids(
  filter?: { column: 'poster' | 'accepted_bidder'; value: string },
  limit = 200,
): Promise<UITask[]> {
  if (!supabase) return [];

  let query = supabase.from('tasks').select('*').order('created_at', { ascending: false }).limit(limit);
  if (filter) query = query.eq(filter.column, filter.value.toLowerCase());

  const { data: tasks, error } = await query;
  if (error || !tasks || tasks.length === 0) return [];

  const taskIds = tasks.map((t: any) => Number(t.id));
  const { data: bids } = await supabase.from('bids').select('*').in('task_id', taskIds).limit(limit * 25);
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
    .select('*, task:tasks(budget, deadline, poster, status)')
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
    .select('*, task:tasks(accepted_bidder)')
    .eq('task_id', taskId)
    .maybeSingle();

  if (error || !data) return null;
  return transformEscrow(data);
}

export async function fetchEscrowsForTasks(taskIds: number[]): Promise<UIEscrow[]> {
  if (taskIds.length === 0 || !supabase) return [];

  const { data, error } = await supabase
    .from('escrows')
    .select('*, task:tasks(accepted_bidder, category, status)')
    .in('task_id', taskIds);

  if (error || !data) return [];
  return data.map(transformEscrow);
}

// ── Exported: Reputation ──

export async function fetchReputationBreakdown(address: Hex): Promise<ReputationBreakdown> {
  try {
    const result = await rpcClient.readContract({
      address: CONTRACTS.reputationRegistry,
      abi: ReputationSummaryABI,
      functionName: 'summaries',
      args: [address],
    });
    const total = Number(result[3]);
    if (total === 0) return { quality: 0, timeliness: 0, accuracy: 0, overall: 0 };
    const quality = Math.round(Number(result[0]) / total);
    const timeliness = Math.round(Number(result[1]) / total);
    const accuracy = Math.round(Number(result[2]) / total);
    const overall = Math.round((quality + timeliness + accuracy) / 3);
    return { quality, timeliness, accuracy, overall };
  } catch {
    return { quality: 0, timeliness: 0, accuracy: 0, overall: 0 };
  }
}
