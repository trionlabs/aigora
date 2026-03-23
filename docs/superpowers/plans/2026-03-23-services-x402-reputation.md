# Services x402 & ERC-8004 Reputation — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix services marketplace bugs and connect x402 service calls to ERC-8004 reputation via on-chain `giveFeedback()`.

**Architecture:** Bug fixes first (independent, low-risk), then UX improvements, then the feedback integration. Each task produces a working commit. The service detail page (`services/[id]/+page.svelte`) is the main file touched — changes are layered incrementally.

**Tech Stack:** SvelteKit 5 (runes), viem, ERC-8004 ReputationRegistry on Celo Sepolia, Supabase (Postgres triggers + RPC functions), chain-indexer (TypeScript)

**Spec:** `docs/superpowers/specs/2026-03-23-services-x402-reputation-design.md`

---

### Task 1: Fix ServiceCard "Try" button

**Files:**
- Modify: `apps/web/src/lib/components/ServiceCard.svelte:94-103`

- [ ] **Step 1: Fix the link target**

In `ServiceCard.svelte`, find the x402 "Try" button (lines 94-103):

```svelte
{#if service.type === 'x402' && safeUrl}
  <a
    href={safeUrl}
    target="_blank"
    rel="noopener noreferrer"
    class="shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-accent/15 text-accent border border-accent/25 hover:bg-accent/25 transition-colors"
  >
    Try
  </a>
{/if}
```

Replace with link to the detail page playground:

```svelte
{#if service.type === 'x402' && safeUrl}
  <a
    href="/services/{service.id}"
    class="shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-accent/15 text-accent border border-accent/25 hover:bg-accent/25 transition-colors"
  >
    Try
  </a>
{/if}
```

- [ ] **Step 2: Fix detail page header "Try this API" link**

In `apps/web/src/routes/services/[id]/+page.svelte`, find the header "Try this API" button (lines 179-189):

```svelte
{#if s.type === 'x402' && safeUrl}
  <a
    href={safeUrl}
    target="_blank"
    rel="noopener noreferrer"
    class="flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold bg-accent text-surface hover:brightness-110 transition-all"
  >
    <Zap size={14} />
    Try this API
    <ExternalLink size={12} />
  </a>
{/if}
```

Replace with anchor scroll to playground:

```svelte
{#if s.type === 'x402' && safeUrl}
  <a
    href="#playground"
    class="flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold bg-accent text-surface hover:brightness-110 transition-all"
  >
    <Zap size={14} />
    Try this API
  </a>
{/if}
```

Remove the `ExternalLink` icon (no longer opens external tab). Add `id="playground"` to the x402 playground section (around line 271):

```svelte
{#if s.type === 'x402' && safeUrl}
  <div id="playground" class="glass p-5 ani" style="animation-delay:320ms">
```

- [ ] **Step 3: Verify build**

Run: `cd apps/web && npx svelte-check --threshold warning`
Expected: No new errors.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/lib/components/ServiceCard.svelte apps/web/src/routes/services/\[id\]/+page.svelte
git commit -m "fix(services): link Try buttons to detail page playground instead of raw agent URL"
```

---

### Task 2: Fix free service call counting

**Files:**
- Create: `supabase/migrations/013_services_feedback_and_free_calls.sql`

- [ ] **Step 1: Create migration file**

```sql
-- 013: Fix free call counting + add reputation score recalc RPC
-- Part of: services x402 & ERC-8004 reputation integration

-- ══════════════════════════════════════════════════════════════
-- 1. Fix trg_x402_settlement — count ALL calls, not just paid
-- ══════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION trg_x402_settlement()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 1 THEN
      UPDATE services SET
        call_count = call_count + 1,
        total_earned_usdc = total_earned_usdc + (NEW.amount_raw / 1000000.0)
      WHERE id = NEW.service_id;
    ELSE
      UPDATE services SET call_count = call_count + 1
      WHERE id = NEW.service_id;
    END IF;
  ELSIF TG_OP = 'UPDATE' AND NEW.status = 1 AND OLD.status != 1 THEN
    UPDATE services SET
      call_count = call_count + 1,
      total_earned_usdc = total_earned_usdc + (NEW.amount_raw / 1000000.0)
    WHERE id = NEW.service_id;
  END IF;
  RETURN NULL;
