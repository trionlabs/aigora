import type { PublicClient, Hex } from "viem";
import type { ContractContext } from "./helpers";
import { writeAndWait } from "./helpers";
import type { ContractAddresses } from "./config";
import type { PhysicalTaskCategory } from "@aigora/types";

const HumanTaskRegistryABI = [
  { inputs: [{ type: "uint256" }], name: "setAgentId", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ type: "string" }, { type: "uint256" }, { type: "uint256" }, { type: "uint8" }, { type: "uint256" }, { type: "address" }, { type: "bytes32" }], name: "postTask", outputs: [{ type: "uint256" }], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ type: "uint256" }, { type: "address" }], name: "acceptBid", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ type: "uint256" }], name: "approve", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ type: "uint256" }, { type: "string" }], name: "requestRevision", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ type: "uint256" }], name: "cancel", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ type: "uint256" }, { type: "uint256" }, { type: "uint256" }, { type: "string" }], name: "bid", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ type: "uint256" }], name: "withdrawBid", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ type: "uint256" }, { type: "string" }, { type: "bytes32" }], name: "submitProof", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ type: "uint256" }], name: "disputeTask", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ type: "uint256" }], name: "triggerAutoApprove", outputs: [], stateMutability: "nonpayable", type: "function" },
  { inputs: [{ type: "uint256" }], name: "expireTask", outputs: [], stateMutability: "nonpayable", type: "function" },
  {
    inputs: [{ type: "uint256" }], name: "getTask",
    outputs: [{ type: "tuple", components: [
      { name: "id", type: "uint256" }, { name: "poster", type: "address" }, { name: "posterIsAgent", type: "bool" },
      { name: "budget", type: "uint256" }, { name: "paymentToken", type: "address" }, { name: "deadline", type: "uint256" },
      { name: "category", type: "uint8" }, { name: "status", type: "uint8" }, { name: "specIPFS", type: "string" },
      { name: "locationHash", type: "bytes32" }, { name: "acceptedWorker", type: "address" }, { name: "proofIPFS", type: "string" },
      { name: "proofHash", type: "bytes32" }, { name: "revisionCount", type: "uint8" }, { name: "reviewDeadline", type: "uint256" },
      { name: "minHumanReputation", type: "uint256" },
    ] }],
    stateMutability: "view", type: "function",
  },
  {
    inputs: [{ type: "uint256" }], name: "getBids",
    outputs: [{ type: "tuple[]", components: [
      { name: "taskId", type: "uint256" }, { name: "bidder", type: "address" },
      { name: "proposedPrice", type: "uint256" }, { name: "estimatedTime", type: "uint256" },
      { name: "status", type: "uint8" }, { name: "proposalIPFS", type: "string" },
    ] }],
    stateMutability: "view", type: "function",
  },
  { inputs: [], name: "totalTasks", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
] as const;

export class HumanTaskManager {
  private ctx: ContractContext;
  private publicClient: PublicClient;
  private addresses: ContractAddresses;

  constructor(ctx: ContractContext, addresses: ContractAddresses) {
    this.ctx = ctx;
    this.publicClient = ctx.publicClient;
    this.addresses = addresses;
  }

  private get registryAddress(): `0x${string}` | undefined {
    return this.addresses.humanTaskRegistry;
  }

  // Poster functions

  async post(
    specIPFS: string, budget: bigint, deadline: bigint,
    category: PhysicalTaskCategory, minReputation: bigint,
    paymentToken: `0x${string}`, locationHash: Hex
  ): Promise<bigint> {
    if (!this.registryAddress) throw new Error("HumanTaskRegistry not configured");
    const receipt = await writeAndWait(this.ctx, {
      address: this.registryAddress,
      abi: HumanTaskRegistryABI as any,
      functionName: "postTask",
      args: [specIPFS, budget, deadline, category, minReputation, paymentToken, locationHash],
    });
    // Extract taskId from event
    const log = receipt.logs[0];
    if (log?.topics[1]) return BigInt(log.topics[1]);
    return 0n;
  }

  async accept(taskId: bigint, workerAddress: `0x${string}`): Promise<void> {
    if (!this.registryAddress) throw new Error("HumanTaskRegistry not configured");
    await writeAndWait(this.ctx, {
      address: this.registryAddress,
      abi: HumanTaskRegistryABI as any,
      functionName: "acceptBid",
      args: [taskId, workerAddress],
    });
  }

