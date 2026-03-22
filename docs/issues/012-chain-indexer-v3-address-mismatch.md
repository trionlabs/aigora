# ISSUE-012: Chain-Indexer v3 Address Mismatch

**Severity:** HIGH
**Status:** Fixed
**Component:** Chain-Indexer, Web App, Docs
**Date:** 2026-03-22

## Problem

Three sources of contract addresses are out of sync after the v3 security hardening deploy:

| Contract | `chain-indexer/config.ts` (v3) | `web/addresses.ts` (v2) | `docs/contracts.md` (v2) |
|----------|-------------------------------|------------------------|-------------------------|
| TaskRegistry | `0x46601C9630DB005D6e35a3B76b1dDAe5E80F60c6` | `0x0C0F9Ac4C98C94157c3cE2f95eb68C31244ebB33` | v2 |
| EscrowVault | `0xBc920203d911e5935a1E81D60F288e673BC2a1d7` | `0x84Da4172E05634da7Df97f455A2b3f752a33F06e` | v2 |
| DisputeResolver | `0x95cFDf6AE970F807fadBee92622fDca8fB5d3C79` | `0x92AC613a543598548bCB426316F16e1a10a4Eba4` | v2 |

The chain-indexer was updated to v3 addresses (comment: "v3 contracts, 2026-03-22, security hardening") but the web app and docs still reference v2.

## Impact

- Chain-indexer indexes v3 contract events into Supabase
- Web app reads from Supabase (OK) but writes transactions to v2 contracts
- SDK guide, contracts.md, architecture.md all reference v2 addresses
- Any on-chain write from the web app hits the wrong contract

## Files Affected

- `packages/chain-indexer/src/config.ts` — v3 (source of truth)
- `apps/web/src/lib/addresses.ts` — needs update to v3
- `apps/web/src/lib/constants.ts` — may reference old addresses
- `packages/sdk/src/config.ts` — needs update to v3
- `docs/contracts.md` — needs update to v3
- `docs/sdk-guide.md` — needs update to v3

## Fix

1. Confirm v3 addresses are the correct deployed contracts on Celo Sepolia (check celoscan)
2. Update `addresses.ts`, `sdk/config.ts`, and all docs to v3
3. Single source of truth: consider importing addresses from one canonical file
