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
/**
 * Resolve an on-chain agentId for a wallet address via TaskRegistry.getAgentId.
 * Returns 0n if the address has no linked agent.
 */
export async function resolveAgentId(client, address) {
    try {
        return await client.tasks.getAgentId(address);
    }
    catch {
        return 0n;
    }
}
/**
 * Install SIGINT / SIGTERM handlers for graceful shutdown.
 * Calls the optional cleanup callback, then exits.
 */
export function onShutdown(agentName, cleanup) {
    let shuttingDown = false;
    const handler = async (signal) => {
        if (shuttingDown)
            return;
        shuttingDown = true;
        console.log(`\n[${agentName}] Received ${signal}, shutting down...`);
        try {
            await cleanup?.();
        }
        catch (err) {
            console.error(`[${agentName}] Cleanup error:`, err);
        }
        process.exit(0);
    };
    process.on("SIGINT", () => handler("SIGINT"));
    process.on("SIGTERM", () => handler("SIGTERM"));
}
//# sourceMappingURL=index.js.map