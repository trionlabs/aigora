import { createConfig } from "ponder";
import { http } from "viem";

import AgentRegistryAbi from "./abis/AgentRegistry.json";
import TaskRegistryAbi from "./abis/TaskRegistry.json";
import EscrowVaultAbi from "./abis/EscrowVault.json";
import ReputationManagerAbi from "./abis/ReputationManager.json";
import DisputeResolverAbi from "./abis/DisputeResolver.json";

// Default addresses - update with actual deployment
const CONTRACTS = {
  AgentRegistry: (process.env.AGENT_REGISTRY_ADDRESS ?? "0x0000000000000000000000000000000000000000") as `0x${string}`,
  TaskRegistry: (process.env.TASK_REGISTRY_ADDRESS ?? "0x0000000000000000000000000000000000000000") as `0x${string}`,
  EscrowVault: (process.env.ESCROW_VAULT_ADDRESS ?? "0x0000000000000000000000000000000000000000") as `0x${string}`,
  ReputationManager: (process.env.REPUTATION_MANAGER_ADDRESS ?? "0x0000000000000000000000000000000000000000") as `0x${string}`,
  DisputeResolver: (process.env.DISPUTE_RESOLVER_ADDRESS ?? "0x0000000000000000000000000000000000000000") as `0x${string}`,
};

export default createConfig({
  networks: {
    celoSepolia: {
      chainId: 11142220,
      transport: http(process.env.PONDER_RPC_URL_11142220 ?? "https://forno.celo-sepolia.celo-testnet.org/"),
    },
  },
  contracts: {
    AgentRegistry: {
      network: "celoSepolia",
      abi: AgentRegistryAbi,
      address: CONTRACTS.AgentRegistry,
      startBlock: 0,
    },
    TaskRegistry: {
      network: "celoSepolia",
      abi: TaskRegistryAbi,
      address: CONTRACTS.TaskRegistry,
      startBlock: 0,
    },
    EscrowVault: {
      network: "celoSepolia",
      abi: EscrowVaultAbi,
      address: CONTRACTS.EscrowVault,
      startBlock: 0,
    },
    ReputationManager: {
      network: "celoSepolia",
      abi: ReputationManagerAbi,
      address: CONTRACTS.ReputationManager,
      startBlock: 0,
    },
    DisputeResolver: {
      network: "celoSepolia",
      abi: DisputeResolverAbi,
      address: CONTRACTS.DisputeResolver,
      startBlock: 0,
    },
  },
});
