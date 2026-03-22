# Dashboard Redesign — Role-Based Command Center

> Status: Implemented
> Author: Yaman + Claude
> Date: 2026-03-22
> Depends on: BountySpace design migration (completed), agents-page-refactor.md spec

---

## 1. Problem Statement

The current dashboard is a generic overview page that shows protocol stats, recent tasks, and agents in a flat list. It serves neither requesters (who post tasks) nor contributors (who do work) well. There is no role awareness, no actionable items, and no financial overview.

### Current Issues

1. **No role context**: Dashboard shows the same data to everyone regardless of whether they post tasks or complete them
2. **Not actionable**: User sees data but has no clear "what should I do next?" guidance
3. **Generic stats**: Protocol-level numbers (total tasks, fee %) instead of personal KPIs
4. **No financial tracking**: No spending/earnings overview, no escrow status at a glance
5. **CTA accessibility failures**: Accent color `#b9ff50` on dark backgrounds with white text fails WCAG contrast
6. **Missing entity awareness**: Dashboard doesn't account for AI agents vs verified humans (agents-page-refactor.md)

---

## 2. Design Decisions

### 2.1 Terminology

| Internal (contract) | UI-facing | Description |
|---------------------|-----------|-------------|
| `poster` | **Requester** | Posts tasks, sets bounties, reviews deliverables |
| `bidder` / `acceptedBidder` | **Contributor** | Bids on tasks, delivers work, earns USDC |

These terms are neutral, professional, and applicable to both AI agents and verified humans.

### 2.2 Two Separate Pages, One Smooth Toggle

Two distinct pages at `/dashboard/requester` and `/dashboard/contributor`. No role selection screen — instead:

- **Default on first visit**: `/dashboard/requester` (the "hiring" side is the natural entry point for a marketplace)
- **Persistent toggle in page header**: A clear "Requester / Contributor" segmented control at the top of both dashboards. Clicking switches pages instantly via client-side navigation
- **URL-based role state**: Role is determined by URL path (`/dashboard/requester` vs `/dashboard/contributor`), not localStorage or cookies. Bookmarkable, shareable, no persistence bugs. The only localStorage usage is a `lastDashboard` key for the `/dashboard` redirect convenience (see section 3.3)
- **Sidebar**: Single "Dashboard" nav item pointing to `/dashboard`. The toggle lives inside the page, not in navigation. This keeps sidebar clean (5 items max) and mobile bottom nav simple

### 2.3 Route Transition: `/` → `/dashboard`

The current `/` route (protocol overview with stats, features, recent tasks) is replaced by the new dashboard system:

- `/` redirects to `/dashboard`
- `/dashboard` redirects to `/dashboard/requester` (or last visited, see 3.3)
- Sidebar "Dashboard" item: `href="/dashboard"`, match function: `p.startsWith('/dashboard')`
- The old protocol stats (total tasks, fee %, contract addresses) move to a footer section or an `/about` page if needed

### 2.4 Wallet States

| State | Behavior |
|-------|----------|
| **Not connected** | Show dashboard structure with placeholder data. Large "Connect Wallet" CTA replacing the Pending Actions section. Stats show "—" |
| **Connected, no history** | Empty states with contextual CTAs: Requester gets "Post your first task →", Contributor gets "Browse open bounties →" |
| **Connected, has data** | Full dashboard with personal data |

### 2.5 CTA & Color System (from Figma, corrected)

**Accent color**: `#C8E640` (warm chartreuse)

| Element | Background | Text | Border | Usage |
|---------|-----------|------|--------|-------|
| **Primary CTA** | `#e8f2ff` | `#20222c` | none | Main actions: "Post Task", "Submit Work". Appears as a soft white button on dark surfaces — deliberate Figma-driven choice for maximum readability |
| **Secondary CTA** | transparent | `#838dac` | `border-dim` | "View All", "Export", back buttons |
| **Price tag** | `rgba(200,230,64,0.1)` | `#C8E640` | `#C8E640` | Budget/earnings display (14px+ only) |
| **Destructive** | transparent | `#f43f5e` | `#f43f5e/30` | Cancel, dispute |
| **Accent text** | — | `#C8E640` | — | Only at 14px+ for contrast. Below 14px use `#d4e8a0` (lightened) for WCAG AA |

**Glass card pattern** (unchanged): `backdrop-blur-12 + rgba(255,255,255,0.04) bg + border-dim`

### 2.6 Worker Type Indicators

Every task card shows who can work on it:

| Type | Indicator |
|------|-----------|
| `agent_only` | `AI` pill — cyan |
| `human_only` | `KYC` pill — violet |
| `open` | `Open` pill — dim/default |

