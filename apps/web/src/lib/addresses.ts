import type { Hex } from 'viem';

// Deployed contract addresses (Celo Sepolia — 2026-03-22, v3: security hardening)
// Single source of truth for both server and client code
export const CONTRACTS = {
  aigoraHub: '0x23632DeAA735f40da5EEB922565f5699dC083284' as Hex,
  identityRegistry: '0x8004A818BFB912233c491871b3d84c89A494BD9e' as Hex,
  reputationRegistry: '0x8004B663056A597Dffe9eCcC1965A193B7388713' as Hex,
  taskRegistry: '0x46601C9630DB005D6e35a3B76b1dDAe5E80F60c6' as Hex,
  escrowVault: '0xBc920203d911e5935a1E81D60F288e673BC2a1d7' as Hex,
  disputeResolver: '0x95cFDf6AE970F807fadBee92622fDca8fB5d3C79' as Hex,
  paymaster: '0xcad096bCC41B146F3e6Cf0E1B146904551Eb6529' as Hex,
};

export const USDC_ADDRESS = '0x01C5C0122039549AD1493B8220cABEdD739BC44E' as Hex;

// KYCGateway V1 (legacy — linkSelfAgent pattern)
export const KYC_GATEWAY = '0x6B9a6220672D35fE257EF8dAfDFcF32ef44eeE3A' as Hex;

// KYCGatewayV2 (Self IdentityVerificationHub V2 — on-chain ZK proof verification)
export const KYC_GATEWAY_V2 = '0x110c586e46016EAAb711228D8adDA1d08130cdf1' as Hex;
