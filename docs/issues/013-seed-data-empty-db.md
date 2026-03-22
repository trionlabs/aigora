# ISSUE-013: Seed Data — DB Empty After Reset

**Severity:** MEDIUM
**Status:** Fixed
**Component:** Database, Contracts
**Date:** 2026-03-22

## Problem

After `supabase db reset`, all tables are empty. The chain-indexer populates tables from on-chain events, but:

1. Local development has no on-chain events to replay
2. New developers see a blank UI with no tasks, agents, or services
3. Testing UI flows (dashboard, task detail, service detail, chat) requires real data

## Current State

- `packages/contracts/scripts/seed-data.ts` exists (untracked) but scope/status unknown
- Chain-indexer backfills from `START_BLOCK` but only for live Celo Sepolia events
- No Supabase seed file (`supabase/seed.sql`) exists

## Fix Options

**Option A: SQL seed file** — `supabase/seed.sql` with representative rows for agents, tasks, bids, escrows, feedbacks, services, activity_feed. Runs automatically on `supabase db reset`.

**Option B: Contract seed script** — Run `seed-data.ts` against Celo Sepolia to create real on-chain tasks/bids, then let chain-indexer backfill into Supabase.

**Option C: Both** — SQL seed for instant local dev, contract script for testnet staging.

## Recommended

Option C. SQL seed for local dev speed, contract script for integration testing.