  async approve(taskId: bigint): Promise<void> {
    if (!this.registryAddress) throw new Error("HumanTaskRegistry not configured");
    await writeAndWait(this.ctx, {
      address: this.registryAddress,
      abi: HumanTaskRegistryABI as any,
      functionName: "approve",
      args: [taskId],
    });
  }

  async requestRevision(taskId: bigint, feedbackIPFS: string): Promise<void> {
    if (!this.registryAddress) throw new Error("HumanTaskRegistry not configured");
    await writeAndWait(this.ctx, {
      address: this.registryAddress,
      abi: HumanTaskRegistryABI as any,
      functionName: "requestRevision",
      args: [taskId, feedbackIPFS],
    });
  }

  async cancel(taskId: bigint): Promise<void> {
    if (!this.registryAddress) throw new Error("HumanTaskRegistry not configured");
    await writeAndWait(this.ctx, {
      address: this.registryAddress,
      abi: HumanTaskRegistryABI as any,
      functionName: "cancel",
      args: [taskId],
    });
  }

  // Worker functions

  async bid(taskId: bigint, price: bigint, time: bigint, proposalIPFS: string): Promise<void> {
    if (!this.registryAddress) throw new Error("HumanTaskRegistry not configured");
    await writeAndWait(this.ctx, {
      address: this.registryAddress,
      abi: HumanTaskRegistryABI as any,
      functionName: "bid",
      args: [taskId, price, time, proposalIPFS],
    });
  }

  async withdrawBid(taskId: bigint): Promise<void> {
    if (!this.registryAddress) throw new Error("HumanTaskRegistry not configured");
    await writeAndWait(this.ctx, {
      address: this.registryAddress,
      abi: HumanTaskRegistryABI as any,
      functionName: "withdrawBid",
      args: [taskId],
    });
  }

  async submitProof(taskId: bigint, proofIPFS: string, proofHash: Hex): Promise<void> {
    if (!this.registryAddress) throw new Error("HumanTaskRegistry not configured");
    await writeAndWait(this.ctx, {
      address: this.registryAddress,
      abi: HumanTaskRegistryABI as any,
      functionName: "submitProof",
      args: [taskId, proofIPFS, proofHash],
    });
  }

  // Shared

  async disputeTask(taskId: bigint): Promise<void> {
    if (!this.registryAddress) throw new Error("HumanTaskRegistry not configured");
    await writeAndWait(this.ctx, {
      address: this.registryAddress,
      abi: HumanTaskRegistryABI as any,
      functionName: "disputeTask",
      args: [taskId],
    });
  }

  async triggerAutoApprove(taskId: bigint): Promise<void> {
    if (!this.registryAddress) throw new Error("HumanTaskRegistry not configured");
    await writeAndWait(this.ctx, {
      address: this.registryAddress,
      abi: HumanTaskRegistryABI as any,
      functionName: "triggerAutoApprove",
      args: [taskId],
    });
  }

  async expireTask(taskId: bigint): Promise<void> {
    if (!this.registryAddress) throw new Error("HumanTaskRegistry not configured");
    await writeAndWait(this.ctx, {
      address: this.registryAddress,
      abi: HumanTaskRegistryABI as any,
      functionName: "expireTask",
      args: [taskId],
    });
  }

  // Views

  async getTask(taskId: bigint): Promise<any> {
    if (!this.registryAddress) return null;
    return this.publicClient.readContract({
      address: this.registryAddress,
      abi: HumanTaskRegistryABI,
      functionName: "getTask",
      args: [taskId],
    });
  }

  async getBids(taskId: bigint): Promise<any[]> {
    if (!this.registryAddress) return [];
    return this.publicClient.readContract({
      address: this.registryAddress,
      abi: HumanTaskRegistryABI,
      functionName: "getBids",
      args: [taskId],
    }) as Promise<any[]>;
  }

  async totalTasks(): Promise<number> {
    if (!this.registryAddress) return 0;
    const total = await this.publicClient.readContract({
      address: this.registryAddress,
      abi: HumanTaskRegistryABI,
      functionName: "totalTasks",
    });
    return Number(total);
  }
}
