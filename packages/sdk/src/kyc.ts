import type { PublicClient } from "viem";
import type { ContractContext } from "./helpers";
import type { ContractAddresses } from "./config";
import { writeAndWait } from "./helpers";
import type { KYCAttestation, KYCAttestationV2 } from "@aigora/types";

// KYCGateway ABI - trustlessly bridges Self Protocol's SelfAgentRegistry
const KYCGatewayABI = [
  {
    inputs: [{ name: "selfAgentId", type: "uint256" }],
    name: "linkSelfAgent",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ name: "account", type: "address" }],
    name: "isVerified",
    outputs: [{ type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "account", type: "address" }],
    name: "getAttestation",
    outputs: [{
      type: "tuple",
      components: [
        { name: "verified", type: "bool" },
        { name: "selfAgentId", type: "uint256" },
        { name: "verifiedAt", type: "uint256" },
      ],
    }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "totalVerified",
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
] as const;

// KYCGatewayV2 ABI — Self IdentityVerificationHub V2 integration
const KYCGatewayV2ABI = [
  {
    inputs: [{ name: "account", type: "address" }],
    name: "isVerified",
    outputs: [{ type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "account", type: "address" }],
    name: "getKYCLevel",
    outputs: [{ type: "uint8" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "account", type: "address" }, { name: "required", type: "uint8" }],
    name: "meetsLevel",
    outputs: [{ type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "account", type: "address" }],
    name: "getAttestationV2",
    outputs: [{
      type: "tuple",
      components: [
        { name: "verified", type: "bool" },
        { name: "kycLevel", type: "uint8" },
        { name: "nullifier", type: "uint256" },
        { name: "olderThan", type: "uint256" },
        { name: "ofacClean", type: "bool" },
        { name: "nationality", type: "string" },
        { name: "verifiedAt", type: "uint256" },
      ],
    }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "totalVerified",
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "scope",
    outputs: [{ type: "uint256" }],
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

  private get gatewayAddress(): `0x${string}` | undefined {
    return this.addresses.kycGateway;
  }

  // Step 1: Create Self verification session (returns deep link for QR)
  async requestVerification(options: {
    agentName: string;
    humanAddress: `0x${string}`;
  }): Promise<{ sessionToken: string; deepLink: string }> {
    const res = await fetch(`${SELF_API_BASE}/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "linked",
        network: this.network,
        humanAddress: options.humanAddress,
        disclosures: { minimumAge: 18, ofac: true },
        agentName: options.agentName,
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Self registration failed (${res.status}): ${text}`);
    }

    return res.json();
  }

  // Poll Self API for verification status (token rotates each call)
  async checkSessionStatus(sessionToken: string): Promise<{
    status: "pending" | "verified" | "failed" | "expired";
    sessionToken: string | null;
    agentId: number | null;
  }> {
    const res = await fetch(`${SELF_API_BASE}/register/status`, {
      headers: { Authorization: `Bearer ${sessionToken}` },
    });

    if (res.status === 410) return { status: "expired", sessionToken: null, agentId: null };
    if (!res.ok) return { status: "failed", sessionToken: null, agentId: null };

    const data = await res.json();
    let status: "pending" | "verified" | "failed" | "expired" = "pending";
    if (data.stage === "completed") status = "verified";
    else if (data.stage === "failed") status = "failed";

    return {
      status,
      sessionToken: data.sessionToken ?? null,
      agentId: data.agentId ?? null,
    };
  }

  // Step 2: Link Self Agent ID to wallet on-chain
  // Contract checks: ownerOf(agentId) == msg.sender, hasHumanProof, isProofFresh
  async linkSelfAgent(selfAgentId: bigint): Promise<void> {
    if (!this.gatewayAddress) throw new Error("KYCGateway address not configured");
    await writeAndWait(this.ctx, {
      address: this.gatewayAddress,
      abi: KYCGatewayABI as any,
      functionName: "linkSelfAgent",
      args: [selfAgentId],
    });
  }

  // Check if an address is verified on our KYCGateway
  async isVerified(account: `0x${string}`): Promise<boolean> {
    if (!this.gatewayAddress) return false;
    try {
      return await this.publicClient.readContract({
        address: this.gatewayAddress,
        abi: KYCGatewayABI,
        functionName: "isVerified",
        args: [account],
      });
    } catch {
      return false;
    }
  }

  // Get attestation from KYCGateway
  async getAttestation(account: `0x${string}`): Promise<KYCAttestation> {
    if (!this.gatewayAddress) {
      return { verified: false, selfAgentId: 0, verifiedAt: 0 };
    }
    try {
      const result = await this.publicClient.readContract({
        address: this.gatewayAddress,
        abi: KYCGatewayABI,
        functionName: "getAttestation",
        args: [account],
      }) as { verified: boolean; selfAgentId: bigint; verifiedAt: bigint };

      return {
        verified: result.verified,
        selfAgentId: Number(result.selfAgentId),
        verifiedAt: Number(result.verifiedAt),
      };
    } catch {
      return { verified: false, selfAgentId: 0, verifiedAt: 0 };
    }
  }

  async getTotalVerified(): Promise<number> {
    if (!this.gatewayAddress) return 0;
    const total = await this.publicClient.readContract({
      address: this.gatewayAddress,
      abi: KYCGatewayABI,
      functionName: "totalVerified",
    });
    return Number(total);
  }

  // ── V2 methods (KYCGatewayV2 — granular attributes) ──

  private get v2Address(): `0x${string}` | undefined {
    return this.addresses.kycGatewayV2;
  }

  async getKYCLevel(account: `0x${string}`): Promise<number> {
    if (!this.v2Address) return 0;
    try {
      const level = await this.publicClient.readContract({
        address: this.v2Address,
        abi: KYCGatewayV2ABI,
        functionName: "getKYCLevel",
        args: [account],
      });
      return Number(level);
    } catch {
      return 0;
    }
  }

  async meetsLevel(account: `0x${string}`, required: number): Promise<boolean> {
    if (!this.v2Address) return false;
    try {
      return await this.publicClient.readContract({
        address: this.v2Address,
        abi: KYCGatewayV2ABI,
        functionName: "meetsLevel",
        args: [account, required],
      });
    } catch {
      return false;
    }
  }

  async getAttestationV2(account: `0x${string}`): Promise<KYCAttestationV2> {
    const empty: KYCAttestationV2 = { verified: false, kycLevel: 0, nullifier: "0", olderThan: 0, ofacClean: false, nationality: "", verifiedAt: 0 };
    if (!this.v2Address) return empty;
    try {
      const r = await this.publicClient.readContract({
        address: this.v2Address,
        abi: KYCGatewayV2ABI,
        functionName: "getAttestationV2",
        args: [account],
      }) as { verified: boolean; kycLevel: number; nullifier: bigint; olderThan: bigint; ofacClean: boolean; nationality: string; verifiedAt: bigint };
      return {
        verified: r.verified,
        kycLevel: Number(r.kycLevel),
        nullifier: r.nullifier.toString(),
        olderThan: Number(r.olderThan),
        ofacClean: r.ofacClean,
        nationality: r.nationality,
        verifiedAt: Number(r.verifiedAt),
      };
    } catch {
      return empty;
    }
  }

  async getScope(): Promise<bigint> {
    if (!this.v2Address) return 0n;
    return await this.publicClient.readContract({
      address: this.v2Address,
      abi: KYCGatewayV2ABI,
      functionName: "scope",
    });
  }
}
