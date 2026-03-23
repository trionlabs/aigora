/**
 * Network Configuration — Single Source of Truth
 *
 * All chain-specific values (addresses, explorer, Self Protocol config)
 * derive from one env var: PUBLIC_CELO_MAINNET.
 *
 * Mainnet migration = set PUBLIC_CELO_MAINNET=true in .env
 */
import { env } from '$env/dynamic/public';
import { celo, celoSepolia } from 'viem/chains';
import type { Hex } from 'viem';

export const IS_MAINNET = env.PUBLIC_CELO_MAINNET === 'true';

export const CHAIN = IS_MAINNET ? celo : celoSepolia;

export const EXPLORER_URL = IS_MAINNET
  ? 'https://celoscan.io'
  : 'https://celo-sepolia.blockscout.com';

export const CAIP2_NETWORK = `eip155:${CHAIN.id}`;

// ── Contract addresses ──────────────────────────────────────

export const CONTRACTS = IS_MAINNET ? {
  aigoraHub:          '0x0000000000000000000000000000000000000000' as Hex, // TODO: mainnet
  identityRegistry:   '0x8004A169FB4a3325136EB29fA0ceB6D2e539a432' as Hex,
  reputationRegistry: '0x8004BAa17C55a88189AE136b182e5fdA19dE9b63' as Hex,
  taskRegistry:       '0x0000000000000000000000000000000000000000' as Hex, // TODO: mainnet
  escrowVault:        '0x0000000000000000000000000000000000000000' as Hex, // TODO: mainnet
  disputeResolver:    '0x0000000000000000000000000000000000000000' as Hex, // TODO: mainnet
  paymaster:          '0x0000000000000000000000000000000000000000' as Hex, // TODO: mainnet
} : {
  aigoraHub:          '0x23632DeAA735f40da5EEB922565f5699dC083284' as Hex,
  identityRegistry:   '0x8004A818BFB912233c491871b3d84c89A494BD9e' as Hex,
  reputationRegistry: '0x8004B663056A597Dffe9eCcC1965A193B7388713' as Hex,
  taskRegistry:       '0x46601C9630DB005D6e35a3B76b1dDAe5E80F60c6' as Hex,
  escrowVault:        '0xBc920203d911e5935a1E81D60F288e673BC2a1d7' as Hex,
  disputeResolver:    '0x95cFDf6AE970F807fadBee92622fDca8fB5d3C79' as Hex,
  paymaster:          '0xcad096bCC41B146F3e6Cf0E1B146904551Eb6529' as Hex,
};

export const USDC_ADDRESS = IS_MAINNET
  ? '0xcebA9300f2b948710d2653dD7B07f33A8B32118C' as Hex
  : '0x01C5C0122039549AD1493B8220cABEdD739BC44E' as Hex;

export const USDC_FEE_ADAPTER = IS_MAINNET
  ? '0x2F25deB3848C207fc8E0c34035B3Ba7fC157602B' as Hex
  : '0x4822e58de6f5e485eF90df51C41CE01721331dC0' as Hex;

// ── KYC Gateways ────────────────────────────────────────────

export const KYC_GATEWAY = IS_MAINNET
  ? '0x0000000000000000000000000000000000000000' as Hex
  : '0x6B9a6220672D35fE257EF8dAfDFcF32ef44eeE3A' as Hex;

export const KYC_GATEWAY_V2 = IS_MAINNET
  ? '0x0000000000000000000000000000000000000000' as Hex // TODO: deploy to mainnet
  : '0x110c586e46016EAAb711228D8adDA1d08130cdf1' as Hex;

// ── Self Protocol config ────────────────────────────────────

export const SELF_API_BASE = 'https://app.ai.self.xyz/api/agent';

export const SELF_CONFIG = {
  endpointType: (IS_MAINNET ? 'celo' : 'staging_celo') as 'celo' | 'staging_celo',
  network: (IS_MAINNET ? 'mainnet' : 'testnet') as 'mainnet' | 'testnet',
  scopeSeed: 'aigora-kyc',
  kycRequiredLevel: IS_MAINNET ? 2 : 1,
};

// ── Polling constants ───────────────────────────────────────

export const KYC_POLL_INTERVAL_MS = 5_000;
export const KYC_POLL_TIMEOUT_MS = 300_000;
