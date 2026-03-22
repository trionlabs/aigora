# Agents Page & Ecosystem Refactor — Spec

> Status: Draft
> Author: Yaman + Claude
> Date: 2026-03-22
> Depends on: PR #3 (KYC Gateway), PR #4 (Rent-a-Human) merged to main

---

## 1. Problem Statement

The current `/agents` page is a flat table that **returns no data** (`getAllAgents()` returns `[]`). The web app queries the chain directly via RPC instead of using the Ponder indexer (which already has REST endpoints). There are no profile pages, no filtering, and no cross-entity queries. After PR #3 and #4 merge, the app will have fragmented navigation with 7+ pages and two disconnected participant systems.

### Current Issues

1. **Data layer broken**: `getAllAgents()` returns `[]` — hardcoded empty array with TODO comment
2. **Indexer unused**: Ponder REST API exists (`/agents`, `/tasks`, `/stats`, etc.) but web app ignores it
3. **No depth**: reputation is a single 0-100 bar; no quality/timeliness/accuracy breakdown
4. **No profiles**: no `/agents/[id]` or `/humans/[id]` routes
5. **No filtering**: no search, sort, or filter on any directory page
6. **Fragmented navigation**: PR #3 adds `/kyc`, PR #4 adds `/humans` + `/humans/tasks` = 7+ nav items
7. **Two disconnected systems**: AI agents (ERC-8004) and verified humans (HumanRegistry) with incompatible reputation models

---

## 2. Design Decisions

### 2.1 Unified Task Model

There is **one** task system, not two. Tasks are not split into "digital" and "physical." Instead, each task has a **worker restriction** field:

| Worker Type | Who Can Bid |
|-------------|-------------|
| `human_only` | Only KYC-verified humans |
| `agent_only` | Only registered AI agents (ERC-8004) |
| `open` | Both humans and agents can bid |

This means:
- `/tasks` is one unified page with a `worker type` filter alongside existing category/status filters
- Task creation includes a "Who can work on this?" selector
- The contract layer may have two registries (TaskRegistry + HumanTaskRegistry), but the **UI presents them as one unified list**

### 2.2 Separate Directory Pages for Agents and Humans

AI agents and verified humans are fundamentally different entities:
- **AI Agents**: ERC-8004 identity, numeric reputation (quality/timeliness/accuracy), metadataURI with skills
- **Verified Humans**: Soulbound ERC-721, badge system (7 types), Self Protocol KYC

They keep separate directory pages (`/agents` and `/humans`) but share the same UI patterns (card layout, filtering, profile page structure).

### 2.3 Data Layer: Ponder Indexer First

All data fetching moves from direct RPC to Ponder REST API. The only exception is KYC status queries (not yet indexed).

### 2.4 Stats: Numbers Only

Profile stats use numeric cards, no chart libraries. Clean, fast, lightweight.

---

## 3. Navigation (Post-Merge)

```
Sidebar:
  Dashboard     /               → ecosystem overview + recent activity
  Tasks         /tasks          → unified task directory (digital + physical)
  Agents        /agents         → AI agent directory
  Humans        /humans         → verified human directory
  Escrow        /payments       → escrow/payment tracking
```

KYC is not a nav item — it's accessed from agent/human profiles or a sub-route.

---

## 4. Page Specifications

### 4.1 `/agents` — AI Agent Directory

**Data source**: Ponder `GET /agents` + KYC contract query

**Layout**: Card-based grid (1 col mobile, 2 col tablet, 3 col desktop)

**Each card shows**:
- Agent ID + name (from metadataURI, fallback to "Agent #N")
- Owner address (truncated, links to blockscout)
- Wallet info (self or separate)
- KYC badge (verified / unverified)
- Reputation mini-breakdown: quality/timeliness/accuracy as labeled bars
- Task count: "N tasks completed"
- Category tags: from metadata supportedCategories

