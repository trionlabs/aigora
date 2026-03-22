import { createPublicClient, http, formatUnits, type Hex } from "viem";
import { celoSepolia } from "viem/chains";
import { CONTRACTS, USDC_ADDRESS } from "$lib/addresses";

export { CONTRACTS, USDC_ADDRESS };

const client = createPublicClient({
  chain: celoSepolia,
  transport: http(celoSepolia.rpcUrls.default.http[0]),
});

export { client };

// ── ABIs (minimal) ──────────────────────────────────────────

const AgentRegistryABI = [
  { inputs: [], name: "totalAgents", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [{ type: "address" }], name: "isRegistered", outputs: [{ type: "bool" }], stateMutability: "view", type: "function" },
  { inputs: [{ type: "address" }], name: "getAgentId", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [{ type: "uint256" }], name: "tokenURI", outputs: [{ type: "string" }], stateMutability: "view", type: "function" },
  { inputs: [{ type: "uint256" }], name: "ownerOf", outputs: [{ type: "address" }], stateMutability: "view", type: "function" },
  { inputs: [{ type: "uint256" }], name: "agentWallets", outputs: [{ type: "address" }], stateMutability: "view", type: "function" },
] as const;

const TaskRegistryABI = [
  { inputs: [], name: "totalTasks", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  {
    inputs: [{ type: "uint256" }], name: "getTask",
    outputs: [{
      type: "tuple",
      components: [
        { name: "id", type: "uint256" }, { name: "poster", type: "address" },
        { name: "budget", type: "uint256" }, { name: "paymentToken", type: "address" },
        { name: "deadline", type: "uint256" }, { name: "category", type: "uint8" },
        { name: "minReputation", type: "uint256" }, { name: "status", type: "uint8" },
        { name: "specIPFS", type: "string" }, { name: "acceptedBidder", type: "address" },
        { name: "deliverableIPFS", type: "string" }, { name: "revisionCount", type: "uint8" },
        { name: "reviewDeadline", type: "uint256" },
      ],
    }],
    stateMutability: "view", type: "function",
  },
  {
    inputs: [{ type: "uint256" }], name: "getBids",
    outputs: [{
      type: "tuple[]",
      components: [
        { name: "taskId", type: "uint256" }, { name: "bidder", type: "address" },
        { name: "proposedPrice", type: "uint256" }, { name: "estimatedTime", type: "uint256" },
        { name: "deposit", type: "uint256" }, { name: "expiresAt", type: "uint256" },
        { name: "status", type: "uint8" }, { name: "proposalIPFS", type: "string" },
      ],
    }],
    stateMutability: "view", type: "function",
  },
] as const;

const ReputationABI = [
  { inputs: [{ type: "address" }], name: "getReputation", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [{ type: "address" }], name: "getFeedbackCount", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
] as const;

const EscrowABI = [
  {
    inputs: [{ type: "uint256" }], name: "getEscrow",
    outputs: [{
      type: "tuple",
      components: [
        { name: "depositor", type: "address" }, { name: "beneficiary", type: "address" },
        { name: "token", type: "address" }, { name: "amount", type: "uint256" },
        { name: "platformFee", type: "uint256" }, { name: "status", type: "uint8" },
      ],
    }],
    stateMutability: "view", type: "function",
  },
] as const;

const HubABI = [
  { inputs: [], name: "platformFeeBps", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "maxRevisions", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "reviewTimeout", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
] as const;

// ── TTL Cache ────────────────────────────────────────────────

const cache = new Map<string, { data: any; expires: number }>();
function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const entry = cache.get(key);
  if (entry && Date.now() < entry.expires) return Promise.resolve(entry.data as T);
  return fn().then((data) => {
    cache.set(key, { data, expires: Date.now() + ttlMs });
    return data;
  });
}

// ── Data Fetchers ───────────────────────────────────────────

export function getStats() {
  return cached("stats", 15_000, async () => {
    try {
      const results = await client.multicall({
        contracts: [
          { address: CONTRACTS.taskRegistry, abi: TaskRegistryABI, functionName: "totalTasks" },
          { address: CONTRACTS.aigoraHub, abi: HubABI, functionName: "platformFeeBps" },
          { address: CONTRACTS.aigoraHub, abi: HubABI, functionName: "maxRevisions" },
          { address: CONTRACTS.aigoraHub, abi: HubABI, functionName: "reviewTimeout" },
        ],
      });
      return {
        totalAgents: 0,
        totalTasks: Number(results[0].result ?? 0),
        platformFeeBps: Number(results[1].result ?? 250),
        maxRevisions: Number(results[2].result ?? 3),
        reviewTimeout: Number(results[3].result ?? 86400),
      };
    } catch (e) {
      console.error("getStats error:", e);
      return { totalAgents: 0, totalTasks: 0, platformFeeBps: 250, maxRevisions: 3, reviewTimeout: 86400 };
    }
  });
}

export function getAllTasks() {
  return cached("tasks", 10_000, async () => {
    const total = await client.readContract({ address: CONTRACTS.taskRegistry, abi: TaskRegistryABI, functionName: "totalTasks" });
    const count = Number(total);
    if (count === 0) return [];

    // Use multicall to batch all getTask + getBids into minimal RPC calls
    const BATCH = 50;
    const tasks = [];

    for (let b = 0; b < count; b += BATCH) {
      const end = Math.min(b + BATCH, count);
      const contracts: any[] = [];
      for (let i = b; i < end; i++) {
        contracts.push(
          { address: CONTRACTS.taskRegistry, abi: TaskRegistryABI, functionName: "getTask", args: [BigInt(i)] },
          { address: CONTRACTS.taskRegistry, abi: TaskRegistryABI, functionName: "getBids", args: [BigInt(i)] },
        );
      }

      const results = await client.multicall({ contracts });

      for (let j = 0; j < end - b; j++) {
        const task = results[j * 2].result as any;
        const bids = results[j * 2 + 1].result as any[] ?? [];
        if (!task) continue;

        tasks.push({
          id: Number(task.id),
          poster: task.poster,
          budget: formatUnits(task.budget, 6),
          budgetRaw: task.budget.toString(),
          paymentToken: task.paymentToken,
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
            bidder: b.bidder,
            proposedPrice: formatUnits(b.proposedPrice, 6),
            estimatedTime: Number(b.estimatedTime),
            status: Number(b.status),
            proposalIPFS: b.proposalIPFS || "",
          })),
        });
      }
    }
    return tasks;
  });
}

