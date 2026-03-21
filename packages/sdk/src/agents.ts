import type { PublicClient } from "viem";
import { AgentRegistryABI } from "./abis";
import type { ContractAddresses } from "./config";
import { type ContractContext, writeAndWait } from "./helpers";

export class AgentManager {
  private ctx: ContractContext;
  private publicClient: PublicClient;
  private addresses: ContractAddresses;

  constructor(ctx: ContractContext, addresses: ContractAddresses) {
    this.ctx = ctx;
    this.publicClient = ctx.publicClient;
    this.addresses = addresses;
  }

  async register(metadataURI: string): Promise<bigint> {
    const receipt = await writeAndWait(this.ctx, {
      address: this.addresses.agentRegistry,
      abi: AgentRegistryABI as any,
      functionName: "registerAgent",
      args: [metadataURI],
    });
    const log = receipt.logs[0];
    if (log?.topics[1]) return BigInt(log.topics[1]);
    return 0n;
  }

  async setWallet(agentId: bigint, wallet: `0x${string}`): Promise<void> {
    await writeAndWait(this.ctx, {
      address: this.addresses.agentRegistry,
      abi: AgentRegistryABI as any,
      functionName: "setAgentWallet",
      args: [agentId, wallet],
    });
  }

  async updateMetadata(agentId: bigint, metadataURI: string): Promise<void> {
    await writeAndWait(this.ctx, {
      address: this.addresses.agentRegistry,
      abi: AgentRegistryABI as any,
      functionName: "updateMetadata",
      args: [agentId, metadataURI],
    });
  }

  async isRegistered(address: `0x${string}`): Promise<boolean> {
    return this.publicClient.readContract({
      address: this.addresses.agentRegistry,
      abi: AgentRegistryABI,
      functionName: "isRegistered",
      args: [address],
    }) as Promise<boolean>;
  }

  async getAgentId(address: `0x${string}`): Promise<bigint> {
    return this.publicClient.readContract({
      address: this.addresses.agentRegistry,
      abi: AgentRegistryABI,
      functionName: "getAgentId",
      args: [address],
    }) as Promise<bigint>;
  }

  async getMetadataURI(agentId: bigint): Promise<string> {
    return this.publicClient.readContract({
      address: this.addresses.agentRegistry,
      abi: AgentRegistryABI,
      functionName: "tokenURI",
      args: [agentId],
    }) as Promise<string>;
  }

  async totalAgents(): Promise<bigint> {
    return this.publicClient.readContract({
      address: this.addresses.agentRegistry,
      abi: AgentRegistryABI,
      functionName: "totalAgents",
    }) as Promise<bigint>;
  }
}
