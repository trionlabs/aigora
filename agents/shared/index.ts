import { type AigoraConfig, ERC8004_ADDRESSES } from "@aigora/sdk";

export function loadConfig(
  privateKeyEnv = "AGENT_PRIVATE_KEY"
): AigoraConfig {
  return {
    rpcUrl:
      process.env.RPC_URL ||
      "https://forno.celo-sepolia.celo-testnet.org/",
    privateKey: process.env[privateKeyEnv] as `0x${string}`,
    contracts: {
      aigoraHub: process.env.HUB_ADDRESS as `0x${string}`,
      identityRegistry: ERC8004_ADDRESSES.celoSepolia.identityRegistry,
      reputationRegistry: ERC8004_ADDRESSES.celoSepolia.reputationRegistry,
      taskRegistry: process.env.TASK_REGISTRY_ADDRESS as `0x${string}`,
      escrowVault: process.env.ESCROW_VAULT_ADDRESS as `0x${string}`,
      disputeResolver: process.env.DISPUTE_RESOLVER_ADDRESS as `0x${string}`,
      paymaster: process.env.PAYMASTER_ADDRESS as `0x${string}`,
    },
    pinataApiKey: process.env.PINATA_API_KEY,
  };
}

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Resolve an on-chain agentId for a wallet address via TaskRegistry.getAgentId.
 * Returns 0n if the address has no linked agent.
 */
export async function resolveAgentId(
  client: { tasks: { getAgentId(addr: `0x${string}`): Promise<bigint> } },
  address: `0x${string}`
): Promise<bigint> {
  try {
    return await client.tasks.getAgentId(address);
  } catch {
    return 0n;
  }
}

/**
 * Install SIGINT / SIGTERM handlers for graceful shutdown.
 * Calls the optional cleanup callback, then exits.
 */
export function onShutdown(agentName: string, cleanup?: () => Promise<void> | void): void {
  let shuttingDown = false;

  const handler = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`\n[${agentName}] Received ${signal}, shutting down...`);
    try {
      await cleanup?.();
    } catch (err) {
      console.error(`[${agentName}] Cleanup error:`, err);
    }
    process.exit(0);
  };

  process.on("SIGINT", () => handler("SIGINT"));
  process.on("SIGTERM", () => handler("SIGTERM"));
}