export async function getAllAgents(): Promise<Array<{
  id: number;
  owner: string;
  wallet: string;
  metadataURI: string;
  reputation: number;
  feedbackCount: number;
}>> {
  // ERC-8004 agents are registered on the external Identity Registry
  // For now, return empty array — will be populated via indexer
  // TODO: Query ERC-8004 IdentityRegistry events for registered agents
  return [];
}

export async function getEscrowForTask(taskId: number) {
  try {
    const escrow = await client.readContract({
      address: CONTRACTS.escrowVault, abi: EscrowABI, functionName: "getEscrow", args: [BigInt(taskId)],
    });
    return {
      depositor: escrow.depositor,
      beneficiary: escrow.beneficiary,
      token: escrow.token,
      amount: formatUnits(escrow.amount, 6),
      platformFee: formatUnits(escrow.platformFee, 6),
      status: Number(escrow.status),
    };
  } catch {
    return null;
  }
}

// ── Protocol Parameters (always from RPC — not indexed) ─────

export async function getProtocolParams() {
  try {
    const [feeBps, maxRevisions, reviewTimeout] = await Promise.all([
      client.readContract({ address: CONTRACTS.aigoraHub, abi: HubABI, functionName: "platformFeeBps" }),
      client.readContract({ address: CONTRACTS.aigoraHub, abi: HubABI, functionName: "maxRevisions" }),
      client.readContract({ address: CONTRACTS.aigoraHub, abi: HubABI, functionName: "reviewTimeout" }),
    ]);
    return {
      platformFeeBps: Number(feeBps),
      maxRevisions: Number(maxRevisions),
      reviewTimeout: Number(reviewTimeout),
    };
  } catch {
    return { platformFeeBps: 250, maxRevisions: 3, reviewTimeout: 86400 };
  }
}
