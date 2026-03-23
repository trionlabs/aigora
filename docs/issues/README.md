# Issues Tracker

Issues from the 2026-03-22 codebase audit + services marketplace epoch planning.

## Fixed

| # | Title | Severity | Component |
|---|-------|----------|-----------|
| [001](001-missing-category-labels-4-7.md) | Missing category labels 4-7 | HIGH | Frontend |
| [002](002-task-detail-cta-empty-href.md) | Task detail CTA buttons empty href | MEDIUM | Frontend |
| [003](003-worker-type-filter-noop.md) | Worker type filter is a no-op | MEDIUM | Frontend |
| [004](004-dashboard-client-side-fetch-all.md) | Dashboard fetches all tasks client-side | MEDIUM | Frontend |
| [005](005-supabase-read-path-not-wired.md) | Supabase read path not wired | HIGH | Architecture |
| [007](007-chain-id-ambiguity.md) | Chain ID ambiguity (Alfajores vs Sepolia) | MEDIUM | Contracts |
| [008](008-home-activity-silent-fallback.md) | Home activity silent fallback | LOW | Frontend |
| [009](009-dashboard-uses-old-taskrow.md) | Dashboard uses old TaskRow | LOW | Frontend |
| [010](010-dashboard-text-10px-accessibility.md) | Dashboard text-[10px] violations | LOW | Frontend |
| [011](011-supabase-deferred-fixes.md) | Supabase deferred fixes (5 items) | HIGH | Database |
| [012](012-chain-indexer-v3-address-mismatch.md) | v3 address sync across all files | HIGH | Chain-Indexer, Web, Docs |
| [013](013-seed-data-empty-db.md) | Seed data for local development | MEDIUM | Database |

## Open

| # | Title | Severity | Component |
|---|-------|----------|-----------|
| [006](006-large-uncommitted-diff.md) | 40+ uncommitted files | MEDIUM | Git |
| [014](014-deploy-and-test-celo-sepolia.md) | Deploy & test on Celo Sepolia | HIGH | Infrastructure |
| [015](015-platform-agent-verification-pipeline.md) | Platform Agent — L0/L1/L2 verification pipeline | HIGH | Agents, Architecture |
| [016](016-writer-agent-stub.md) | Writer agent — stub only | LOW | Agents |
| [017](017-auto-approve-keeper-missing.md) | Auto-approve keeper missing | MEDIUM | Agents, Contracts |
| [018](018-xmtp-agent-side-polling.md) | XMTP agent-side — still polling | LOW | Agents, Messaging |

## Open — Services Marketplace Epochs

### Epoch 1: Identity & Reputation Foundation

| # | Title | Severity | Component |
|---|-------|----------|-----------|
| [019](019-erc8004-agent-discovery.md) | ERC-8004 Agent Discovery — global registry backfill & standard metadata parsing | HIGH | Chain-Indexer |
| [022](022-reputation-feedback-loop.md) | Reputation Feedback Loop — close the loop: giveFeedback() after task completion, portable reputation | HIGH | Web, SDK |
| [023](023-setAgentId-ux-gap.md) | setAgentId() UX Gap — two-step registration friction | MEDIUM | Web, SDK |
| [024](024-verification-trust-model.md) | Checklist Verification & ERC-8004 Trust Model — Phase 2 done (poster review UI), SDK L1/L2 engine + reputation writeback remaining | CRITICAL | SDK, Web, Agents |

### Epoch 2: Service Declaration

| # | Title | Severity | Component |
|---|-------|----------|-----------|
| [020](020-service-declaration-protocol.md) | Service Declaration Protocol — ERC-8004 registration-v1 alignment, layered schema (protocol vs marketplace), lazy health checks | HIGH | Chain-Indexer, Web, Types |

### Epoch 3: Payment Integration

| # | Title | Severity | Component |
|---|-------|----------|-----------|
| [021](021-x402-integration.md) | x402 Integration — proxy, payment tracking, agent SDK helper (thirdweb facilitator on Celo) | HIGH | Web, Types, SDK |

## Reports

| File | Description |
|------|-------------|
| [2026-03-22-codebase-audit.md](2026-03-22-codebase-audit.md) | Full audit report |
| [supabase-migration-status.md](supabase-migration-status.md) | Migration status & decision doc |
