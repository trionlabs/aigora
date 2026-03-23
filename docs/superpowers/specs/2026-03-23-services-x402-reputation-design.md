# Services x402 & ERC-8004 Reputation Integration

## Problem

The services marketplace is disconnected from ERC-8004's trust layer. Six issues break the end-to-end flow:

1. **ServiceCard "Try" button** links directly to agent URL — browser shows raw 402 JSON
2. **Free service calls** never increment `call_count` — trigger only fires on `status=1`
3. **"Try It" playground** shows "Connect your wallet" text but no connect button
4. **x402 client null** when wallet disconnected — `fetchWithPayment` silently returns raw 402 response
5. **No service feedback** — x402 calls never feed into ERC-8004 reputation
6. **`agents.reputation_score`** is a dead column — set to 0 at registration, never updated

## ERC-8004 Design Principles

From the official best practices and spec:

- **Per-interaction feedback** from the actual caller (`msg.sender`), not the platform
- **Tag-based categorization**: `tag1='starred'` for quality, `tag2='service'` to distinguish from task feedback
- **5-star → 0-100 mapping**: 1★=20, 2★=40, 3★=60, 4★=80, 5★=100
- **Self-feedback blocked** at contract level (owner cannot rate own agent)
- **`getSummary(agentId, clients, tag1, tag2)`** filters by tag — enables service-only vs all-reputation views
- **`endpoint` field** records which service URL was rated

Reference: ERC-8004 Best Practices — "Submit honest feedback after every interaction"

## Celo Gas Considerations

| Caller | Wallet | Gas Payment | feeCurrency |
|--------|--------|-------------|-------------|
| Human (web) | MetaMask | ~$0.001 CELO | Not supported (MetaMask limitation) |
| Agent (SDK) | Private key + viem | USDC via CIP-64 | Supported |
| Future (mobile) | MiniPay/Valora | USDC via CIP-64 | Supported |

MetaMask does not support Celo's `feeCurrency` field. Web app users pay gas in CELO (negligible cost). SDK agents can use `feeCurrency` with the USDC adapter (`0x4822e58de6f5e485eF90df51C41CE01721331dC0` on Sepolia).

`executeTx` gains an optional `feeCurrency` parameter for SDK/future wallet compatibility, but the web UI does not set it by default.

---

## Changes

### 1a. ServiceCard "Try" button → link to detail page

**File**: `apps/web/src/lib/components/ServiceCard.svelte`

Current (broken):
```svelte
<a href={safeUrl} target="_blank" ...>Try</a>
```

Fixed — link to playground on detail page:
```svelte
<a href="/services/{service.id}" ...>Try</a>
```

Remove `target="_blank"` and `rel="noopener noreferrer"`. The x402 playground on the detail page handles payment correctly via `fetchWithPayment()`.

**Also fix**: The detail page header (`services/[id]/+page.svelte` lines 179-189) has a "Try this API" button that also links directly to `safeUrl` with `target="_blank"`. Same problem — replace with anchor scroll to the playground section:
```svelte
<a href="#playground" class="...">
  <Zap size={14} /> Try this API
</a>
```
Add `id="playground"` to the x402 playground section div.

### 1b. Free service calls increment `call_count`

**File**: `supabase/migrations/013_services_feedback_and_free_calls.sql` (new migration)

Current trigger only fires on `status=1` (settled/paid). Free calls use `status=0` — their `call_count` is never incremented.

Use `TG_OP` to distinguish INSERT from UPDATE explicitly (avoids ambiguous `OLD` references on INSERT):

```sql
CREATE OR REPLACE FUNCTION trg_x402_settlement()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 1 THEN
      -- Paid call: increment count + add earnings
      UPDATE services SET
        call_count = call_count + 1,
        total_earned_usdc = total_earned_usdc + (NEW.amount_raw / 1000000.0)
      WHERE id = NEW.service_id;
    ELSE
      -- Free/failed call: increment count only
      UPDATE services SET call_count = call_count + 1
      WHERE id = NEW.service_id;
    END IF;
  ELSIF TG_OP = 'UPDATE' AND NEW.status = 1 AND OLD.status != 1 THEN
    -- Status changed to settled: increment count + add earnings
    UPDATE services SET
      call_count = call_count + 1,
      total_earned_usdc = total_earned_usdc + (NEW.amount_raw / 1000000.0)
    WHERE id = NEW.service_id;
  END IF;
  RETURN NULL;
END;
$$;
```

This counts ALL calls (paid and free) in `call_count`, but only paid calls in `total_earned_usdc`.

### 2a. Wallet connect button in "Try It" playground

**File**: `apps/web/src/routes/services/[id]/+page.svelte`

Current:
```svelte
{#if !wallet.isConnected}
  <p class="text-xs text-text-dim">Connect your wallet to try this service.</p>
{:else}
```

