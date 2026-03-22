import type { PublicClient } from "viem";
import { keccak256, toBytes } from "viem";
import { ReputationRegistryABI } from "./abis";
import type { ContractAddresses } from "./config";
import { type ContractContext, writeAndWait } from "./helpers";

export interface FeedbackOptions {
  agentId: bigint;
  value: bigint;
  tag?: string;
  subTag?: string;
  endpoint?: string;
  feedbackURI?: string;
  feedbackContent?: string;
}

export interface FeedbackEntry {
  value: bigint;
  valueDecimals: number;
  tag1: string;
  tag2: string;
  isRevoked: boolean;
}

export interface ReputationSummary {
  count: number;
  value: bigint;
  decimals: number;
}

export class ReputationManager {
  private ctx: ContractContext;
  private publicClient: PublicClient;
  private addresses: ContractAddresses;

  constructor(ctx: ContractContext, addresses: ContractAddresses) {
    this.ctx = ctx;
    this.publicClient = ctx.publicClient;
    this.addresses = addresses;
  }

  async giveFeedback(options: FeedbackOptions): Promise<void> {
    const feedbackHash = options.feedbackContent
      ? keccak256(toBytes(options.feedbackContent))
      : ("0x" + "0".repeat(64)) as `0x${string}`;

    await writeAndWait(this.ctx, {
      address: this.addresses.reputationRegistry,
      abi: ReputationRegistryABI as any,
      functionName: "giveFeedback",
      args: [
        options.agentId,
        options.value,
        0, // valueDecimals
        options.tag || "starred",
        options.subTag || "",
        options.endpoint || "",
        options.feedbackURI || "",
        feedbackHash,
      ],
    });
  }

  async revokeFeedback(agentId: bigint, feedbackIndex: bigint): Promise<void> {
    await writeAndWait(this.ctx, {
      address: this.addresses.reputationRegistry,
      abi: ReputationRegistryABI as any,
      functionName: "revokeFeedback",
      args: [agentId, feedbackIndex],
    });
  }

  async appendResponse(
    agentId: bigint,
    clientAddress: `0x${string}`,
    feedbackIndex: bigint,
    responseURI: string,
    responseContent?: string
  ): Promise<void> {
    const responseHash = responseContent
      ? keccak256(toBytes(responseContent))
      : ("0x" + "0".repeat(64)) as `0x${string}`;

    await writeAndWait(this.ctx, {
      address: this.addresses.reputationRegistry,
      abi: ReputationRegistryABI as any,
      functionName: "appendResponse",
      args: [agentId, clientAddress, feedbackIndex, responseURI, responseHash],
    });
  }

  async getSummary(
    agentId: bigint,
    tag?: string,
    subTag?: string
  ): Promise<ReputationSummary> {
    const clients = await this.getClients(agentId);
    if (clients.length === 0) {
      return { count: 0, value: 0n, decimals: 0 };
    }

    const result = (await this.publicClient.readContract({
      address: this.addresses.reputationRegistry,
      abi: ReputationRegistryABI,
      functionName: "getSummary",
      args: [agentId, clients, tag || "", subTag || ""],
    })) as readonly [bigint, bigint, number];

    return {
      count: Number(result[0]),
      value: result[1],
      decimals: result[2],
    };
  }

  async getClients(agentId: bigint): Promise<readonly `0x${string}`[]> {
    return this.publicClient.readContract({
      address: this.addresses.reputationRegistry,
      abi: ReputationRegistryABI,
      functionName: "getClients",
      args: [agentId],
    }) as Promise<readonly `0x${string}`[]>;
  }

  async readFeedback(
    agentId: bigint,
    clientAddress: `0x${string}`,
    feedbackIndex: bigint
  ): Promise<FeedbackEntry> {
    const result = (await this.publicClient.readContract({
      address: this.addresses.reputationRegistry,
      abi: ReputationRegistryABI,
      functionName: "readFeedback",
      args: [agentId, clientAddress, feedbackIndex],
    })) as readonly [bigint, number, string, string, boolean];

    return {
      value: result[0],
      valueDecimals: result[1],
      tag1: result[2],
      tag2: result[3],
      isRevoked: result[4],
    };
  }
}
