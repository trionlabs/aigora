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
