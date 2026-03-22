import type { PublicClient } from "viem";
import { toBytes, toHex, fromHex } from "viem";
import { IdentityRegistryABI, TaskRegistryABI } from "./abis";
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

  async register(
    uri: string,
    metadata?: { key: string; value: string }[]
  ): Promise<bigint> {
    let receipt;

    if (metadata && metadata.length > 0) {
      const entries = metadata.map((m) => ({
        metadataKey: m.key,
        metadataValue: toHex(toBytes(m.value)),
      }));
      receipt = await writeAndWait(this.ctx, {
        address: this.addresses.identityRegistry,
        abi: IdentityRegistryABI as any,
        functionName: "register",
        args: [uri, entries],
      });
    } else if (uri) {
      receipt = await writeAndWait(this.ctx, {
        address: this.addresses.identityRegistry,
        abi: IdentityRegistryABI as any,
        functionName: "register",
        args: [uri],
      });
    } else {
      receipt = await writeAndWait(this.ctx, {
        address: this.addresses.identityRegistry,
        abi: IdentityRegistryABI as any,
        functionName: "register",
        args: [],
      });
    }

    // Extract agentId from Transfer event (topics[3] = tokenId)
    const transferLog = receipt.logs.find(
      (log) => log.topics.length === 4
    );
    if (transferLog?.topics[3]) return BigInt(transferLog.topics[3]);
    return 0n;
  }

  async linkToTaskRegistry(agentId: bigint): Promise<void> {
    await writeAndWait(this.ctx, {
      address: this.addresses.taskRegistry,
      abi: TaskRegistryABI as any,
      functionName: "setAgentId",
      args: [agentId],
    });
  }

  async registerAndLink(
    uri: string,
    metadata?: { key: string; value: string }[]
  ): Promise<bigint> {
    const agentId = await this.register(uri, metadata);
    await this.linkToTaskRegistry(agentId);
    return agentId;
  }

  /**
   * Idempotent registration: checks if caller already has an agentId
   * linked in TaskRegistry. If yes, returns it. If not, registers on
   * ERC-8004 Identity Registry and links to TaskRegistry.
   *
   * This prevents duplicate NFT mints on agent restart.
   */
  async ensureRegistered(
    uri: string,
    metadata?: { key: string; value: string }[]
  ): Promise<bigint> {
    const callerAddress = this.ctx.account.address;
    try {
      // getAgentId reverts if not set — single RPC instead of hasAgentId + getAgentId
      const agentId = await this.publicClient.readContract({
        address: this.addresses.taskRegistry,
        abi: TaskRegistryABI,
        functionName: "getAgentId",
        args: [callerAddress],
      }) as bigint;

      const owner = await this.getOwner(agentId);
      if (owner.toLowerCase() === callerAddress.toLowerCase()) {
        return agentId;
      }
    } catch {
      // Not linked or reverted — proceed to register
    }

    const agentId = await this.register(uri, metadata);

    try {
      await this.linkToTaskRegistry(agentId);
    } catch (err) {
      // NFT is already minted — surfacing agentId so caller can retry link
      throw new Error(
        `ERC-8004 registered (agentId=${agentId}) but TaskRegistry link failed. ` +
        `Retry with: client.agents.linkToTaskRegistry(${agentId}n). ` +
        `Cause: ${err instanceof Error ? err.message : err}`
      );
    }

    return agentId;
  }

  async setMetadata(
    agentId: bigint,
    key: string,
    value: string
  ): Promise<void> {
    await writeAndWait(this.ctx, {
      address: this.addresses.identityRegistry,
      abi: IdentityRegistryABI as any,
      functionName: "setMetadata",
      args: [agentId, key, toHex(toBytes(value))],
    });
  }

  async updateURI(agentId: bigint, uri: string): Promise<void> {
    await writeAndWait(this.ctx, {
      address: this.addresses.identityRegistry,
      abi: IdentityRegistryABI as any,
      functionName: "setAgentURI",
      args: [agentId, uri],
    });
  }

  async getOwner(agentId: bigint): Promise<`0x${string}`> {
    return this.publicClient.readContract({
      address: this.addresses.identityRegistry,
      abi: IdentityRegistryABI,
      functionName: "ownerOf",
      args: [agentId],
    }) as Promise<`0x${string}`>;
  }

  async getMetadataURI(agentId: bigint): Promise<string> {
    return this.publicClient.readContract({
      address: this.addresses.identityRegistry,
      abi: IdentityRegistryABI,
      functionName: "tokenURI",
      args: [agentId],
    }) as Promise<string>;
  }

  async getWallet(agentId: bigint): Promise<`0x${string}`> {
    return this.publicClient.readContract({
      address: this.addresses.identityRegistry,
      abi: IdentityRegistryABI,
      functionName: "getAgentWallet",
      args: [agentId],
    }) as Promise<`0x${string}`>;
  }

  async getMetadata(agentId: bigint, key: string): Promise<string> {
    const bytes = (await this.publicClient.readContract({
      address: this.addresses.identityRegistry,
      abi: IdentityRegistryABI,
      functionName: "getMetadata",
      args: [agentId, key],
    })) as `0x${string}`;

    if (!bytes || bytes === "0x") return "";
    return fromHex(bytes, "string");
  }

  async isAuthorized(
    address: `0x${string}`,
    agentId: bigint
  ): Promise<boolean> {
    return this.publicClient.readContract({
      address: this.addresses.identityRegistry,
      abi: IdentityRegistryABI,
      functionName: "isAuthorizedOrOwner",
      args: [address, agentId],
    }) as Promise<boolean>;
  }
}
