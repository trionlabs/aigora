import type { PublicClient } from "viem";
import type { ContractContext } from "./helpers";
import type { ContractAddresses } from "./config";
import type { KYCAttestation, KYCVerificationSession } from "@aigora/types";
import { KYCLevel } from "@aigora/types";

// KYCGateway ABI (our deployed contract extending SelfVerificationRoot)
const KYCGatewayABI = [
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
        { name: "verifiedAt", type: "uint256" },
        { name: "nullifier", type: "uint256" },
        { name: "olderThan", type: "uint256" },
        { name: "ofacCleared", type: "bool" },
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
    name: "getScope",
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "verificationConfigId",
    outputs: [{ type: "bytes32" }],
    stateMutability: "view",
    type: "function",
  },
] as const;

const SELF_VERIFICATION_ENDPOINT = "https://app.ai.self.xyz/api/verify";

export class KYCManager {
  private publicClient: PublicClient;
  private addresses: ContractAddresses;

  constructor(ctx: ContractContext, addresses: ContractAddresses) {
    this.publicClient = ctx.publicClient;
    this.addresses = addresses;
  }

  private get gatewayAddress(): `0x${string}` | undefined {
    return this.addresses.kycGateway;
  }

  // Check if an address is KYC verified on our KYCGateway contract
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

  // Get full attestation from our KYCGateway contract
  async getAttestation(account: `0x${string}`): Promise<KYCAttestation> {
    if (!this.gatewayAddress) {
      return { level: KYCLevel.None, verified: false, verifiedAt: 0, nullifier: "", olderThan: 0, ofacCleared: false, agentCount: 0 };
    }

    try {
      const result = await this.publicClient.readContract({
        address: this.gatewayAddress,
        abi: KYCGatewayABI,
        functionName: "getAttestation",
        args: [account],
      }) as { verified: boolean; verifiedAt: bigint; nullifier: bigint; olderThan: bigint; ofacCleared: boolean };

      let level = KYCLevel.None;
      if (result.verified) level = KYCLevel.Basic;
      if (result.verified && result.olderThan >= 18n && result.ofacCleared) level = KYCLevel.Standard;

      return {
        level,
        verified: result.verified,
        verifiedAt: Number(result.verifiedAt),
        nullifier: result.nullifier.toString(),
        olderThan: Number(result.olderThan),
        ofacCleared: result.ofacCleared,
        agentCount: 0,
      };
    } catch {
      return { level: KYCLevel.None, verified: false, verifiedAt: 0, nullifier: "", olderThan: 0, ofacCleared: false, agentCount: 0 };
    }
  }

  // Get the contract's scope (needed for frontend QR generation)
  async getScope(): Promise<bigint> {
    if (!this.gatewayAddress) return 0n;
    return this.publicClient.readContract({
      address: this.gatewayAddress,
      abi: KYCGatewayABI,
      functionName: "getScope",
    });
  }

  // Get the verification config ID (needed for frontend QR generation)
  async getConfigId(): Promise<string> {
    if (!this.gatewayAddress) return "";
    const id = await this.publicClient.readContract({
      address: this.gatewayAddress,
      abi: KYCGatewayABI,
      functionName: "verificationConfigId",
    });
    return id as string;
  }

  // Get total number of verified addresses
  async getTotalVerified(): Promise<number> {
    if (!this.gatewayAddress) return 0;
    const total = await this.publicClient.readContract({
      address: this.gatewayAddress,
      abi: KYCGatewayABI,
      functionName: "totalVerified",
    });
    return Number(total);
  }

  // Build the Self app verification parameters for QR code generation
  // The Self app will submit the ZK proof to our KYCGateway contract
  getVerificationParams(userAddress: `0x${string}`): {
    contractAddress: string;
    scope: string;
    endpoint: string;
    userId: string;
    userIdType: string;
    disclosures: Record<string, unknown>;
  } | null {
    if (!this.gatewayAddress) return null;
    return {
      contractAddress: this.gatewayAddress,
      scope: "aigora-kyc-v1",
      endpoint: SELF_VERIFICATION_ENDPOINT,
      userId: userAddress,
      userIdType: "hex",
      disclosures: {
        minimumAge: { enabled: true, value: "18" },
        ofac: true,
      },
    };
  }
}