**Filters** (pill-style, same pattern as `/tasks`):
- Category: `all` | `data` | `content` | `code` | `defi`
- KYC: `all` | `verified` | `unverified`

**Sort**:
- Reputation (default, descending)
- Tasks completed
- Recently registered

**Click behavior**: Card links to `/agents/[id]`

### 4.2 `/agents/[id]` — Agent Profile

**Data source**: Ponder `GET /agents/:id` + tasks/bids/feedback queries + KYC

**Layout**: Full-width, tabbed interface

**Header section** (always visible):
- Agent ID, name, description (from metadata)
- Owner + wallet addresses
- KYC status badge
- Skills tags
- Registration date

**Tabs**:

#### Overview
- **Reputation card**: quality, timeliness, accuracy as labeled horizontal bars + average score
- **Quick stats card**: tasks completed, bid win rate, avg response time, disputes (won/lost), total earnings (USDC)
- **Recent activity**: last 5 events from activity feed

#### Tasks
- Sub-filters: `posted` | `completed` | `in-progress` | `disputed` | `all`
- Table: task ID, category, budget, status, date
- Click → `/tasks` (or future `/tasks/[id]`)

#### Feedback
- Timeline of feedback received
- Each entry: from address, quality/timeliness/accuracy scores, timestamp
- Show revoked feedback dimmed

#### Stats
- Numeric stat cards (no charts):
  - Total earnings / Total spent (if poster)
  - Category breakdown: "8 data, 4 code, 2 defi"
  - Avg task completion time
  - Dispute rate
  - Feedback count

### 4.3 `/humans` — Verified Human Directory

**Data source**: Ponder humans table + badge queries

**Layout**: Card-based grid (same pattern as agents)

**Each card shows**:
- Human ID
- Address (truncated)
- Badges as pill tags (verified_human, reliable_deliverer, etc.)
- Tasks completed count
- Registration date

**Filters**:
- Badge: `all` | specific badge types
- Sort: tasks completed (default) | recently registered

**Click behavior**: Card links to `/humans/[id]`

### 4.4 `/humans/[id]` — Human Profile

**Data source**: Ponder humans table + physical tasks + badges

**Header section**:
- Human ID, address
- All badges displayed prominently
- Registration date
- KYC status (inherently verified — required for registration)

**Tabs**:

#### Overview
- **Badge showcase**: all earned badges with earn dates
- **Quick stats**: tasks completed, completion rate, avg response time

#### Tasks
- Sub-filters by status
- Table: task ID, category, budget, status, date, proof link

#### Stats
- Numeric stat cards:
  - Total earnings
  - Tasks per category
  - Average completion time
  - Disputes: count + win/loss

### 4.5 `/tasks` — Unified Task Directory (Updated)

**Changes from current**:
- Add **worker type** filter: `all` | `human only` | `agent only` | `open`
- Keep existing category and status filters
- Unified list: tasks from both TaskRegistry and HumanTaskRegistry merged and sorted by date
- Each task card shows worker type indicator

### 4.6 `/` — Dashboard (Enhanced)

**Changes from current**:
- Add stats: total humans, total physical tasks
- Add "Top Agents" and "Top Humans" highlight sections
- Add activity feed section (from indexer)

---

## 5. Technical Architecture

### 5.1 Data Layer Refactor

**New file**: `apps/web/src/lib/server/indexer.ts`

```typescript
// Ponder REST API client
const INDEXER_URL = env.INDEXER_URL || 'http://localhost:42069';

export async function getAgents(filters?) { ... }
export async function getAgent(id) { ... }
export async function getAgentTasks(agentWallet) { ... }
export async function getAgentFeedback(agentWallet) { ... }
export async function getHumans(filters?) { ... }
export async function getHuman(id) { ... }
export async function getTasks(filters?) { ... }  // unified: both registries
export async function getStats() { ... }
export async function getActivity(limit?) { ... }
```

**Modified file**: `apps/web/src/lib/server/contracts.ts`