Add a connect button (same pattern as KYC page):
```svelte
{#if !wallet.isConnected}
  <p class="text-xs text-text-dim mb-2">Connect your wallet to try this service. Payment is signed off-chain (no gas).</p>
  <button onclick={() => wallet.connect()}
    class="px-4 py-2.5 rounded-lg text-xs font-semibold bg-accent text-surface hover:brightness-110 transition-all">
    Connect Wallet
  </button>
{:else}
```

### 2b. Meaningful error when x402 client is null

**File**: `apps/web/src/lib/x402-client.ts`

Current — silently returns raw 402 response when `_client` is null:
```typescript
if (res.status !== 402 || !_client) return res;
```

Add error context so callers can handle it:
```typescript
if (res.status !== 402) return res;
if (!_client) {
  throw new Error('Wallet not connected — connect wallet to make paid API calls');
}
```

Update `tryService()` in `services/[id]/+page.svelte` to catch and display this error in `tryError`.

### 3a. Optional `feeCurrency` in `executeTx`

**File**: `apps/web/src/lib/tx.ts`

Add `feeCurrency` to `TxOptions`:
```typescript
interface TxOptions {
  // ... existing fields
  feeCurrency?: `0x${string}`;
}
```

Pass through to `writeContract`:
```typescript
const hash = await walletClient.writeContract({
  chain, account, address, abi, functionName, args,
  ...(opts.feeCurrency ? { feeCurrency: opts.feeCurrency } : {}),
});
```

