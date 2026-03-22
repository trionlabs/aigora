import { ERC8004_ADDRESSES } from "@aigora/sdk";
export function loadConfig(privateKeyEnv = "AGENT_PRIVATE_KEY") {
    return {
        rpcUrl: process.env.RPC_URL ||
            "https://forno.celo-sepolia.celo-testnet.org/",
        privateKey: process.env[privateKeyEnv],
        contracts: {
            aigoraHub: process.env.HUB_ADDRESS,
            identityRegistry: ERC8004_ADDRESSES.celoSepolia.identityRegistry,
            reputationRegistry: ERC8004_ADDRESSES.celoSepolia.reputationRegistry,
            taskRegistry: process.env.TASK_REGISTRY_ADDRESS,
            escrowVault: process.env.ESCROW_VAULT_ADDRESS,
            disputeResolver: process.env.DISPUTE_RESOLVER_ADDRESS,
            paymaster: process.env.PAYMASTER_ADDRESS,
        },
        pinataApiKey: process.env.PINATA_API_KEY,
    };
}
export function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
}
//# sourceMappingURL=index.js.map