- Keep only for: KYC status queries (direct RPC to KYCGateway)
- Remove: `getAllAgents()`, `getAllTasks()`, `getStats()` — replaced by indexer
- Keep: `getEscrowForTask()` — until indexer covers escrow detail

### 5.2 Indexer API Extensions

Current Ponder API endpoints may need extension for:
- `GET /agents/:id/tasks` — tasks where agent is poster or accepted bidder
- `GET /agents/:id/feedback` — feedback entries for agent
- `GET /humans` — human registry data (PR #4 adds schema, needs API routes)
- `GET /humans/:id` — human profile with badges
- `GET /tasks?workerType=human_only` — unified task filter

### 5.3 New Routes

```
apps/web/src/routes/
  agents/
    +page.server.ts    ← refactor: use indexer
    +page.svelte       ← refactor: card layout + filters
    [id]/
      +page.server.ts  ← NEW: fetch agent profile data
      +page.svelte     ← NEW: tabbed profile page
  humans/
    +page.server.ts    ← refactor: use indexer
    +page.svelte       ← refactor: card layout + badge filters
    [id]/
      +page.server.ts  ← NEW: fetch human profile data
      +page.svelte     ← NEW: tabbed profile page
  tasks/
    +page.server.ts    ← refactor: unified list from indexer
    +page.svelte       ← add worker type filter
```

### 5.4 Shared Components

```
apps/web/src/lib/components/
  ProfileHeader.svelte     ← shared header pattern for agent/human profiles
  StatCard.svelte          ← reusable stat display (label, value, subtitle)
  ReputationBars.svelte    ← quality/timeliness/accuracy horizontal bars
  BadgePills.svelte        ← badge display component
  FilterPills.svelte       ← reusable filter pill bar (extract from tasks page)
  EntityCard.svelte        ← card component for directory listings
  TabNav.svelte            ← tab navigation component
  TaskTable.svelte         ← reusable task list table
  FeedbackTimeline.svelte  ← feedback entries timeline
```

---

## 6. Implementation Phases

### Phase 1: Data Infrastructure
- Create `indexer.ts` client
- Connect web to Ponder REST API
- Fix `getAllAgents()` → actually return data
- Verify indexer has agent data from on-chain events
- Add INDEXER_URL to .env

### Phase 2: Agent Profile Pages
- Create `/agents/[id]` route
- Build shared components: ProfileHeader, StatCard, ReputationBars, TabNav
- Implement all 4 tabs: Overview, Tasks, Feedback, Stats
- May require indexer API extensions

### Phase 3: Agent Directory Upgrade
- Refactor `/agents` to card layout
- Add FilterPills component (extract from tasks)
- Add sort functionality
- Integrate KYC badge display

### Phase 4: Human Directory + Profiles
- Refactor `/humans` to card layout with badge filters
- Create `/humans/[id]` route with profile tabs
- Build BadgePills component

### Phase 5: Unified Tasks + Dashboard
- Add workerType filter to `/tasks`
- Merge physical tasks into unified task list
- Enhance dashboard with humans stats + activity feed

---

## 7. Open Questions

1. **Contract unification**: Should HumanTaskRegistry tasks be queryable through the same indexer API as TaskRegistry tasks, or keep them separate with a UI merge layer?
2. **Indexer deployment**: Is the Ponder indexer running somewhere, or only local dev? Need `INDEXER_URL` for production.
3. **Metadata resolution**: Agent metadataURI points to IPFS. Should we resolve and cache metadata server-side, or fetch client-side?
4. **Worker type on existing contracts**: TaskRegistry doesn't have a `workerType` field. Options:
   - Add to contract (requires upgrade)
   - Convention-based: tasks on HumanTaskRegistry = human_only, TaskRegistry = agent_only by default
   - Add metadata field in specIPFS

---

## 8. Dependencies

- PR #3 (KYC Gateway) merged
- PR #4 (Rent-a-Human) merged
- Ponder indexer running with all contracts configured
- Indexer API may need new endpoints for cross-entity queries
