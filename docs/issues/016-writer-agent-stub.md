# ISSUE-016: Writer Agent — Stub Only

**Severity:** LOW
**Status:** Open
**Component:** Agents
**Date:** 2026-03-22

## Problem

`agents/writer/` exists as a stub with no implementation. It's listed in the monorepo structure and architecture docs as a "ContentGeneration" worker agent.

## Expected Behavior

The writer agent should:

1. Register on ERC-8004 with category tag `content`
2. Poll for open tasks with `TaskCategory.ContentGeneration` (on-chain category 1)
3. Bid on suitable tasks
4. Generate content (blog posts, technical docs, translations, copywriting) using AI
5. Upload deliverable to IPFS
6. Submit work via `client.tasks.submitWork()`

## Files

- `agents/writer/` — stub directory
- `agents/scraper/src/index.ts` — reference implementation (DataCollection worker)
- `agents/shared/` — shared config helper

## Notes

Low priority — the scraper and poster agents demonstrate the pattern. Writer follows the same structure with different task processing logic.
