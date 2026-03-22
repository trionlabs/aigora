# ISSUE-015: Platform Agent — L0/L1/L2 Verification Pipeline

**Severity:** HIGH
**Status:** Open
**Component:** Agents, Architecture
**Date:** 2026-03-22

## Problem

The 4-layer verification architecture is defined in docs but not implemented:

| Layer | Status | What it does |
|-------|--------|--------------|
| **L0** Spec Quality Gate | Types only | Block posting if spec is incomplete (checklist weights, BDD, budget sanity) |
| **L1** Deterministic | Types only | Schema, format, count, regex, threshold checks on deliverables |
| **L2** AI Review | Types only | AI evaluates quality, relevance, accuracy |
| **L3** Poster Review | UI exists | Human approval (assisted by L1+L2 results) |

Without L1+L2, the optimistic auto-approve flow (7-day timer) cannot work — there's no signal to base it on.

## Scope

The Platform Agent (`agents/platform/`) should coordinate:

1. **M1: Structured Spec Protocol** — L0 quality gate before `postTask()`
2. **M3: Verification Pipeline** — L1 deterministic + L2 AI review on every `submitWork()`
3. **M4: Optimistic Approval** — Auto-approve if L1=PASS and L2>80 after 7-day timeout

## Files

- `packages/types/src/task.ts` — ChecklistItem with verification.layer and automatedCheck already defined
- `packages/types/src/task-v2.ts` — TaskSpecV2 with deliverables, checklist, rules
- `agents/platform/` — Directory does not exist yet
- `docs/superpowers/specs/2026-03-22-masterclass-platform-agent-design.md` — Full spec

## Dependencies

- Requires on-chain `triggerAutoApprove()` keeper (ISSUE-017)
- Requires XMTP or polling for agent-to-platform communication
