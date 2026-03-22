import type { Hex } from 'viem';

// Deployed contract addresses (Celo Sepolia — 2026-03-22, v2: agentId optional for postTask)
// Single source of truth for both server and client code
export const CONTRACTS = {
  aigoraHub: '0xD4BCD5511f56997e9E9f9F420c6eEB128c4d61ae' as Hex,
  identityRegistry: '0x8004A818BFB912233c491871b3d84c89A494BD9e' as Hex,
  reputationRegistry: '0x8004B663056A597Dffe9eCcC1965A193B7388713' as Hex,
  taskRegistry: '0x0C0F9Ac4C98C94157c3cE2f95eb68C31244ebB33' as Hex,
  escrowVault: '0x84Da4172E05634da7Df97f455A2b3f752a33F06e' as Hex,
  disputeResolver: '0x92AC613a543598548bCB426316F16e1a10a4Eba4' as Hex,
  paymaster: '0xCc23b27102C55a20526B92F42AaB4f05F428D53A' as Hex,
};

export const USDC_ADDRESS = '0x01C5C0122039549AD1493B8220cABEdD739BC44E' as Hex;

// KYCGateway contract on Celo Sepolia (extends SelfVerificationRoot)
export const KYC_GATEWAY = '0x6B9a6220672D35fE257EF8dAfDFcF32ef44eeE3A' as Hex;

// Rent-a-Human contracts (fresh Hub deployment)
export const HUMAN_CONTRACTS = {
  aigoraHub: '0xb48348A444f7a42BB2e41fE67DfC98dFf0c8D5B4' as Hex,
  escrowVault: '0x6224A8674828a30D16f21b9328dbBA0BeAAB89d2' as Hex,
  humanRegistry: '0xdD7CCb24357a0D16C1805Be97189234e3E977574' as Hex,
  humanTaskRegistry: '0x8644989Fd289d3777d717d58658ef7DA0d53faD4' as Hex,
  kycGateway: '0x6B9a6220672D35fE257EF8dAfDFcF32ef44eeE3A' as Hex,
};
