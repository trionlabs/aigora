import type { PublicClient } from "viem";
import { ReputationManagerABI } from "./abis";
import type { ContractAddresses } from "./config";
import { type ContractContext, writeAndWait } from "./helpers";

export class ReputationManager {
  private ctx: ContractContext;
  private publicClient: PublicClient;
  private addresses: ContractAddresses;

  constructor(ctx: ContractContext, addresses: ContractAddresses) {
    this.ctx = ctx;
    this.publicClient = ctx.publicClient;
    this.addresses = addresses;
  }

  async giveFeedback(
    agent: `0x${string}`,
    quality: number,
    timeliness: number,
    accuracy: number,
    proofIPFS: string
  ): Promise<void> {
    await writeAndWait(this.ctx, {
      address: this.addresses.reputationManager,
      abi: ReputationManagerABI as any,
      functionName: "giveFeedback",
      args: [agent, BigInt(quality), BigInt(timeliness), BigInt(accuracy), proofIPFS],
    });
  }

  async getReputation(agent: `0x${string}`): Promise<bigint> {
    return this.publicClient.readContract({
      address: this.addresses.reputationManager,
      abi: ReputationManagerABI,
      functionName: "getReputation",
      args: [agent],
    }) as Promise<bigint>;
  }

  async meetsThreshold(agent: `0x${string}`, minScore: bigint): Promise<boolean> {
    return this.publicClient.readContract({
      address: this.addresses.reputationManager,
      abi: ReputationManagerABI,
      functionName: "meetsThreshold",
      args: [agent, minScore],
    }) as Promise<boolean>;
  }

  async getFeedbackCount(agent: `0x${string}`): Promise<bigint> {
    return this.publicClient.readContract({
      address: this.addresses.reputationManager,
      abi: ReputationManagerABI,
      functionName: "getFeedbackCount",
      args: [agent],
    }) as Promise<bigint>;
  }
}
