import { createPublicClient, http, zeroAddress, type Hex } from "viem";
import { CONTRACTS, USDC_ADDRESS, KYC_GATEWAY, KYC_GATEWAY_V2, CHAIN } from "$lib/network";
import { KYC_GATEWAY_V2_ABI, IDENTITY_LOOKUP_ABI, REPUTATION_REGISTRY_ABI, DEFAULT_PLATFORM_FEE_BPS, DEFAULT_MAX_REVISIONS, DEFAULT_REVIEW_TIMEOUT } from "$lib/constants";

export { CONTRACTS, USDC_ADDRESS };

const client = createPublicClient({
  chain: CHAIN,
  transport: http(CHAIN.rpcUrls.default.http[0]),
});

export { client };

// ── ABIs (only what's not in constants.ts) ──────────────────

const HubABI = [
  { inputs: [], name: "platformFeeBps", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "maxRevisions", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "reviewTimeout", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
] as const;

const KYCGatewayABI = [
  { inputs: [{ name: "account", type: "address" }], name: "isVerified", outputs: [{ type: "bool" }], stateMutability: "view", type: "function" },
] as const;


// ── Protocol Parameters (cached 10min — rarely changes) ─────

const PARAMS_TTL = 10 * 60 * 1000;
let _paramsCache: { data: ReturnType<typeof _fetchProtocolParams> extends Promise<infer T> ? T : never; ts: number } | null = null;

async function _fetchProtocolParams() {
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
}

export async function getProtocolParams() {
  if (_paramsCache && Date.now() - _paramsCache.ts < PARAMS_TTL) return _paramsCache.data;
  try {
    const data = await _fetchProtocolParams();
    _paramsCache = { data, ts: Date.now() };
    return data;
  } catch {
    return _paramsCache?.data ?? { platformFeeBps: DEFAULT_PLATFORM_FEE_BPS, maxRevisions: DEFAULT_MAX_REVISIONS, reviewTimeout: DEFAULT_REVIEW_TIMEOUT };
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
        abi: IDENTITY_LOOKUP_ABI,
        functionName: "getAgentId",
        args: [address],
      }) as bigint;
    } catch { return zero; }
    if (!agentId || agentId === 0n) return zero;

    // 2. Get feedback clients
    const clients = await client.readContract({
      address: CONTRACTS.reputationRegistry,
      abi: REPUTATION_REGISTRY_ABI,
      functionName: "getClients",
      args: [agentId],
    }) as readonly `0x${string}`[];
    if (!clients || clients.length === 0) return zero;

    // 3. Get aggregated summary
    const [count, summaryValue, decimals] = await client.readContract({
      address: CONTRACTS.reputationRegistry,
      abi: REPUTATION_REGISTRY_ABI,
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

export async function getKYCStatus(ownerAddress: string): Promise<{ verified: boolean; kycLevel: number }> {
  // Try V2 first (granular attributes)
  if (KYC_GATEWAY_V2 !== zeroAddress) {
    try {
      const level = Number(await client.readContract({
        address: KYC_GATEWAY_V2, abi: KYC_GATEWAY_V2_ABI, functionName: "getKYCLevel", args: [ownerAddress as Hex],
      }));
      if (level > 0) {
        return { verified: true, kycLevel: level };
      }
    } catch { /* V2 not available or address not found */ }
  }

  // Fall back to V1
  if (KYC_GATEWAY !== zeroAddress) {
    try {
      const verified = await client.readContract({
        address: KYC_GATEWAY, abi: KYCGatewayABI, functionName: "isVerified", args: [ownerAddress as Hex],
      }) as boolean;
      return { verified, kycLevel: verified ? 1 : 0 };
    } catch { /* V1 not available */ }
  }

  return { verified: false, kycLevel: 0 };
}

