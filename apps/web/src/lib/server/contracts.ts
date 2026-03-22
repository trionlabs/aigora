import { createPublicClient, http, formatUnits, type Hex } from "viem";
import { celoSepolia } from "viem/chains";
import { CONTRACTS, USDC_ADDRESS, KYC_GATEWAY, HUMAN_CONTRACTS } from "$lib/addresses";

export { CONTRACTS, USDC_ADDRESS, HUMAN_CONTRACTS };

const client = createPublicClient({
  chain: celoSepolia,
  transport: http(celoSepolia.rpcUrls.default.http[0]),
});

export { client };

// ── ABIs (only what's still needed) ─────────────────────────

const HubABI = [
  { inputs: [], name: "platformFeeBps", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "maxRevisions", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "reviewTimeout", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
] as const;

// ERC-8004 Reputation Registry ABI
const ReputationRegistryABI = [
  { inputs: [{ name: "agentId", type: "uint256" }], name: "getClients", outputs: [{ name: "", type: "address[]" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "agentId", type: "uint256" }, { name: "clientAddresses", type: "address[]" }, { name: "tag1", type: "string" }, { name: "tag2", type: "string" }], name: "getSummary", outputs: [{ name: "count", type: "uint64" }, { name: "summaryValue", type: "int128" }, { name: "summaryValueDecimals", type: "uint8" }], stateMutability: "view", type: "function" },
] as const;

const IdentityLookupABI = [
  { inputs: [{ name: "owner", type: "address" }], name: "getAgentId", outputs: [{ name: "", type: "uint256" }], stateMutability: "view", type: "function" },
] as const;

const KYCGatewayABI = [
  { inputs: [{ name: "account", type: "address" }], name: "isVerified", outputs: [{ type: "bool" }], stateMutability: "view", type: "function" },
] as const;

const HumanRegistryABI = [
  { inputs: [], name: "totalHumans", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [{ type: "uint256" }], name: "ownerOf", outputs: [{ type: "address" }], stateMutability: "view", type: "function" },
  { inputs: [{ type: "uint256" }], name: "getBadges", outputs: [{ type: "tuple[]", components: [{ name: "key", type: "string" }, { name: "value", type: "string" }, { name: "earnedAt", type: "uint256" }] }], stateMutability: "view", type: "function" },
  { inputs: [{ type: "uint256" }], name: "tasksCompleted", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
] as const;

const HumanTaskRegistryABI = [
  { inputs: [], name: "totalTasks", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  {
    inputs: [{ type: "uint256" }], name: "getTask",
    outputs: [{
      type: "tuple",
      components: [
        { name: "id", type: "uint256" }, { name: "poster", type: "address" }, { name: "posterIsAgent", type: "bool" },
        { name: "budget", type: "uint256" }, { name: "paymentToken", type: "address" }, { name: "deadline", type: "uint256" },
        { name: "category", type: "uint8" }, { name: "status", type: "uint8" }, { name: "specIPFS", type: "string" },
        { name: "locationHash", type: "bytes32" }, { name: "acceptedWorker", type: "address" }, { name: "proofIPFS", type: "string" },
        { name: "proofHash", type: "bytes32" }, { name: "revisionCount", type: "uint8" }, { name: "reviewDeadline", type: "uint256" },
        { name: "minHumanReputation", type: "uint256" },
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
        { name: "status", type: "uint8" }, { name: "proposalIPFS", type: "string" },
      ],
    }],
    stateMutability: "view", type: "function",
  },
] as const;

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

// ── Reputation (on-chain RPC — not reliably in Supabase yet) ─

export async function getReputationBreakdown(address: Hex) {
  const zero = { quality: 0, timeliness: 0, accuracy: 0, overall: 0 };
  try {
    // 1. Resolve address → agentId
    let agentId: bigint;
    try {
      agentId = await client.readContract({
        address: CONTRACTS.identityRegistry,
        abi: IdentityLookupABI,
        functionName: "getAgentId",
        args: [address],
      }) as bigint;
    } catch { return zero; }
    if (!agentId || agentId === 0n) return zero;

    // 2. Get feedback clients
    const clients = await client.readContract({
      address: CONTRACTS.reputationRegistry,
      abi: ReputationRegistryABI,
      functionName: "getClients",
      args: [agentId],
    }) as readonly `0x${string}`[];
    if (!clients || clients.length === 0) return zero;

    // 3. Get aggregated summary
    const [count, summaryValue, decimals] = await client.readContract({
      address: CONTRACTS.reputationRegistry,
      abi: ReputationRegistryABI,
      functionName: "getSummary",
      args: [agentId, [...clients], "", ""],
    }) as readonly [bigint, bigint, number];
    if (Number(count) === 0) return zero;

    const score = Number(summaryValue) / Math.pow(10, decimals);
    const normalized = Math.min(100, Math.max(0, Math.round(score)));
    return { quality: normalized, timeliness: normalized, accuracy: normalized, overall: normalized };
  } catch {
    return zero;
  }
}

// ── KYC ─────────────────────────────────────────────────────

export async function getKYCStatus(ownerAddress: string): Promise<{ verified: boolean }> {
  if (KYC_GATEWAY === "0x0000000000000000000000000000000000000000") {
    return { verified: false };
  }
  try {
    const verified = await client.readContract({
      address: KYC_GATEWAY, abi: KYCGatewayABI, functionName: "isVerified", args: [ownerAddress as Hex],
    });
    return { verified };
  } catch {
    return { verified: false };
  }
}

// ── Human Data Fetchers (on-chain RPC — not in Supabase) ────

const CATEGORY_NAMES = ["Document Pickup", "Storefront Verification", "Package Delivery", "Meeting Attendance", "Inventory Check", "Custom"];
const STATUS_NAMES = ["Open", "In Progress", "Under Review", "Revision", "Completed", "Auto-Approved", "Cancelled", "Expired", "Disputed"];

export async function getAllHumans() {
  try {
    const total = await client.readContract({ address: HUMAN_CONTRACTS.humanRegistry, abi: HumanRegistryABI, functionName: "totalHumans" });
    const ids = Array.from({ length: Number(total) }, (_, i) => BigInt(i + 1));
    const results = await Promise.all(
      ids.map(i => Promise.all([
        client.readContract({ address: HUMAN_CONTRACTS.humanRegistry, abi: HumanRegistryABI, functionName: "ownerOf", args: [i] }),
        client.readContract({ address: HUMAN_CONTRACTS.humanRegistry, abi: HumanRegistryABI, functionName: "getBadges", args: [i] }),
        client.readContract({ address: HUMAN_CONTRACTS.humanRegistry, abi: HumanRegistryABI, functionName: "tasksCompleted", args: [i] }),
      ]))
    );
    return results.map(([owner, badges, completed], idx) => ({
      id: idx + 1, owner,
      badges: (badges as any[]).map((b: any) => ({ key: b.key, value: b.value, earnedAt: Number(b.earnedAt) })),
      tasksCompleted: Number(completed),
    }));
  } catch { return []; }
}

export async function getAllPhysicalTasks() {
  try {
    const total = await client.readContract({ address: HUMAN_CONTRACTS.humanTaskRegistry, abi: HumanTaskRegistryABI, functionName: "totalTasks" });
    const ids = Array.from({ length: Number(total) }, (_, i) => BigInt(i));
    const results = await Promise.all(
      ids.map(i => Promise.all([
        client.readContract({ address: HUMAN_CONTRACTS.humanTaskRegistry, abi: HumanTaskRegistryABI, functionName: "getTask", args: [i] }),
        client.readContract({ address: HUMAN_CONTRACTS.humanTaskRegistry, abi: HumanTaskRegistryABI, functionName: "getBids", args: [i] }),
      ]))
    );
    return results.map(([task, bids]: [any, any]) => ({
      id: Number(task.id), poster: task.poster, posterIsAgent: task.posterIsAgent,
      budget: formatUnits(task.budget, 6), deadline: Number(task.deadline),
      category: Number(task.category), categoryName: CATEGORY_NAMES[Number(task.category)] ?? "Unknown",
      status: Number(task.status), statusName: STATUS_NAMES[Number(task.status)] ?? "Unknown",
      specIPFS: task.specIPFS, acceptedWorker: task.acceptedWorker, proofIPFS: task.proofIPFS,
      revisionCount: Number(task.revisionCount),
      bids: (bids as any[]).map((b: any) => ({
        bidder: b.bidder, proposedPrice: formatUnits(b.proposedPrice, 6),
        estimatedTime: Number(b.estimatedTime), status: Number(b.status),
      })),
    }));
  } catch { return []; }
}

export async function getHumanStats() {
  try {
    const [totalHumans, totalTasks] = await Promise.all([
      client.readContract({ address: HUMAN_CONTRACTS.humanRegistry, abi: HumanRegistryABI, functionName: "totalHumans" }),
      client.readContract({ address: HUMAN_CONTRACTS.humanTaskRegistry, abi: HumanTaskRegistryABI, functionName: "totalTasks" }),
    ]);
    return { totalHumans: Number(totalHumans), totalPhysicalTasks: Number(totalTasks) };
  } catch { return { totalHumans: 0, totalPhysicalTasks: 0 }; }
}