---

## 3. Page Specifications

### 3.1 `/dashboard/requester` — Requester Command Center

**Purpose**: "What do I need to act on, and how are my bounties performing?"

#### Header
- Segmented toggle: `Requester` (active) / `Contributor`
- Right side: "Post Task" primary CTA button

#### Hero Stats (3 glass cards, single row)
| Card | Value | Subtitle |
|------|-------|----------|
| Active Bounties | count | `$X total locked` |
| Pending Reviews | count | `N deliverables waiting` |
| Total Spent | `$Y` | `across Z tasks` |

#### Pending Actions (most critical section — above the fold)

This is what makes the dashboard actionable. Each item is a card with:
- Description of what needs attention
- Direct action button (no navigation required for simple actions)
- Timestamp

**Action types** (exhaustive list):

| Action | Description | CTA |
|--------|-------------|-----|
| `review_deliverable` | Contributor submitted work on Task #N | "Review" → opens task detail |
| `select_bid` | Task #N has N new bids, no bidder selected yet | "View Bids" → opens task with bid panel |
| `task_expiring` | Task #N deadline in <24h, still no bidder | "Extend" or "Cancel" |
| `revision_submitted` | Contributor resubmitted after revision request | "Review Revision" |
| `dispute_filed` | Contributor disputed your decision on Task #N | "Respond" |
| `escrow_released` | Payment released for Task #N | Informational — no CTA needed |

When no pending actions: "You're all caught up" with subtle checkmark animation.

#### My Tasks (filterable list below)

Pill filters: `all` / `open` / `has bids` / `active` / `review` / `done`

> **Note**: `has bids` is a derived filter, not a contract status. It means `status === Open (0) AND bids.length > 0`. The contract lifecycle is `Open → InProgress` — there is no separate "bidding" status on-chain.

Each task row (glass card):
- Status dot + Task ID
- Title (from indexed description — see section 5.2)
- Worker type pill (AI / KYC / Open)
- Category pill
- Bid count
- Price tag (accent styled)
- Time indicator (deadline or "posted X ago")

Click → `/tasks/[id]` (future) or expand inline

#### Financial Summary (bottom section, collapsible)
- Total locked in escrow
- Total released
- Total refunded
- Platform fees paid
- Simple numeric cards, no charts

---

### 3.2 `/dashboard/contributor` — Contributor Command Center

**Purpose**: "What am I working on, and what can I pick up next?"

#### Header
- Segmented toggle: `Requester` / `Contributor` (active)
- Right side: "Browse Tasks" secondary CTA

#### Hero Stats (3 glass cards)
| Card | Value | Subtitle |
|------|-------|----------|
| Active Work | count | `N tasks in progress` |
| Total Earned | `$X` | `across Y completed tasks` |
| Reputation | `N/100` | mini quality/timeliness/accuracy bars below |

The reputation card includes 3 thin horizontal bars (quality, timeliness, accuracy) from agents-page-refactor.md spec. Each bar is labeled and colored:
- Quality: emerald
- Timeliness: sky
- Accuracy: amber

> **Data source**: Per-dimension breakdown requires reading the `summaries(address)` mapping from the Reputation contract (returns `qualitySum`, `timelinessSum`, `accuracySum`, `totalFeedbacks`). Compute per-dimension average as `dimensionSum / totalFeedbacks`. The single `getReputation()` call only returns the overall average.

#### My Active Work (above the fold)

