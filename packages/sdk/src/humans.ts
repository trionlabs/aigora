import type { PublicClient } from "viem";
import type { ContractContext, } from "./helpers";
import { writeAndWait } from "./helpers";
import type { ContractAddresses } from "./config";
import type { HumanProfile } from "@aigora/types";

const HumanRegistryABI = [
  { inputs: [], name: "register", outputs: [{ type: "uint256" }], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ name: "human", type: "address" }], name: "isRegistered", outputs: [{ type: "bool" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "human", type: "address" }], name: "getHumanId", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "humanId", type: "uint256" }], name: "getBadges", outputs: [{ type: "tuple[]", components: [{ name: "key", type: "string" }, { name: "value", type: "string" }, { name: "earnedAt", type: "uint256" }] }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "humanId", type: "uint256" }, { name: "key", type: "string" }], name: "hasBadgeByKey", outputs: [{ type: "bool" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "humanId", type: "uint256" }], name: "tasksCompleted", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
  { inputs: [], name: "totalHumans", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
] as const;

export class HumanManager {
  private ctx: ContractContext;
  private publicClient: PublicClient;
  private addresses: ContractAddresses;

  constructor(ctx: ContractContext, addresses: ContractAddresses) {
    this.ctx = ctx;
    this.publicClient = ctx.publicClient;
    this.addresses = addresses;
  }

  private get registryAddress(): `0x${string}` | undefined {
    return this.addresses.humanRegistry;
  }

  async register(): Promise<bigint> {
    if (!this.registryAddress) throw new Error("HumanRegistry not configured");
    const receipt = await writeAndWait(this.ctx, {
      address: this.registryAddress,
      abi: HumanRegistryABI as any,
      functionName: "register",
    });
    const transferLog = receipt.logs.find((log) => log.topics.length === 4);
    if (transferLog?.topics[3]) return BigInt(transferLog.topics[3]);
    return 0n;
  }

  async isRegistered(address: `0x${string}`): Promise<boolean> {
    if (!this.registryAddress) return false;
    return this.publicClient.readContract({
      address: this.registryAddress,
      abi: HumanRegistryABI,
      functionName: "isRegistered",
      args: [address],
    });
  }

  async getHumanId(address: `0x${string}`): Promise<bigint> {
    if (!this.registryAddress) return 0n;
    return this.publicClient.readContract({
      address: this.registryAddress,
      abi: HumanRegistryABI,
      functionName: "getHumanId",
      args: [address],
    }) as Promise<bigint>;
  }

  async getBadges(humanId: bigint): Promise<Array<{ key: string; value: string; earnedAt: number }>> {
    if (!this.registryAddress) return [];
    const badges = await this.publicClient.readContract({
      address: this.registryAddress,
      abi: HumanRegistryABI,
      functionName: "getBadges",
      args: [humanId],
    }) as any[];
    return badges.map((b: any) => ({
      key: b.key,
      value: b.value,
      earnedAt: Number(b.earnedAt),
    }));
  }

  async getProfile(address: `0x${string}`): Promise<HumanProfile | null> {
    if (!this.registryAddress) return null;
    const humanId = await this.getHumanId(address);
    if (humanId === 0n) return null;
    const [badges, completed] = await Promise.all([
      this.getBadges(humanId),
      this.publicClient.readContract({
        address: this.registryAddress!,
        abi: HumanRegistryABI,
        functionName: "tasksCompleted",
        args: [humanId],
      }) as Promise<bigint>,
    ]);
    return {
      humanId: Number(humanId),
      address,
      selfVerified: true,
      badges,
      tasksCompleted: Number(completed),
    };
  }

  async totalHumans(): Promise<number> {
    if (!this.registryAddress) return 0;
    const total = await this.publicClient.readContract({
      address: this.registryAddress,
      abi: HumanRegistryABI,
      functionName: "totalHumans",
    });
    return Number(total);
  }
}
