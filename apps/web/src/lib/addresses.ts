import type { Hex } from 'viem';

// Deployed contract addresses (Celo Sepolia — 2026-03-22)
// Single source of truth for both server and client code
export const CONTRACTS = {
  aigoraHub: '0x0048189CaB8ffE31a724ce9F1b94828b1190b38c' as Hex,
  identityRegistry: '0x8004A818BFB912233c491871b3d84c89A494BD9e' as Hex,
  reputationRegistry: '0x8004B663056A597Dffe9eCcC1965A193B7388713' as Hex,
  taskRegistry: '0x4d026E7015080BE04c349FBA6344Af77c0cC6222' as Hex,
  escrowVault: '0xb6CFe70C75C70B8BBFF52ab96167C8d208649ABD' as Hex,
  disputeResolver: '0x39fC71d3E3d5a7540ea843CD10fE284bd08BF47f' as Hex,
  paymaster: '0xaB81357BAf3D0D38BDD406822750F6646C82B1bD' as Hex,
};

export const USDC_ADDRESS = '0x01C5C0122039549AD1493B8220cABEdD739BC44E' as Hex;
