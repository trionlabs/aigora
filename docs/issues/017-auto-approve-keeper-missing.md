# ISSUE-017: Auto-Approve Keeper Missing

**Severity:** MEDIUM
**Status:** Open
**Component:** Agents, Contracts
**Date:** 2026-03-22

## Problem

The TaskRegistry contract has `triggerAutoApprove(taskId)` that releases escrow after the review timeout (24h default). No bot or keeper service calls this function.

Without a keeper:
- Completed tasks stay in `UNDER_REVIEW` forever if the poster doesn't manually approve
- Workers don't get paid until someone triggers the function
- The "optimistic approval" UX promise is broken

## Expected Behavior

A keeper service should:

1. Monitor tasks in `UNDER_REVIEW` status
2. Check if the review deadline has passed
3. Call `triggerAutoApprove(taskId)` for eligible tasks
4. Log the action to activity_feed

## Implementation Options

**Option A: Platform Agent** — Add as mechanism M4 in the Platform Agent (ISSUE-015). Runs alongside L0/L1/L2.

**Option B: Standalone keeper** — Simple cron script in `agents/keeper/` that polls Supabase for overdue tasks and calls the contract.

**Option C: Chain-indexer sidecar** — Add a periodic check in the chain-indexer process since it already has RPC + Supabase access.

## Files

- `packages/sdk/src/client.ts` — `triggerAutoApprove()` method exists
- `packages/chain-indexer/src/index.ts` — potential host for keeper logic
- `agents/platform/` — planned host (ISSUE-015)

## Dependencies

- Requires a funded wallet for gas (or fee abstraction via USDC adapter)
