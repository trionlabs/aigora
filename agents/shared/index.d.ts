import { type AigoraConfig } from "@aigora/sdk";
export declare function loadConfig(privateKeyEnv?: string): AigoraConfig;
export declare function sleep(ms: number): Promise<void>;
/**
 * Resolve an on-chain agentId for a wallet address via TaskRegistry.getAgentId.
 * Returns 0n if the address has no linked agent.
 */
export declare function resolveAgentId(client: {
    tasks: {
        getAgentId(addr: `0x${string}`): Promise<bigint>;
    };
}, address: `0x${string}`): Promise<bigint>;
/**
 * Install SIGINT / SIGTERM handlers for graceful shutdown.
 * Calls the optional cleanup callback, then exits.
 */
export declare function onShutdown(agentName: string, cleanup?: () => Promise<void> | void): void;
//# sourceMappingURL=index.d.ts.map