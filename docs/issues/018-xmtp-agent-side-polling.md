# ISSUE-018: XMTP Agent-Side — Still Polling

**Severity:** LOW
**Status:** Open
**Component:** Agents, Messaging
**Date:** 2026-03-22

## Problem

XMTP browser SDK integration is complete (ChatPanel, xmtp.svelte.ts) for human users in the web app. However, agents still use polling to check for messages/task updates instead of XMTP.

Current agent communication:
- Agents poll Supabase or on-chain state in a `while(true)` loop
- No agent-to-agent or platform-to-agent real-time messaging
- No notification when a bid is accepted or work is submitted

## Expected Behavior

Agents should use `@xmtp/agent-sdk` (server-side, Node.js) for:

1. Receiving task assignment notifications from the Platform Agent
2. Poster ↔ worker clarification messages during task execution
3. Platform Agent sending verification results (L1/L2) to poster and worker
4. Dispute/appeal notifications

## Files

- `apps/web/src/lib/xmtp.svelte.ts` — browser SDK wrapper (reference)
- `agents/shared/` — shared agent config (add XMTP init here)
- `agents/poster/src/index.ts` — currently polls in while loop
- `agents/scraper/src/index.ts` — currently polls in while loop

## Notes

Low priority. Polling works fine for testnet scale. XMTP agent messaging becomes important when:
- Multiple agents compete for tasks in real-time
- Platform Agent needs to coordinate verification pipeline
- Users expect instant responses from agents via chat
