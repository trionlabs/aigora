import type { PublicClient } from "viem";
import { TaskRegistryABI, ERC20ABI } from "./abis";
import type { TaskCategory } from "@aigora/types";
import type { ContractAddresses } from "./config";
import { type ContractContext, writeAndWait } from "./helpers";

export class TaskManager {
  private ctx: ContractContext;
  private publicClient: PublicClient;
  private addresses: ContractAddresses;

  constructor(ctx: ContractContext, addresses: ContractAddresses) {
    this.ctx = ctx;
    this.publicClient = ctx.publicClient;
    this.addresses = addresses;
  }

  async post(
    specIPFS: string,
    budget: bigint,
    deadline: bigint,
    category: TaskCategory,
    minReputation: bigint,
    paymentToken: `0x${string}`
  ): Promise<bigint> {
    await this.approveToken(paymentToken, budget);

    const receipt = await writeAndWait(this.ctx, {
      address: this.addresses.taskRegistry,
      abi: TaskRegistryABI as any,
      functionName: "postTask",
      args: [specIPFS, budget, deadline, category, minReputation, paymentToken],
    });

    const log = receipt.logs.find(
      (l) =>
        l.address.toLowerCase() ===
        this.addresses.taskRegistry.toLowerCase()
    );
    if (log?.topics[1]) return BigInt(log.topics[1]);
    return 0n;
  }

  async bid(
    taskId: bigint,
    proposedPrice: bigint,
    estimatedTime: bigint,
    proposalIPFS: string = ""
  ): Promise<void> {
    await writeAndWait(this.ctx, {
      address: this.addresses.taskRegistry,
      abi: TaskRegistryABI as any,
      functionName: "bid",
      args: [taskId, proposedPrice, estimatedTime, proposalIPFS],
    });
  }

  async withdrawBid(taskId: bigint): Promise<void> {
    await writeAndWait(this.ctx, {
      address: this.addresses.taskRegistry,
      abi: TaskRegistryABI as any,
      functionName: "withdrawBid",
      args: [taskId],
    });
  }

  async accept(taskId: bigint, bidder: `0x${string}`): Promise<void> {
    await writeAndWait(this.ctx, {
      address: this.addresses.taskRegistry,
      abi: TaskRegistryABI as any,
      functionName: "acceptBid",
      args: [taskId, bidder],
    });
  }

  async submitWork(taskId: bigint, deliverableIPFS: string): Promise<void> {
    await writeAndWait(this.ctx, {
      address: this.addresses.taskRegistry,
      abi: TaskRegistryABI as any,
      functionName: "submitWork",
      args: [taskId, deliverableIPFS],
    });
  }

  async approve(taskId: bigint): Promise<void> {
    await writeAndWait(this.ctx, {
      address: this.addresses.taskRegistry,
      abi: TaskRegistryABI as any,
      functionName: "approve",
      args: [taskId],
    });
  }

  async requestRevision(taskId: bigint, feedbackIPFS: string): Promise<void> {
    await writeAndWait(this.ctx, {
      address: this.addresses.taskRegistry,
      abi: TaskRegistryABI as any,
      functionName: "requestRevision",
      args: [taskId, feedbackIPFS],
    });
  }

  async triggerAutoApprove(taskId: bigint): Promise<void> {
    await writeAndWait(this.ctx, {
      address: this.addresses.taskRegistry,
      abi: TaskRegistryABI as any,
      functionName: "triggerAutoApprove",
      args: [taskId],
    });
  }

  async cancel(taskId: bigint): Promise<void> {
    await writeAndWait(this.ctx, {
      address: this.addresses.taskRegistry,
      abi: TaskRegistryABI as any,
      functionName: "cancel",
      args: [taskId],
    });
  }

  async expireTask(taskId: bigint): Promise<void> {
    await writeAndWait(this.ctx, {
      address: this.addresses.taskRegistry,
      abi: TaskRegistryABI as any,
      functionName: "expireTask",
      args: [taskId],
    });
  }

  async disputeTask(taskId: bigint): Promise<void> {
    await writeAndWait(this.ctx, {
      address: this.addresses.taskRegistry,
      abi: TaskRegistryABI as any,
      functionName: "disputeTask",
      args: [taskId],
    });
  }

  async getTask(taskId: bigint) {
    return this.publicClient.readContract({
      address: this.addresses.taskRegistry,
      abi: TaskRegistryABI,
      functionName: "getTask",
      args: [taskId],
    });
  }

  async getBids(taskId: bigint) {
    return this.publicClient.readContract({
      address: this.addresses.taskRegistry,
      abi: TaskRegistryABI,
      functionName: "getBids",
      args: [taskId],
    });
  }

  async totalTasks(): Promise<bigint> {
    return this.publicClient.readContract({
      address: this.addresses.taskRegistry,
      abi: TaskRegistryABI,
      functionName: "totalTasks",
    }) as Promise<bigint>;
  }

  private async approveToken(token: `0x${string}`, amount: bigint): Promise<void> {
    await writeAndWait(this.ctx, {
      address: token,
      abi: ERC20ABI as any,
      functionName: "approve",
      args: [this.addresses.taskRegistry, amount],
    });
  }
}
