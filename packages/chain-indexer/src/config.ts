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
export const RPC_URL =
  process.env.RPC_URL ?? 'https://forno.celo-sepolia.celo-testnet.org';
export const CHAIN_ID = 11142220; // Celo Sepolia

// ── Contract addresses (lowercased for Supabase consistency) ─────────
// Source of truth: apps/web/src/lib/addresses.ts (v2 contracts, 2026-03-22)
export const CONTRACTS = {
  agentRegistry: (
    process.env.AGENT_REGISTRY_ADDRESS ??
    '0x8004A818BFB912233c491871b3d84c89A494BD9e'
  ).toLowerCase() as Hex,
  taskRegistry: (
    process.env.TASK_REGISTRY_ADDRESS ??
    '0x0C0F9Ac4C98C94157c3cE2f95eb68C31244ebB33'
  ).toLowerCase() as Hex,
  escrowVault: (
    process.env.ESCROW_VAULT_ADDRESS ??
    '0x84Da4172E05634da7Df97f455A2b3f752a33F06e'
  ).toLowerCase() as Hex,
  disputeResolver: (
    process.env.DISPUTE_RESOLVER_ADDRESS ??
    '0x92AC613a543598548bCB426316F16e1a10a4Eba4'
  ).toLowerCase() as Hex,
  reputationManager: (
    process.env.REPUTATION_MANAGER_ADDRESS ??
    '0x8004B663056A597Dffe9eCcC1965A193B7388713'
  ).toLowerCase() as Hex,
} as const;

// ── Indexer tuning ───────────────────────────────────────────────────
export const BACKFILL_CHUNK_SIZE = Number(
  process.env.BACKFILL_CHUNK_SIZE ?? '2000',
);
export const HEALTH_PORT = Number(process.env.HEALTH_PORT ?? '3001');

// Start block — set to the deployment block of your earliest contract
// to avoid scanning the entire chain history.
export const START_BLOCK = BigInt(process.env.START_BLOCK ?? '0');
