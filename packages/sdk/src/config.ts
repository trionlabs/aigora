export interface AigoraConfig {
  rpcUrl: string;
  privateKey: `0x${string}`;
  contracts: ContractAddresses;
  pinataApiKey?: string;
  pinataGateway?: string;
  feeCurrency?: `0x${string}`; // Celo fee abstraction — pay gas in ERC-20
}

export interface ContractAddresses {
  aigoraHub: `0x${string}`;
  identityRegistry: `0x${string}`;    // ERC-8004
  reputationRegistry: `0x${string}`;  // ERC-8004
  taskRegistry: `0x${string}`;
  escrowVault: `0x${string}`;
  disputeResolver: `0x${string}`;
  paymaster: `0x${string}`;
}

// ERC-8004 deployed addresses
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

// Celo fee currency adapters (from Celo skill: fee-abstraction)
export const CELO_FEE_CURRENCIES = {
  celoSepolia: {
    USDC: "0x4822e58de6f5e485eF90df51C41CE01721331dC0" as `0x${string}`,
  },
  celoMainnet: {
    USDC: "0x2F25deB3848C207fc8E0c34035B3Ba7fC157602B" as `0x${string}`,
    USDT: "0x0e2a3e05bc9a16f5292a6170456a710cb89c6f72" as `0x${string}`,
    cUSD: "0x765DE816845861e75A25fCA122bb6898B8B1282a" as `0x${string}`,
    cEUR: "0xD8763CBa276a3738E6DE85b4b3bF5FDed6D6cA73" as `0x${string}`,
    cREAL: "0xe8537a3d056DA446677B9E9d6c5dB704EaAb4787" as `0x${string}`,
  },
} as const;
