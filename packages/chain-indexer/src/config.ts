import 'dotenv/config';
import { type Hex } from 'viem';

// ── Env helpers ──────────────────────────────────────────────────────
function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required env var: ${name}`);
  return v;
}

// ── Supabase ─────────────────────────────────────────────────────────
export const SUPABASE_URL = required('SUPABASE_URL');
export const SUPABASE_SERVICE_ROLE_KEY = required('SUPABASE_SERVICE_ROLE_KEY');

// ── Chain ────────────────────────────────────────────────────────────
export const IS_MAINNET = process.env.CELO_MAINNET === 'true';

export const RPC_URL = process.env.RPC_URL ?? (
  IS_MAINNET
    ? 'https://forno.celo.org'
    : 'https://forno.celo-sepolia.celo-testnet.org'
);
export const CHAIN_ID = IS_MAINNET ? 42220 : 11142220;

// ── Contract addresses (lowercased for Supabase consistency) ─────────
// ERC-8004 registries use deterministic deployment (same 0x8004... prefix across chains)
// Aigora contracts are chain-specific (v3, 2026-03-22, security hardening)
export const CONTRACTS = {
  agentRegistry: (
    process.env.AGENT_REGISTRY_ADDRESS ?? (
      IS_MAINNET
        ? '0x8004A169FB4a3325136EB29fA0ceB6D2e539a432'
        : '0x8004A818BFB912233c491871b3d84c89A494BD9e'
    )
  ).toLowerCase() as Hex,
  taskRegistry: (
    process.env.TASK_REGISTRY_ADDRESS ??
    '0x46601C9630DB005D6e35a3B76b1dDAe5E80F60c6'
  ).toLowerCase() as Hex,
  escrowVault: (
    process.env.ESCROW_VAULT_ADDRESS ??
    '0xBc920203d911e5935a1E81D60F288e673BC2a1d7'
  ).toLowerCase() as Hex,
  disputeResolver: (
    process.env.DISPUTE_RESOLVER_ADDRESS ??
    '0x95cFDf6AE970F807fadBee92622fDca8fB5d3C79'
  ).toLowerCase() as Hex,
  reputationManager: (
    process.env.REPUTATION_MANAGER_ADDRESS ?? (
      IS_MAINNET
        ? '0x8004BAa17C55a88189AE136b182e5fdA19dE9b63'
        : '0x8004B663056A597Dffe9eCcC1965A193B7388713'
    )
  ).toLowerCase() as Hex,
  kycGateway: (
    process.env.KYC_GATEWAY_ADDRESS ?? (
      IS_MAINNET
        ? '0x0000000000000000000000000000000000000000'
        : '0x6B9a6220672D35fE257EF8dAfDFcF32ef44eeE3A'
    )
  ).toLowerCase() as Hex,
  kycGatewayV2: (
    process.env.KYC_GATEWAY_V2_ADDRESS ?? (
      IS_MAINNET
        ? '0x0000000000000000000000000000000000000000'
        : '0x110c586e46016EAAb711228D8adDA1d08130cdf1'
    )
  ).toLowerCase() as Hex,
} as const;

// ── Multi-chain ERC-8004 registries (for scanner) ────────────────────
export const AGENT_REGISTRIES: Record<number, { address: Hex; rpcUrl: string; name: string }> = {
  42220: {
    address: '0x8004A169FB4a3325136EB29fA0ceB6D2e539a432' as Hex,
    rpcUrl: 'https://forno.celo.org',
    name: 'Celo Mainnet',
  },
  11142220: {
    address: '0x8004A818BFB912233c491871b3d84c89A494BD9e' as Hex,
    rpcUrl: 'https://forno.celo-sepolia.celo-testnet.org',
    name: 'Celo Sepolia',
  },
};

// ── Indexer tuning ───────────────────────────────────────────────────
export const BACKFILL_CHUNK_SIZE = Number(
  process.env.BACKFILL_CHUNK_SIZE ?? '2000',
);
export const HEALTH_PORT = Number(process.env.HEALTH_PORT ?? '3001');
export const SCANNER_BATCH_SIZE = Number(process.env.SCANNER_BATCH_SIZE ?? '50');
export const SCANNER_THROTTLE_MS = Number(process.env.SCANNER_THROTTLE_MS ?? '100');
export const SCANNER_META_CONCURRENCY = Number(process.env.SCANNER_META_CONCURRENCY ?? '5');

// Start block — set to the deployment block of your earliest contract
// to avoid scanning the entire chain history.
// ERC-8004 Identity Registry deployed at block 17013547 on Celo Sepolia (earliest contract).
// Aigora TaskRegistry v3 deployed at block 20919866.
export const START_BLOCK = BigInt(process.env.START_BLOCK ?? '17013547');
