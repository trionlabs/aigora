import { createPublicClient, http, type Hex } from "viem";
import { celoSepolia } from "viem/chains";
import { CONTRACTS, USDC_ADDRESS, KYC_GATEWAY } from "$lib/addresses";

export { CONTRACTS, USDC_ADDRESS };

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

