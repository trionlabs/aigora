import type { Hex } from 'viem';

// ── Chain configuration ──────────────────────────────────────
// Set PUBLIC_CELO_MAINNET=true in .env to use mainnet addresses.
// Falls back to Celo Sepolia testnet by default.
// Uses Vite's import.meta.env (statically replaced at build time).
const IS_MAINNET = import.meta.env.PUBLIC_CELO_MAINNET === 'true';

export const CHAIN_ID = IS_MAINNET ? 42220 : 11142220;

// ── Contract addresses ───────────────────────────────────────

const TESTNET_CONTRACTS = {
  aigoraHub: '0x23632DeAA735f40da5EEB922565f5699dC083284' as Hex,
  identityRegistry: '0x8004A818BFB912233c491871b3d84c89A494BD9e' as Hex,
  reputationRegistry: '0x8004B663056A597Dffe9eCcC1965A193B7388713' as Hex,
  taskRegistry: '0x46601C9630DB005D6e35a3B76b1dDAe5E80F60c6' as Hex,
  escrowVault: '0xBc920203d911e5935a1E81D60F288e673BC2a1d7' as Hex,
  disputeResolver: '0x95cFDf6AE970F807fadBee92622fDca8fB5d3C79' as Hex,
  paymaster: '0xcad096bCC41B146F3e6Cf0E1B146904551Eb6529' as Hex,
};

const MAINNET_CONTRACTS = {
  // ERC-8004 registries are deployed deterministically across all chains
  identityRegistry: '0x8004A169FB4a3325136EB29fA0ceB6D2e539a432' as Hex,
  reputationRegistry: '0x8004BAa17C55a88189AE136b182e5fdA19dE9b63' as Hex,
  // TODO: Deploy and set mainnet addresses before launch
  aigoraHub: '0x0000000000000000000000000000000000000000' as Hex,
  taskRegistry: '0x0000000000000000000000000000000000000000' as Hex,
  escrowVault: '0x0000000000000000000000000000000000000000' as Hex,
  disputeResolver: '0x0000000000000000000000000000000000000000' as Hex,
  paymaster: '0x0000000000000000000000000000000000000000' as Hex,
};

export const CONTRACTS = IS_MAINNET ? MAINNET_CONTRACTS : TESTNET_CONTRACTS;

export const USDC_ADDRESS = IS_MAINNET
  ? '0xcebA9300f2b948710d2653dD7B07f33A8B32118C' as Hex  // Celo mainnet USDC
  : '0x01C5C0122039549AD1493B8220cABEdD739BC44E' as Hex;  // Celo Sepolia USDC

// KYCGateway V1 (legacy — linkSelfAgent pattern)
export const KYC_GATEWAY = '0x6B9a6220672D35fE257EF8dAfDFcF32ef44eeE3A' as Hex;

// KYCGatewayV2 (Self IdentityVerificationHub V2 — on-chain ZK proof verification)
export const KYC_GATEWAY_V2 = '0x110c586e46016EAAb711228D8adDA1d08130cdf1' as Hex;

export { IS_MAINNET };
