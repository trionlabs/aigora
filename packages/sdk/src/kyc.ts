import type { PublicClient } from "viem";
import type { ContractContext } from "./helpers";
import type { ContractAddresses } from "./config";
import { SELF_ADDRESSES } from "./config";
import type { KYCAttestation, KYCVerificationSession, SelfAgentInfo } from "@aigora/types";
import { KYCLevel } from "@aigora/types";

// Self Agent Registry ABI (deployed on Celo Sepolia)
const SelfAgentRegistryABI = [
  {
    inputs: [{ name: "agentKey", type: "bytes32" }],
    name: "isVerifiedAgent",
    outputs: [{ type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "agentKey", type: "bytes32" }],
    name: "getAgentId",
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "agentId", type: "uint256" }],
    name: "hasHumanProof",
    outputs: [{ type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "agentId", type: "uint256" }],
    name: "isProofFresh",
    outputs: [{ type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "nullifier", type: "uint256" }],
    name: "getAgentCountForHuman",
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "agentIdA", type: "uint256" }, { name: "agentIdB", type: "uint256" }],
    name: "sameHuman",
    outputs: [{ type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
] as const;

const SELF_API_BASE = "https://app.ai.self.xyz/api/agent";

export class KYCManager {
  private ctx: ContractContext;
  private publicClient: PublicClient;
  private addresses: ContractAddresses;
  private network: "testnet" | "mainnet";

  constructor(ctx: ContractContext, addresses: ContractAddresses) {
    this.ctx = ctx;
    this.publicClient = ctx.publicClient;
    this.addresses = addresses;
    this.network = ctx.chain.id === 11142220 ? "testnet" : "mainnet";
  }

  private get registryAddress(): `0x${string}` {
    return this.network === "testnet"
      ? SELF_ADDRESSES.celoSepolia.agentRegistry
      : SELF_ADDRESSES.celoMainnet.agentRegistry;
  }

  // Start a Self Agent ID verification session via REST API
  async requestVerification(options: {
    agentName: string;
    humanAddress: `0x${string}`;
    level?: KYCLevel;
  }): Promise<KYCVerificationSession> {
    const level = options.level ?? KYCLevel.Standard;

    const disclosures: Record<string, unknown> = {};
    if (level >= KYCLevel.Standard) {
      disclosures.minimumAge = 18;
      disclosures.ofac = true;
    }
    if (level >= KYCLevel.Enhanced) {
      disclosures.nationality = true;
    }

    const res = await fetch(`${SELF_API_BASE}/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "linked",
        network: this.network,
        humanAddress: options.humanAddress,
        disclosures,
        agentName: options.agentName,
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Self registration failed (${res.status}): ${text}`);
    }

    const data = await res.json();
    const now = Date.now();

    return {
      sessionToken: data.sessionToken,
      deepLink: data.deepLink,
      status: "pending",
      createdAt: now,
      expiresAt: now + 30 * 60 * 1000, // 30 min TTL
    };
  }

  // Poll Self API for verification completion
  // Returns the new rotated session token (must be used for subsequent polls)
  async checkSessionStatus(sessionToken: string): Promise<{
    status: KYCVerificationSession["status"];
    sessionToken: string | null;
    agentId: number | null;
  }> {
    const res = await fetch(`${SELF_API_BASE}/register/status`, {
      headers: { Authorization: `Bearer ${sessionToken}` },
    });

    if (res.status === 410) return { status: "expired", sessionToken: null, agentId: null };
    if (!res.ok) return { status: "failed", sessionToken: null, agentId: null };

    const data = await res.json();
    // Self API uses "stage" field: qr-ready | proof-received | pending | completed | failed
    let status: KYCVerificationSession["status"] = "pending";
    if (data.stage === "completed") status = "verified";
    else if (data.stage === "failed") status = "failed";

    return {
      status,
      sessionToken: data.sessionToken ?? null, // rotated token
      agentId: data.agentId ?? null,
    };
  }

  // Check if an agent is verified on Self's on-chain registry
  async isVerifiedOnChain(agentKey: `0x${string}`): Promise<boolean> {
    try {
      return await this.publicClient.readContract({
        address: this.registryAddress,
        abi: SelfAgentRegistryABI,
        functionName: "isVerifiedAgent",
        args: [agentKey],
      });
    } catch {
      return false;
    }
  }

  // Get Self Agent ID from agent key
  async getAgentId(agentKey: `0x${string}`): Promise<bigint> {
    return this.publicClient.readContract({
      address: this.registryAddress,
      abi: SelfAgentRegistryABI,
      functionName: "getAgentId",
      args: [agentKey],
    });
  }

  // Check if agent has valid human proof
  async hasHumanProof(agentId: bigint): Promise<boolean> {
    try {
      return await this.publicClient.readContract({
        address: this.registryAddress,
        abi: SelfAgentRegistryABI,
        functionName: "hasHumanProof",
        args: [agentId],
      });
    } catch {
      return false;
    }
  }

  // Check if agent's proof is still fresh
  async isProofFresh(agentId: bigint): Promise<boolean> {
    try {
      return await this.publicClient.readContract({
        address: this.registryAddress,
        abi: SelfAgentRegistryABI,
        functionName: "isProofFresh",
        args: [agentId],
      });
    } catch {
      return false;
    }
  }

  // Sybil check: how many agents does this human control?
  async getAgentCountForHuman(nullifier: bigint): Promise<number> {
    const count = await this.publicClient.readContract({
      address: this.registryAddress,
      abi: SelfAgentRegistryABI,
      functionName: "getAgentCountForHuman",
      args: [nullifier],
    });
    return Number(count);
  }

  // Check if two agents are controlled by the same human
  async sameHuman(agentIdA: bigint, agentIdB: bigint): Promise<boolean> {
    return this.publicClient.readContract({
      address: this.registryAddress,
      abi: SelfAgentRegistryABI,
      functionName: "sameHuman",
      args: [agentIdA, agentIdB],
    });
  }

  // Verify agent via Self REST API (convenience wrapper)
  async verifyAgent(chainId: number, agentId: bigint): Promise<{
    verified: boolean;
    hasProof: boolean;
    proofFresh: boolean;
  }> {
    const res = await fetch(`${SELF_API_BASE}/verify/${chainId}/${agentId}`);
    if (!res.ok) return { verified: false, hasProof: false, proofFresh: false };
    const data = await res.json();
    return {
      verified: data.verified ?? false,
      hasProof: data.hasHumanProof ?? false,
      proofFresh: data.isProofFresh ?? false,
    };
  }

  // Get full agent info from Self REST API
  async getAgentInfo(chainId: number, agentId: bigint): Promise<SelfAgentInfo | null> {
    const res = await fetch(`${SELF_API_BASE}/info/${chainId}/${agentId}`);
    if (!res.ok) return null;
    const data = await res.json();
    return {
      agentId: BigInt(data.agentId ?? agentId),
      verified: data.verified ?? false,
      hasHumanProof: data.hasHumanProof ?? false,
      proofFresh: data.isProofFresh ?? false,
      agentKey: data.agentKey ?? "",
    };
  }

  // Combined attestation check: on-chain registry + REST API
  async getAttestation(agentId: bigint): Promise<KYCAttestation> {
    const chainId = this.ctx.chain.id;

    const [hasProof, proofFresh, apiResult] = await Promise.all([
      this.hasHumanProof(agentId),
      this.isProofFresh(agentId),
      this.verifyAgent(chainId, agentId),
    ]);

    const verified = hasProof && proofFresh && apiResult.verified;

    let level = KYCLevel.None;
    if (verified) level = KYCLevel.Basic;
    if (verified && apiResult.hasProof) level = KYCLevel.Standard;

    return {
      level,
      verified,
      verifiedAt: 0, // not available from registry directly
      nullifier: "",  // not exposed via REST API
      olderThan: 0,
      ofacCleared: verified, // standard verification includes OFAC
      agentCount: 0,
    };
  }
}