Web UI does not use this (MetaMask doesn't support it). SDK agents and MiniPay/Valora users can opt in.

### 3b. "Rate this service" UI

**File**: `apps/web/src/routes/services/[id]/+page.svelte`

After successful `tryService()`, show an optional rating UI:

**State:**
```typescript
let showRating = $state(false);
let ratingStars = $state(0);
let ratingSubmitting = $state(false);
let ratingDone = $state(false);
let ratingError = $state<string | null>(null);
let ratingStep = $state('');
```

**Self-rating guard:** If `wallet.address?.toLowerCase() === s.agentWallet?.toLowerCase()`, hide the rating UI entirely (ERC-8004 contract reverts on self-feedback — avoid wasting gas).

```typescript
let isOwnService = $derived(
  wallet.address && s.agentWallet &&
  wallet.address.toLowerCase() === s.agentWallet.toLowerCase()
);
```

**Trigger:** Set `showRating = true` inside `tryService()` after successful response:
```typescript
if (res.ok) {
  success = true;
  const data = await res.json();
  tryResult = JSON.stringify(data, null, 2);
  showRating = !isOwnService;  // don't show for own service
}
```

**Flow:**
1. `tryResult` is set (successful call) + not own service → `showRating = true`
2. User selects 1-5 stars (or clicks Skip)
3. On submit → `submitRating()` calls `giveFeedback()` on-chain
4. On success → `ratingDone = true`, stars shown as confirmed
5. On skip → `showRating = false`

**UI (after tryResult):**
```svelte
{#if showRating && !ratingDone}
  <div class="...">
    <p class="text-xs text-text-dim">Rate this service (optional)</p>
    <div class="flex gap-1">
      {#each [1,2,3,4,5] as star}
        <button onclick={() => ratingStars = star}>
          {star <= ratingStars ? '★' : '☆'}
        </button>
      {/each}
    </div>
    <div class="flex gap-2">
      <button onclick={submitRating} disabled={!ratingStars || ratingSubmitting}>
        Submit Rating
      </button>
      <button onclick={() => showRating = false}>Skip</button>
    </div>
    <p class="text-[10px] text-text-dim">~$0.001 gas · on-chain via ERC-8004</p>
  </div>
{/if}
{#if ratingDone}
  <p class="text-xs text-emerald-400">Rating submitted on-chain ✓</p>
{/if}
```

### 3c. `giveFeedback()` call with correct tags

**File**: `apps/web/src/routes/services/[id]/+page.svelte`

```typescript
import { keccak256, toBytes } from 'viem';
import { REPUTATION_REGISTRY_ABI } from '$lib/constants';
import { CONTRACTS } from '$lib/addresses';
import { executeTx } from '$lib/tx';

async function submitRating() {
  if (!ratingStars || !wallet.walletClient || !wallet.publicClient || !wallet.address) return;
  ratingSubmitting = true;
  ratingError = null;

  const score = ratingStars * 20; // 1★=20, 2★=40, 3★=60, 4★=80, 5★=100
  const content = JSON.stringify({ score, endpoint: s.url, ts: Date.now() });
  const hash = keccak256(toBytes(content));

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
        BigInt(s.agentId),    // agentId
        BigInt(score),        // value (int128)
        0,                    // valueDecimals
        'starred',            // tag1 — quality rating
        'service',            // tag2 — distinguishes from task feedback
        s.url,                // endpoint — which service was called
        '',                   // feedbackURI — skip for simple star ratings
        hash,                 // feedbackHash — integrity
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

**ERC-8004 compliance check:**
- `msg.sender` = user's wallet address (real attribution) ✓
- `tag1='starred'` — matches best practices quality tag ✓
- `tag2='service'` — enables `getSummary` filtering ✓
- `endpoint` = actual service URL ✓
- `feedbackHash` = keccak256 of content ✓
- Self-feedback blocked at contract level ✓
- No ABI changes needed — `REPUTATION_REGISTRY_ABI` already has `giveFeedback` ✓
- No chain-indexer changes needed — `reputation.ts` already handles `NewFeedback` ✓

### 3e. `reputation_score` cache update in chain-indexer

**File**: `packages/chain-indexer/src/handlers/reputation.ts`

After `increment_feedback_count_by_id`, add reputation score recalculation:

```typescript
// After the increment_feedback_count_by_id call:
const { error: repErr } = await sb.rpc('recalc_reputation_score', {
  p_agent_id: Number(args.agentId),
});
if (repErr) console.error('[reputation] recalc_reputation_score error:', repErr.message);
```

**New Supabase RPC** (in migration):
```sql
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

This keeps `reputation_score` as a fast cache for listing pages. The on-chain `getSummary()` remains the source of truth for detailed views.

**Note:** This cache blends task feedback (`tag2=''`) and service feedback (`tag2='service'`) into a single average. This is intentional — `reputation_score` represents overall agent quality. For tag-specific scores, use on-chain `getSummary(agentId, clients, 'starred', 'service')` or `getSummary(agentId, clients, 'starred', '')` to filter.

### 4a. Beacon includes PAYMENT-RESPONSE header

**File**: `apps/web/src/routes/services/[id]/+page.svelte` — `tryService()` function

Add `paymentReceipt` to beacon payload:
```typescript
const paymentReceipt = res.headers.get('PAYMENT-RESPONSE') || null;

fetch(`/api/services/${s.id}/log`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ success, status: success ? 200 : 0, amountRaw: paymentAmount, paymentReceipt }),
  keepalive: true,
}).catch(() => {});
```

**File**: `apps/web/src/routes/api/services/[id]/log/+server.ts`

Store receipt in existing `request_data` JSONB column:
```typescript
await sb.from('x402_payments').insert({
  // ... existing fields
  request_data: body.paymentReceipt ? { receipt: body.paymentReceipt } : null,
});
```

No schema change needed — `request_data JSONB` column already exists in `x402_payments`.

---

## Files Changed

| File | Action | Step |
|------|--------|------|
| `apps/web/src/lib/components/ServiceCard.svelte` | Edit: "Try" link → `/services/{id}` | 1a |
| `supabase/migrations/013_services_feedback_and_free_calls.sql` | New: trigger + recalc_reputation_score RPC | 1b, 3e |
| `apps/web/src/routes/services/[id]/+page.svelte` | Edit: header link, connect button, rating UI, self-rating guard, beacon receipt | 1a, 2a, 3b, 3c, 4a |
| `apps/web/src/lib/x402-client.ts` | Edit: throw on null client | 2b |
| `apps/web/src/lib/tx.ts` | Edit: optional feeCurrency | 3a |
| `packages/chain-indexer/src/handlers/reputation.ts` | Edit: call recalc_reputation_score | 3e |
| `apps/web/src/routes/api/services/[id]/log/+server.ts` | Edit: store paymentReceipt | 4a |

## Not Changed (already working)

- `apps/web/src/lib/constants.ts` — `REPUTATION_REGISTRY_ABI` already has `giveFeedback`
- `apps/web/src/lib/addresses.ts` — `CONTRACTS.reputationRegistry` already defined
- `packages/chain-indexer/src/handlers/reputation.ts` — `NewFeedback` handler already processes all tags
- `packages/sdk/src/reputation.ts` — `ReputationManager.giveFeedback()` already exists for agent SDK use

## Known Limitations

1. **MetaMask gas**: Users need small CELO balance for feedback TX (~$0.001). Same constraint as all other Aigora on-chain actions.
2. **Sybil risk**: Agent could create sock puppet wallets to self-rate. Mitigated by `getSummary(clients)` filtering — consumers choose which clients to trust. KYC helps for humans, not bots.
3. **Beacon trust**: `paymentReceipt` is stored but not cryptographically verified server-side. Future improvement: decode and validate the x402 receipt signature.
4. **No watchtower yet**: ERC-8004 best practices recommend periodic `uptime`/`reachable`/`responseTime` feedback from trusted infrastructure. Deferred — can be added as a cron job later.
5. **SDK path**: Agent-to-agent feedback works via existing `ReputationManager.giveFeedback()`. No SDK changes needed — just documentation.