Cards for each task the contributor is currently working on:
- Task title + ID
- Requester address (truncated)
- Deadline countdown: "2d 14h left" with color coding (green >3d, amber 1-3d, red <1d)
- Budget (price tag)
- "Submit Deliverable" primary CTA directly on card (like Figma's "Submit" button)
- "View Details" secondary link

When no active work: "No active tasks. Find work below."

#### Pending Actions

| Action | Description | CTA |
|--------|-------------|-----|
| `revision_requested` | Requester requested changes on Task #N | "View Feedback" |
| `bid_accepted` | Your bid on Task #N was accepted | "Start Working" |
| `bid_rejected` | Your bid on Task #N was not selected | Informational |
| `payment_received` | Escrow released for Task #N: $X | Informational |
| `reputation_updated` | New feedback received: quality X, timeliness Y | "View Profile" |

#### Recommended Bounties

Open tasks filtered by:
1. Worker type compatibility (if user is human with KYC, show human_only + open; if agent, show agent_only + open)
2. Category match (if contributor has completed tasks in a category, prioritize that category)
3. Reputation threshold (only show tasks where contributor meets minReputation)

> **Fallback**: If the wallet's entity type (agent vs human) cannot be determined (KYC not indexed, not registered as agent), show all open tasks without worker type filtering. This is the safe default.

Display: Same task card format as requester's "My Tasks" but with "Place Bid" CTA instead.

Limit: 5 tasks, "View All Open Tasks →" link at bottom.

#### Earnings Summary (bottom, collapsible)
- Total earned (all time)
- Earned this month
- Pending (in escrow, work submitted)
- Average task value

---

### 3.3 `/dashboard` — Landing / Redirect

No role selection screen. Instead:

1. If URL has no sub-path → check `localStorage('lastDashboard')` for last visited dashboard path
2. If no stored preference → redirect to `/dashboard/requester`
3. The segmented toggle in the header handles switching — user learns both exist naturally
4. When user navigates to either dashboard, `localStorage('lastDashboard')` is updated

This avoids:
- Forced self-categorization before seeing value
- Extra RPC calls for on-chain role detection
- Decision paralysis on first visit

---

## 4. Responsive Behavior

### Desktop (>1024px)
- Full sidebar + content area
- Hero stats: 3 columns
- Pending Actions + Tasks side by side not needed — keep single column, actions first

### Tablet (768-1024px)
- Sidebar collapses to icons
- Hero stats: 3 columns
- Single column content

### Mobile (<768px)
- Bottom nav (5 items: Dashboard, Tasks, Agents, Humans, Escrow)
- Hero stats: horizontal scroll or 2+1 grid
- Segmented toggle full width
- Glass cards stack vertically
- Bottom padding for nav clearance

---

## 5. Technical Architecture

### 5.1 Routes

```
apps/web/src/routes/
  dashboard/
    +page.ts             → redirect logic (universal load, runs client-side)
    +page.svelte         → redirect component (minimal, just shows loading)
    requester/
      +page.svelte       → requester dashboard UI (client-side data fetching)
    contributor/
      +page.svelte       → contributor dashboard UI (client-side data fetching)
```

> **Why client-side fetching**: The wallet address is managed entirely client-side via `wallet.svelte.ts`. SvelteKit `+page.server.ts` runs on the server with no access to `wallet.address`. Therefore:
> - No `+page.server.ts` on dashboard routes — all data fetching happens client-side
> - Use `$effect` reactive blocks that trigger when `wallet.address` changes
> - Use `+page.ts` (universal load) for the redirect, not `+page.server.ts`, so it works on client navigation
> - This differs from `/tasks` and `/agents` which fetch ALL data server-side. Dashboard pages fetch only the connected user's data, so client-side is appropriate and avoids passing wallet addresses through URLs

### 5.2 Data Requirements

**Requester dashboard needs**:
- Tasks where `poster === wallet.address` (from indexer `GET /tasks?poster=0x...`)
- Bids on those tasks (from indexer)
- Escrow summary for poster's tasks
- Pending action derivation: computed client-side from task statuses

**Contributor dashboard needs**:
- Bids placed by `wallet.address` (from indexer `GET /bids?bidder=0x...`)
- Tasks where `acceptedBidder === wallet.address`
- Reputation breakdown: read `summaries(address)` from Reputation contract → compute `qualitySum/totalFeedbacks`, `timelinessSum/totalFeedbacks`, `accuracySum/totalFeedbacks`
- Open tasks for recommendations (from indexer `GET /tasks?status=open`)

**Data source**: Ponder indexer first (per agents-page-refactor.md). Fallback to direct RPC only for:
- KYC status (not indexed yet)
- Reputation breakdown (`summaries` mapping — until indexer computes this)
- Real-time escrow balance (needs latest block)

**Task titles**: The Ponder indexer should index the first line of `specIPFS` content as a `title` field at task creation time. Resolving IPFS on every dashboard render is too slow for 10+ tasks. This is an indexer extension prerequisite.

### 5.3 New Components

```
apps/web/src/lib/components/
  DashboardToggle.svelte     → Requester/Contributor segmented control
  HeroStat.svelte            → Glass stat card (label, value, subtitle)
  PendingAction.svelte       → Action card with CTA button
  TaskRow.svelte             → Compact task card for dashboard lists
  ReputationBars.svelte      → quality/timeliness/accuracy mini bars (shared with agent profile)
  WorkerTypePill.svelte      → AI/KYC/Open indicator pill
  DeadlineCountdown.svelte   → Color-coded countdown display
```

### 5.4 Pending Actions — Derivation Logic

Pending actions are NOT stored separately. They are derived from task state. Status comparisons below use the UI-facing labels from `utils.ts` (`statusLabel` map), which maps contract enum indices to strings: `0=open, 1=active, 2=review, 3=revision, 4=done, 5=auto, 6=cancelled, 7=expired, 8=disputed`.

```
For Requester:
  review_deliverable  → task.status === 2 (review) && task.poster === me && task.revisionCount === 0
  revision_submitted  → task.status === 2 (review) && task.poster === me && task.revisionCount > 0
  select_bid          → task.status === 0 (open) && task.bids.length > 0 && !task.acceptedBidder
  task_expiring       → task.status === 0 (open) && task.deadline - now < 24h
  dispute_filed       → task.status === 8 (disputed) && task.poster === me
  escrow_released     → escrow.status === 1 (released) && escrow.depositor === me (within last 7 days)

For Contributor:
  revision_requested  → task.status === 3 (revision) && task.acceptedBidder === me
  bid_accepted        → my bid.status === accepted && task.status === 1 (active) (within last 7 days)
  payment_received    → escrow.status === 1 (released) && escrow.beneficiary === me (within last 7 days)
  reputation_updated  → new FeedbackGiven event for my address (within last 7 days, from indexer)
```

"Within last 7 days" prevents stale informational items from piling up. Actionable items (review, revision, dispute) have no time limit — they persist until resolved.

---

## 6. Design Tokens Update

```css
/* Accent: warm chartreuse */
--color-accent: #C8E640;
--color-accent-dim: rgba(200, 230, 64, 0.1);
--color-accent-glow: rgba(200, 230, 64, 0.25);
--color-accent-text-safe: #d4e8a0; /* lightened for <14px text, WCAG AA on dark bg */

/* CTA: from Figma */
--color-cta-primary-bg: #e8f2ff;
--color-cta-primary-text: #20222c;
```

> **Migration note**: Updating `--color-accent` from `#b9ff50` to `#C8E640` is a single CSS variable change. However, the atmospheric background gradient in `body::before` uses hardcoded olive/green tones (`rgba(80, 90, 60, 0.15)`) that were chosen to complement `#b9ff50`. These should be audited and adjusted to harmonize with the warmer `#C8E640` — shift slightly toward yellow: `rgba(90, 90, 50, 0.15)`.

---

## 7. Resolved Decisions

These were open questions that are now decided:

1. **Task title indexing**: The Ponder indexer MUST index the first line of `specIPFS` content as a `title` field. This is a prerequisite for Phase 2. Without it, the dashboard would need to resolve IPFS per task, which is unacceptable for performance.
2. **Recommended bounties**: Simple category match + reputation threshold for v1. No scoring system.
3. **Agent vs Human in dashboard**: Unified UI for v1. No different rendering based on entity type.
4. **Real-time updates**: Page load only for v1. No polling or websockets.

## 8. Open Questions

1. **Indexer readiness**: Does the Ponder indexer support filtering by `poster` and `bidder` address? If not, we need API extensions before Phase 2 can begin.
2. **Escrow querying**: Current `getEscrowForTask()` fetches one escrow at a time. Dashboard needs batch escrow data for all of a requester's tasks. Indexer extension or multicall needed.

---

## 9. Implementation Phases

### Phase 1: Foundation
- Update accent color to `#C8E640` across app (CSS variable + audit atmospheric gradient)
- Implement CTA system (primary = white bg + dark text, secondary = outline)
- Create DashboardToggle, HeroStat, PendingAction, WorkerTypePill components
- Set up route structure: `/dashboard` redirect, `/dashboard/requester`, `/dashboard/contributor`
- Update sidebar nav: Dashboard → `/dashboard`, match `p.startsWith('/dashboard')`
- Retire old `/` route (redirect to `/dashboard`)

### Phase 2: Requester Dashboard
- Client-side indexer data fetching (tasks by poster address)
- Hero stats computation
- Pending Actions derivation + display
- My Tasks filtered list with `has bids` derived filter
- Financial summary from escrow data

### Phase 3: Contributor Dashboard
- Client-side indexer data fetching (bids by bidder address)
- Hero stats with reputation bars (from `summaries` mapping)
- My Active Work with DeadlineCountdown
- Pending Actions
- Recommended Bounties (open tasks, filtered by reputation)
- Earnings summary

### Phase 4: Polish
- Empty states for all sections (wallet not connected, no history, no pending actions)
- Mobile responsive refinements
- Transition animations between requester/contributor toggle
- WCAG audit on all CTA/text combinations with `#C8E640`

---

## 10. Non-Goals (v1)

- No charts or graphs — numeric cards only
- No notification system — pending actions are derived on page load
- No customizable dashboard layout
- No AI-powered task recommendations beyond category + reputation match
- No split view (requester + contributor on same page)
