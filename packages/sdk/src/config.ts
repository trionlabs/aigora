export interface AigoraConfig {
  rpcUrl: string;
  privateKey: `0x${string}`;
  contracts: ContractAddresses;
  pinataApiKey?: string;
  pinataGateway?: string;
}

export interface ContractAddresses {
  aigoraHub: `0x${string}`;
  identityRegistry: `0x${string}`;    // ERC-8004
  reputationRegistry: `0x${string}`;  // ERC-8004
  taskRegistry: `0x${string}`;
  escrowVault: `0x${string}`;
  disputeResolver: `0x${string}`;
  paymaster: `0x${string}`;
  humanRegistry?: `0x${string}`;
  humanTaskRegistry?: `0x${string}`;
}

// ERC-8004 deployed addresses on Celo Sepolia
export const ERC8004_ADDRESSES = {
  celoSepolia: {
    identityRegistry: "0x8004A818BFB912233c491871b3d84c89A494BD9e" as `0x${string}`,
    reputationRegistry: "0x8004B663056A597Dffe9eCcC1965A193B7388713" as `0x${string}`,
  },
  celoMainnet: {
    identityRegistry: "0x8004A169FB4a3325136EB29fA0ceB6D2e539a432" as `0x${string}`,
    reputationRegistry: "0x8004BAa17C55a88189AE136b182e5fdA19dE9b63" as `0x${string}`,
  },
} as const;
