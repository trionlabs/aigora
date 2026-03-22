import { createPublicClient, http, type Hex } from 'viem';
import { celoSepolia } from 'viem/chains';
import { supabase } from '$lib/supabase';
import { CONTRACTS } from '$lib/addresses';
import { transformTask, transformBid, transformEscrow, groupBidsByTask, type UITask, type UIEscrow } from '$lib/transforms';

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

// ── Supabase-based data fetching (replaces contracts-client.ts RPC calls) ──

export async function fetchAllTasks(): Promise<UITask[]> {
  if (!supabase) return [];

  const { data: tasks, error } = await supabase
    .from('tasks')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200);

  if (error || !tasks) return [];

  const taskIds = tasks.map((t: any) => Number(t.id));
  if (taskIds.length === 0) return [];

  const { data: bids } = await supabase!
    .from('bids')
    .select('*')
    .in('task_id', taskIds)
    .limit(5000);

  const bidMap = groupBidsByTask(bids || []);

  return tasks.map((t: any) => transformTask({ ...t, bids: bidMap.get(Number(t.id)) || [] }));
}

/** Wallet-scoped task fetch — only tasks posted by this address */
export async function fetchTasksByPoster(wallet: string): Promise<UITask[]> {
  if (!supabase) return [];

  const { data: tasks, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('poster', wallet.toLowerCase())
    .order('created_at', { ascending: false })
    .limit(100);

  if (error || !tasks) return [];

  const taskIds = tasks.map((t: any) => Number(t.id));
  if (taskIds.length === 0) return tasks.map((t: any) => transformTask({ ...t, bids: [] }));

  const { data: bids } = await supabase
    .from('bids')
    .select('*')
    .in('task_id', taskIds)
    .limit(2000);

  const bidMap = groupBidsByTask(bids || []);
  return tasks.map((t: any) => transformTask({ ...t, bids: bidMap.get(Number(t.id)) || [] }));
}

/** Wallet-scoped: tasks where this address is the accepted worker */
export async function fetchTasksByWorker(wallet: string): Promise<UITask[]> {
  if (!supabase) return [];

  const { data: tasks, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('accepted_bidder', wallet.toLowerCase())
    .order('created_at', { ascending: false })
    .limit(100);

  if (error || !tasks) return [];

  const taskIds = tasks.map((t: any) => Number(t.id));
  if (taskIds.length === 0) return tasks.map((t: any) => transformTask({ ...t, bids: [] }));

  const { data: bids } = await supabase
    .from('bids')
    .select('*')
    .in('task_id', taskIds)
    .limit(2000);

  const bidMap = groupBidsByTask(bids || []);
  return tasks.map((t: any) => transformTask({ ...t, bids: bidMap.get(Number(t.id)) || [] }));
}

/** Wallet-scoped: all bids submitted by this address */
export async function fetchBidsByBidder(wallet: string): Promise<any[]> {
  if (!supabase) return [];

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