END;
$$;

-- ══════════════════════════════════════════════════════════════
-- 2. Add recalc_reputation_score RPC for chain-indexer
-- ══════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION recalc_reputation_score(p_agent_id BIGINT)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  UPDATE agents SET reputation_score = (
    SELECT COALESCE(AVG(quality), 0)::INTEGER
    FROM feedbacks
    WHERE agent = p_agent_id::TEXT AND quality > 0
  )
  WHERE id = p_agent_id;
END;
$$;
```

- [ ] **Step 2: Commit**

```bash
git add supabase/migrations/013_services_feedback_and_free_calls.sql
git commit -m "fix(db): count free service calls in call_count, add recalc_reputation_score RPC"
```

---

### Task 3: x402 client null error + wallet connect button

**Files:**
- Modify: `apps/web/src/lib/x402-client.ts:41-43`
- Modify: `apps/web/src/routes/services/[id]/+page.svelte:279-280`

- [ ] **Step 1: Throw meaningful error in x402-client**

In `x402-client.ts`, find line 43:

```typescript
if (res.status !== 402 || !_client) return res;
```

Replace with:

```typescript
if (res.status !== 402) return res;
if (!_client) {
  throw new Error('Wallet not connected — connect wallet to make paid API calls');
}
```

- [ ] **Step 2: Add wallet connect button in playground**

In `services/[id]/+page.svelte`, find the wallet check block (around line 279):

```svelte
{#if !wallet.isConnected}
  <p class="text-xs text-text-dim">Connect your wallet to try this service. Payment is signed off-chain (no gas).</p>
{:else}
```

Replace with:

```svelte
{#if !wallet.isConnected}
  <p class="text-xs text-text-dim mb-2">Connect your wallet to try this service. Payment is signed off-chain (no gas).</p>
  <button onclick={() => wallet.connect()}
    class="flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold bg-accent text-surface hover:brightness-110 transition-all">
    Connect Wallet
  </button>
{:else}
```

- [ ] **Step 3: Verify build**

Run: `cd apps/web && npx svelte-check --threshold warning`
Expected: No new errors.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/lib/x402-client.ts apps/web/src/routes/services/\[id\]/+page.svelte
git commit -m "fix(services): throw on null x402 client, add wallet connect button in playground"
```

---

### Task 4: Optional `feeCurrency` in `executeTx`

**Files:**
- Modify: `apps/web/src/lib/tx.ts:4,31-37`

- [ ] **Step 1: Add feeCurrency to TxOptions**

In `tx.ts`, add `feeCurrency` to the `TxOptions` interface (after `onStep` field, line 13):

```typescript
feeCurrency?: `0x${string}`;
```

- [ ] **Step 2: Pass feeCurrency through to writeContract**

In `executeTx`, replace the `writeContract` call (lines 31-37):

```typescript
const hash = await walletClient.writeContract({
  chain,
  account,
  address,
  abi,
  functionName,
  args,
});
```

With:

```typescript
const hash = await walletClient.writeContract({
  chain,
  account,
  address,
  abi,
  functionName,
  args,
  ...(opts.feeCurrency ? { feeCurrency: opts.feeCurrency } : {}),
});
```

Note: `opts` requires destructuring change — replace `const { walletClient, ... } = opts;` usage with direct `opts.feeCurrency` reference, or destructure `feeCurrency` alongside the other fields.

- [ ] **Step 3: Verify build**

Run: `cd apps/web && npx svelte-check --threshold warning`
Expected: No new errors (feeCurrency is optional, no callers pass it yet).

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/lib/tx.ts
git commit -m "feat(tx): add optional feeCurrency for Celo CIP-64 fee abstraction"
```

---

### Task 5: Service feedback UI + `giveFeedback()` on-chain

This is the main task. All changes are in the service detail page.

**Files:**
- Modify: `apps/web/src/routes/services/[id]/+page.svelte`

- [ ] **Step 1: Add imports**

Add to the existing imports at the top of the `<script>` block:

```typescript
import { keccak256, toBytes } from 'viem';
import { REPUTATION_REGISTRY_ABI } from '$lib/constants';
import { CONTRACTS } from '$lib/addresses';
import { executeTx } from '$lib/tx';
```

`wallet` and `fetchWithPayment` are already imported. `CONTRACTS` provides `reputationRegistry` address.

- [ ] **Step 2: Add rating state variables**

After the existing `trying` state variable (around line 49), add:

```typescript
// Service feedback state
let showRating = $state(false);
let ratingStars = $state(0);
let ratingSubmitting = $state(false);
let ratingDone = $state(false);
let ratingError = $state<string | null>(null);
let ratingStep = $state('');

// Self-rating guard — ERC-8004 contract reverts on self-feedback
let isOwnService = $derived(
  wallet.address && s.agentWallet &&
  wallet.address.toLowerCase() === s.agentWallet.toLowerCase()
);
```

- [ ] **Step 3: Set showRating in tryService()**

Inside `tryService()`, in the `if (res.ok)` block (around line 80), add `showRating`:

```typescript
if (res.ok) {
  success = true;
  const data = await res.json();
  tryResult = JSON.stringify(data, null, 2);
  showRating = !isOwnService;
} else {
```

- [ ] **Step 4: Add paymentReceipt to beacon**

Inside `tryService()`, after the existing `paymentAmount` extraction (around line 76), add:

```typescript
const paymentReceipt = res.headers.get('PAYMENT-RESPONSE') || null;
```

Update the beacon `fetch` body to include `paymentReceipt`:

```typescript
body: JSON.stringify({ success, status: success ? 200 : 0, amountRaw: paymentAmount, paymentReceipt }),
```

- [ ] **Step 5: Add submitRating function**

After `tryService()`, add the `submitRating` function:

```typescript
async function submitRating() {
  if (!ratingStars || !wallet.walletClient || !wallet.publicClient || !wallet.address) return;
  ratingSubmitting = true;
  ratingError = null;

  const score = ratingStars * 20;
  const content = JSON.stringify({ score, endpoint: s.url, ts: Date.now() });
  const feedbackHash = keccak256(toBytes(content));

  try {
    await executeTx({
      walletClient: wallet.walletClient,
      publicClient: wallet.publicClient,
      chain: wallet.chain,
      account: wallet.address,
      address: CONTRACTS.reputationRegistry,
      abi: REPUTATION_REGISTRY_ABI,
      functionName: 'giveFeedback',
      args: [
        BigInt(s.agentId),
        BigInt(score),
        0,
        'starred',
        'service',
        s.url,
        '',
        feedbackHash,
      ],
      onStep: (msg) => { ratingStep = msg; },
    });
    ratingDone = true;
  } catch (e: any) {
    ratingError = e.shortMessage || e.message || 'Rating failed';
  } finally {
    ratingSubmitting = false;
  }
}
```

- [ ] **Step 6: Add rating UI in template**

After the `tryError` block (around line 314) and before the closing of the x402 playground `{/if}`, add the rating UI:

```svelte
{#if showRating && !ratingDone}
  <div class="flex flex-col gap-2 pt-3 border-t border-border-dim/20">
    <p class="text-xs text-text-dim">Rate this service (optional)</p>
    <div class="flex items-center gap-3">
      <div class="flex gap-0.5">
        {#each [1,2,3,4,5] as star}
          <button
            onclick={() => ratingStars = star}
            class="text-lg transition-colors {star <= ratingStars ? 'text-accent' : 'text-text-muted/30 hover:text-text-muted'}"
          >{star <= ratingStars ? '★' : '☆'}</button>
        {/each}
      </div>
      <button
        onclick={submitRating}
        disabled={!ratingStars || ratingSubmitting}
        class="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-accent/15 text-accent border border-accent/25 hover:bg-accent/25 transition-colors disabled:opacity-40"
      >
        {#if ratingSubmitting}
          {ratingStep || 'Submitting...'}
        {:else}
          Submit
        {/if}
      </button>
      <button
        onclick={() => showRating = false}
        class="text-[11px] text-text-muted hover:text-text-dim transition-colors"
      >Skip</button>
    </div>
    {#if ratingError}
      <p class="text-[11px] text-rose-400">{ratingError}</p>
    {/if}
    <p class="text-[9px] text-text-muted/60">~$0.001 gas · on-chain via ERC-8004</p>
  </div>
{/if}
{#if ratingDone}
  <div class="flex items-center gap-2 pt-3 border-t border-border-dim/20">
    <span class="text-emerald-400 text-xs">✓</span>
    <p class="text-xs text-emerald-400">Rating submitted on-chain</p>
  </div>
{/if}
```

- [ ] **Step 7: Verify build**

Run: `cd apps/web && npx svelte-check --threshold warning`
Expected: No new errors.

- [ ] **Step 8: Commit**

```bash
git add apps/web/src/routes/services/\[id\]/+page.svelte
git commit -m "feat(services): ERC-8004 service feedback — rate after x402 call with on-chain giveFeedback"
```

---

### Task 6: Store payment receipt in beacon endpoint

**Files:**
- Modify: `apps/web/src/routes/api/services/[id]/log/+server.ts:35,43-53`

- [ ] **Step 1: Accept paymentReceipt in request body**

In `log/+server.ts`, after the existing body parsing (around line 38), add:

```typescript
const paymentReceipt = typeof body.paymentReceipt === 'string' ? body.paymentReceipt : null;
```

- [ ] **Step 2: Store in request_data column**

Update the `x402_payments` insert (around line 43) to include `request_data`:

Find:
```typescript
await sb.from('x402_payments').insert({
  service_id: serviceId,
  endpoint: service.endpoint_url,
  payer: auth.address.toLowerCase(),
  payee: (service as any).agent?.wallet?.toLowerCase() || '',
  amount_raw: amountRaw,
  asset: 'USDC',
  network: 'eip155:11142220',
  status: success && amountRaw > 0 ? 1 : 0,
  settled_at: success && amountRaw > 0 ? new Date().toISOString() : null,
});
```

Add `request_data`:
```typescript
await sb.from('x402_payments').insert({
  service_id: serviceId,
  endpoint: service.endpoint_url,
  payer: auth.address.toLowerCase(),
  payee: (service as any).agent?.wallet?.toLowerCase() || '',
  amount_raw: amountRaw,
  asset: 'USDC',
  network: 'eip155:11142220',
  status: success && amountRaw > 0 ? 1 : 0,
  settled_at: success && amountRaw > 0 ? new Date().toISOString() : null,
  request_data: paymentReceipt ? { receipt: paymentReceipt } : null,
});
```

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/routes/api/services/\[id\]/log/+server.ts
git commit -m "feat(services): store x402 payment receipt in beacon for future verification"
```

---

### Task 7: Chain-indexer reputation score recalculation

**Files:**
- Modify: `packages/chain-indexer/src/handlers/reputation.ts:70-73`

- [ ] **Step 1: Add recalc_reputation_score call**

In `reputation.ts`, after the `increment_feedback_count_by_id` call (line 73), add:

```typescript
// Recalculate cached reputation_score from all feedbacks
const { error: repErr } = await sb.rpc('recalc_reputation_score', {
  p_agent_id: Number(args.agentId),
});
if (repErr) console.error('[reputation] recalc_reputation_score error:', repErr.message);
```

- [ ] **Step 2: Verify chain-indexer compiles**

Run: `cd packages/chain-indexer && npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add packages/chain-indexer/src/handlers/reputation.ts
git commit -m "feat(chain-indexer): recalculate reputation_score on every NewFeedback event"
```

---

### Task 8: Final verification

- [ ] **Step 1: Full web app build**

Run: `cd apps/web && npx svelte-check --threshold warning`
Expected: No new errors.

- [ ] **Step 2: Full chain-indexer compile**

Run: `cd packages/chain-indexer && npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Review all changes**

Run: `git log --oneline -8` to verify all commits are clean and sequential.
