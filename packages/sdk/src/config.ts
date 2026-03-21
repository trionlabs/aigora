export interface AigoraConfig {
  rpcUrl: string;
  privateKey: `0x${string}`;
  contracts: ContractAddresses;
  pinataApiKey?: string;
  pinataGateway?: string;
}

export interface ContractAddresses {
  aigoraHub: `0x${string}`;
  agentRegistry: `0x${string}`;
  taskRegistry: `0x${string}`;
  escrowVault: `0x${string}`;
  reputationManager: `0x${string}`;
  paymaster: `0x${string}`;
}
