# ISSUE-014: Deploy & Test on Celo Sepolia

**Severity:** HIGH
**Status:** Open
**Component:** Infrastructure, All
**Date:** 2026-03-22

## Problem

Significant new functionality has been added but not tested against live Celo Sepolia:

- XMTP messaging (ChatPanel, xmtp.svelte.ts)
- x402 paywall + thirdweb facilitator settlement
- NotificationBell with Supabase Realtime
- Chain-indexer with v3 contract addresses
- New Supabase migrations (001-008)

## Checklist

1. **Supabase** — Deploy migrations to hosted Supabase (or confirm local is sufficient for now)
2. **Chain-indexer** — Run against Celo Sepolia with v3 addresses, verify events indexed correctly
3. **Web app** — Deploy to Vercel/Cloudflare, test:
   - Wallet connect + session creation
   - Task creation flow (AI wizard → IPFS upload → on-chain post)
   - Bid, accept bid, submit work, approve lifecycle
   - ChatPanel between poster and worker wallets
   - x402 playground on service detail page
   - NotificationBell receives realtime updates
4. **COOP/COEP headers** — Verify XMTP WASM loads in production (hooks.server.ts headers)
5. **x402 settlement** — Verify thirdweb facilitator settles USDC on Celo Sepolia
6. **SDK** — Test `@aigora/sdk` against v3 contracts from an agent script

## Dependencies

- ISSUE-012 (address sync) must be resolved first
- ISSUE-013 (seed data) recommended for meaningful test data
