import { createPublicClient, http, formatUnits, type Hex } from 'viem';
import { celoSepolia } from 'viem/chains';
import { CONTRACTS } from '$lib/addresses';

const rpcClient = createPublicClient({
  chain: celoSepolia,
  transport: http(celoSepolia.rpcUrls.default.http[0]),
});

const TaskRegistryABI = [
  { inputs: [], name: 'totalTasks', outputs: [{ type: 'uint256' }], stateMutability: 'view', type: 'function' },
  {
    inputs: [{ type: 'uint256' }], name: 'getTask',
    outputs: [{
      type: 'tuple',
      components: [
        { name: 'id', type: 'uint256' }, { name: 'poster', type: 'address' },
        { name: 'budget', type: 'uint256' }, { name: 'paymentToken', type: 'address' },
        { name: 'deadline', type: 'uint256' }, { name: 'category', type: 'uint8' },
        { name: 'minReputation', type: 'uint256' }, { name: 'status', type: 'uint8' },
        { name: 'specIPFS', type: 'string' }, { name: 'acceptedBidder', type: 'address' },
        { name: 'deliverableIPFS', type: 'string' }, { name: 'revisionCount', type: 'uint8' },
        { name: 'reviewDeadline', type: 'uint256' },
      ],
    }],
    stateMutability: 'view', type: 'function',
  },
  {
    inputs: [{ type: 'uint256' }], name: 'getBids',
    outputs: [{
      type: 'tuple[]',
      components: [
        { name: 'taskId', type: 'uint256' }, { name: 'bidder', type: 'address' },
        { name: 'proposedPrice', type: 'uint256' }, { name: 'estimatedTime', type: 'uint256' },
        { name: 'deposit', type: 'uint256' }, { name: 'expiresAt', type: 'uint256' },
        { name: 'status', type: 'uint8' }, { name: 'proposalIPFS', type: 'string' },
      ],
    }],
    stateMutability: 'view', type: 'function',
  },
] as const;

const EscrowABI = [
  {
    inputs: [{ type: 'uint256' }], name: 'getEscrow',
    outputs: [{
      type: 'tuple',
      components: [
        { name: 'depositor', type: 'address' }, { name: 'beneficiary', type: 'address' },
        { name: 'token', type: 'address' }, { name: 'amount', type: 'uint256' },
        { name: 'platformFee', type: 'uint256' }, { name: 'status', type: 'uint8' },
      ],
    }],
    stateMutability: 'view', type: 'function',
  },
] as const;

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

const ZERO_ADDR = '0x0000000000000000000000000000000000000000';

export async function fetchAllTasks() {
  const total = await rpcClient.readContract({
    address: CONTRACTS.taskRegistry, abi: TaskRegistryABI, functionName: 'totalTasks',
  });
  const ids = Array.from({ length: Number(total) }, (_, i) => BigInt(i));
  const BATCH = 10;
  const tasks = [];

  for (let b = 0; b < ids.length; b += BATCH) {
    const batch = ids.slice(b, b + BATCH);
    const results = await Promise.all(
      batch.map(async (i) => {
        const [task, bids] = await Promise.all([
          rpcClient.readContract({ address: CONTRACTS.taskRegistry, abi: TaskRegistryABI, functionName: 'getTask', args: [i] }),
          rpcClient.readContract({ address: CONTRACTS.taskRegistry, abi: TaskRegistryABI, functionName: 'getBids', args: [i] }),
        ]);
        return { task, bids };
      })
    );
    for (const { task, bids } of results) {
      tasks.push({
        id: Number(task.id),
        poster: task.poster,
        budget: formatUnits(task.budget, 6),
        deadline: Number(task.deadline),
        category: Number(task.category),
        minReputation: Number(task.minReputation),
        status: Number(task.status),
        specIPFS: task.specIPFS,
        acceptedBidder: task.acceptedBidder,
        deliverableIPFS: task.deliverableIPFS,
        revisionCount: Number(task.revisionCount),
        reviewDeadline: Number(task.reviewDeadline),
        bids: bids.map((b: any) => ({
          taskId: Number(b.taskId),
          bidder: b.bidder,
          proposedPrice: formatUnits(b.proposedPrice, 6),
          estimatedTime: Number(b.estimatedTime),
          status: Number(b.status),
          proposalIPFS: b.proposalIPFS || '',
        })),
      });
    }
  }
  return tasks;
}

export async function fetchEscrowForTask(taskId: number) {
  try {
    const escrow = await rpcClient.readContract({
      address: CONTRACTS.escrowVault, abi: EscrowABI, functionName: 'getEscrow', args: [BigInt(taskId)],
    });
    if (escrow.depositor === ZERO_ADDR) return null;
    return {
      taskId,
      depositor: escrow.depositor,
      beneficiary: escrow.beneficiary,
      amount: formatUnits(escrow.amount, 6),
      platformFee: formatUnits(escrow.platformFee, 6),
      status: Number(escrow.status),
    };
  } catch {
    return null;
  }
}

export async function fetchEscrowsForTasks(taskIds: number[]) {
  const results = await Promise.all(taskIds.map(id => fetchEscrowForTask(id)));
  return results.filter((e): e is NonNullable<typeof e> => e !== null);
}

export async function fetchReputationBreakdown(address: Hex) {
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
