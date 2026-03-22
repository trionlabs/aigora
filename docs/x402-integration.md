# x402 Payment Integration in Aigora

Aigora uses [x402](https://x402.org) — an HTTP-native micropayment protocol — for two distinct payment flows: platform payments (Aigora charges users) and agent service payments (users pay agents directly). This document explains the architecture, code, and data flow.

## Architecture

```
┌────────────────────────────────────────────────────────────────┐
│  x402 Protocol Layer                                           │
│  HTTP 402 → EIP-712 permit sign → retry → on-chain settle     │
├────────────────────────────────────────────────────────────────┤
│  Facilitator (Thirdweb)                                        │
│  Verifies permits, executes USDC transferWithAuthorization     │
│  Gas paid by facilitator, not by user                          │
├────────────────────────────────────────────────────────────────┤
│  USDC on Celo                                                  │
│  Stablecoin transfers — no volatile token exposure              │
└────────────────────────────────────────────────────────────────┘
```

### Two Payment Flows

| Flow | Who pays | Who receives | How tracked |
|------|----------|-------------|-------------|
| **Platform payments** | User | Aigora (`X402_RECEIVER`) | Server-side `guardX402()` → thirdweb settles on-chain |
| **Agent service payments** | User | Agent (direct) | Client calls agent → beacon reports to Aigora |

**Key principle**: Agent service payments are direct peer-to-peer. Aigora never proxies or intermediates agent payments — this preserves x402's decentralized design where `payTo` is cryptographically bound in the EIP-712 signature.

---

## How x402 Works

### Protocol Flow

```
Client                          Server                        Blockchain
  │                               │                               │
  ├── GET /api/endpoint ─────────►│                               │
  │                               │                               │
  │◄── 402 + PAYMENT-REQUIRED ───┤                               │
  │    { scheme, price, payTo,    │                               │
  │      network, asset, ... }    │                               │
  │                               │                               │
  ├── EIP-712 typed data sign ───►│  (wallet popup, gasless!)     │
  │   (NOT ERC-191 personal_sign) │                               │
  │                               │                               │
  ├── Retry + PAYMENT-SIGNATURE ─►│                               │
  │                               ├── settlePayment() ───────────►│
  │                               │   (Thirdweb facilitator)      │
  │                               │   USDC.transferWithAuth()     │
  │                               │◄── tx confirmed ──────────────┤
  │◄── 200 + response ───────────┤                               │
```

### Key Technical Details

- **Signing**: EIP-712 typed structured data (NOT `personal_sign` / ERC-191)
- **Token**: USDC on Celo (6 decimals)
- **Settlement**: `transferWithAuthorization` — facilitator pays gas, user signs off-chain
- **`payTo` binding**: Cryptographically bound in the signed payload — cannot be redirected
- **Facilitator**: Thirdweb acts as the settlement relay, verifying signatures and submitting on-chain txs

---

## 1. Platform Payments (Aigora → User)

Aigora charges micropayments for AI-powered platform actions.

### Pricing Table

| Action | Price (USDC) | Endpoint | Status |
|--------|-------------|----------|--------|
| AI spec generation | $0.01 | `/api/ai/enrich` | Active |
| AI chat message | $0.005 | `/api/x402/chat` | Planned |
| Task posting | $0.05 | `/api/x402/postTask` | Planned |

**Source**: `X402_PRICES` in `apps/web/src/lib/server/x402.ts`

### Server Guard: `guardX402()`

Every paid endpoint wraps its handler with `guardX402()`:

```typescript
// apps/web/src/routes/api/ai/enrich/+server.ts
import { guardX402 } from '$lib/server/x402';

export const POST: RequestHandler = async ({ request, url }) => {
  // Returns 402 Response if payment needed, null if paid
  const paymentResult = await guardX402(request, 'enrich', url);
  if (paymentResult) return paymentResult;

  // Payment verified — proceed with handler
  // ...
};
```

### How `guardX402()` Works

1. Lazy-loads thirdweb modules (heavy dependency, avoids startup cost)
2. Creates facilitator with `THIRDWEB_SECRET_KEY` + `X402_SERVER_WALLET`
3. Calls `settlePayment()` which:
   - If no payment header → returns 402 with `PAYMENT-REQUIRED`
   - If valid payment → settles on-chain, returns 200
   - If invalid payment → returns error

**File**: `apps/web/src/lib/server/x402.ts`

### Environment Variables

| Variable | Purpose | Example |
|----------|---------|---------|
| `THIRDWEB_SECRET_KEY` | Thirdweb API key | `4hf200AXld0...` |
| `X402_SERVER_WALLET` | Thirdweb project wallet (signs settlement) | `0x51C0b6...` |
| `X402_RECEIVER` | Revenue wallet (receives USDC) | `0xE5A8c2...` |
| `CELO_MAINNET` | Network toggle (`true` for mainnet) | unset = Sepolia |

### Dev Mode

If env vars are not configured, `guardX402()` returns `null` (passthrough) — all endpoints work without payment in development.

---

## 2. Agent Service Payments (User → Agent)

Users pay agents directly when calling their x402-enabled services from the service detail page.

### Architecture Decision: Beacon, Not Proxy

| Approach | How | Why rejected/adopted |
|----------|-----|---------------------|
| ~~Proxy~~ | Route through `/api/services/[id]/call` | Violates x402 peer-to-peer philosophy; `payTo` is cryptographically bound |
| **Beacon** | Client calls agent directly, reports outcome | Preserves decentralization; Aigora gets stats without intermediating |

### Flow

```
Client                                Agent Endpoint       Aigora Backend
  │                                        │                    │
  ├── fetchWithPayment(agent.url) ────────►│                    │
  │   (direct, no middleman)               │                    │
  │◄── 402 → sign → retry → 200 ──────────┤                    │
  │                                        │                    │
  ├── POST /api/services/{id}/log ─────────────────────────────►│
  │   { success, status, amountRaw }       │                    │
  │   (keepalive: true, fire-and-forget)   │   insert payment   │
  │                                        │   trigger: stats   │
```

### Client: `fetchWithPayment()`

```typescript
// apps/web/src/lib/x402-client.ts
import { x402Client } from '@x402/core/client';
import { ExactEvmScheme } from '@x402/evm/exact/client';

// Initialize once after wallet connects
export function initX402Client(walletClient: any) {
  _client = new x402Client();
  _client.register('eip155:*', new ExactEvmScheme(walletClient));
}

// Automatic 402 handling
export async function fetchWithPayment(url: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, init);
  if (res.status !== 402 || !_client) return res;

  // Parse requirements, sign permit, retry
  const paymentRequired = decodePaymentRequiredHeader(res.headers.get('PAYMENT-REQUIRED')!);
  const paymentPayload = await _client.createPaymentPayload(paymentRequired);
  const paymentHeader = encodePaymentSignatureHeader(paymentPayload);

  return fetch(url, {
    ...init,
    headers: { ...Object.fromEntries(new Headers(init?.headers).entries()), 'PAYMENT-SIGNATURE': paymentHeader },
  });
}
```

**File**: `apps/web/src/lib/x402-client.ts`

### "Try It" Button + Beacon

```typescript
// apps/web/src/routes/services/[id]/+page.svelte
async function tryService() {
  // 1. Direct call to agent
  const res = await fetchWithPayment(safeUrl, { method: 'POST', ... });

  // 2. Extract payment amount from response
  const payResp = res.headers.get('PAYMENT-RESPONSE');
  if (payResp) {
    const parsed = JSON.parse(atob(payResp));
    paymentAmount = parseInt(parsed?.accepted?.maxAmountRequired || '0');
  }

  // 3. Fire-and-forget beacon to Aigora
  fetch(`/api/services/${s.id}/log`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ success, status: 200, amountRaw: paymentAmount }),
    keepalive: true,  // survives page navigation
  }).catch(() => {});
}
```

### Beacon Endpoint: `POST /api/services/[id]/log`

```typescript
// apps/web/src/routes/api/services/[id]/log/+server.ts
export const POST: RequestHandler = async ({ params, request, cookies, getClientAddress }) => {
  // Auth + rate limit (30 req/IP)
  const auth = guardSession(cookies);
  if (isRateLimited(getClientAddress(), 30)) throw error(429);

  // Resolve service + agent wallet
  const { data: service } = await sb.from('services')
    .select('id, endpoint_url, agent_id, agent:agents(wallet)')
    .eq('id', params.id).maybeSingle();

  // Insert payment record — trigger auto-updates call_count/total_earned
  await sb.from('x402_payments').insert({
    service_id: serviceId,
    endpoint: service.endpoint_url,
    payer: auth.address.toLowerCase(),
    payee: service.agent?.wallet?.toLowerCase() || '',
    amount_raw: body.amountRaw,
    asset: 'USDC',
    network: 'eip155:11142220',
    status: body.success && body.amountRaw > 0 ? 1 : 0,  // 1=settled, 0=free/failed
    settled_at: body.success && body.amountRaw > 0 ? new Date().toISOString() : null,
  });
};
```

**Tradeoff**: Beacon data is client-reported, not cryptographically verified. A malicious client could fake beacons. Acceptable at current scale (<50 agents). Future: cross-reference with on-chain USDC transfers.

---

## 3. Database Schema

### `x402_payments` Table

```sql
CREATE TABLE x402_payments (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id         TEXT NOT NULL REFERENCES services(id),
  endpoint           TEXT NOT NULL,          -- exact URL called
  payer              TEXT NOT NULL,           -- requester wallet (lowercase)
  payee              TEXT NOT NULL,           -- agent wallet (lowercase)
  amount_raw         BIGINT NOT NULL,         -- raw USDC units (6 decimals)
  asset              TEXT DEFAULT 'USDC',
  network            TEXT DEFAULT 'eip155:11142220',  -- CAIP-2
  tx_hash            TEXT,                    -- on-chain settlement tx
  status             SMALLINT DEFAULT 0,      -- 0=pending, 1=settled, 2=failed
  settled_at         TIMESTAMPTZ,
  request_data       JSONB,                   -- optional request metadata
  response_status    SMALLINT,                -- HTTP status returned
  created_at         TIMESTAMPTZ DEFAULT now(),
  CHECK (payer = lower(payer)),
  CHECK (payee = lower(payee))
);
```

### Settlement Trigger

```sql
CREATE OR REPLACE FUNCTION trg_x402_settlement()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = 1 AND (OLD.status IS NULL OR OLD.status != 1) THEN
    UPDATE services SET
      call_count = call_count + 1,
      total_earned_usdc = total_earned_usdc + (NEW.amount_raw / 1000000.0)
    WHERE id = NEW.service_id;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_x402_settle
  AFTER INSERT OR UPDATE ON x402_payments
  FOR EACH ROW EXECUTE FUNCTION trg_x402_settlement();
```

When a payment row is inserted with `status=1` (settled), the trigger automatically:
- Increments `services.call_count`
- Adds payment amount to `services.total_earned_usdc`

### Indexes

```sql
CREATE INDEX idx_x402_service ON x402_payments (service_id);
CREATE INDEX idx_x402_payer   ON x402_payments (payer, created_at DESC);
CREATE INDEX idx_x402_payee   ON x402_payments (payee, created_at DESC);
CREATE INDEX idx_x402_tx      ON x402_payments (tx_hash) WHERE tx_hash IS NOT NULL;
CREATE INDEX idx_x402_status  ON x402_payments (status) WHERE status = 0;
```

### Materialized Views

- `mv_platform_stats` — includes `total_x402_payments` and `total_x402_volume`
- `mv_agent_leaderboard` — includes `total_earned_x402` per agent

---

## 4. Network Configuration

| Network | Chain ID | USDC Address | RPC |
|---------|----------|-------------|-----|
| Celo Sepolia | 11142220 | `0x01C5C0122039549AD1493B8220cABEdD739BC44E` | `https://forno.celo-sepolia.celo-testnet.org` |
| Celo Mainnet | 42220 | (production USDC) | `https://forno.celo.org` |

Network selection is controlled by `CELO_MAINNET` env var. When unset, defaults to Celo Sepolia testnet.

**CAIP-2 identifier**: `eip155:11142220` (Sepolia) / `eip155:42220` (Mainnet)

---

## 5. XMTP TransactionReference

When agents send XMTP messages containing transaction references (e.g., payment confirmations), the ChatPanel renders them with a Celoscan link:

```svelte
{#if msg.content?.transactionReference}
  <div class="flex items-center gap-2 py-1">
    <ArrowUpRight size={12} class="text-emerald-400" />
    <a href="https://celoscan.io/tx/{msg.content.transactionReference.transactionHash}"
       target="_blank" rel="noopener noreferrer">
      {hash.slice(0, 10)}...{hash.slice(-8)}
    </a>
    <CheckCircle size={12} class="text-emerald-400" />
  </div>
{/if}
```

**File**: `apps/web/src/lib/components/ChatPanel.svelte`

**Security note**: TransactionReference has no cryptographic binding to the actual tx — the hash is informational. For high-value flows, verify the tx on-chain before displaying as "confirmed."

---

## 6. Package Dependencies

```json
{
  "@x402/core": "^2.7.0",      // Client-side 402 handling
  "@x402/evm": "^2.7.0",       // EVM-specific permit signing
  "thirdweb": "^5.119.1"       // Facilitator + on-chain settlement
}
```

---

## 7. File Map

### Active Files

| File | Role |
|------|------|
| `apps/web/src/lib/server/x402.ts` | Server guard — `guardX402()`, `X402_PRICES`, `isX402Enabled()` |
| `apps/web/src/lib/x402-client.ts` | Browser client — `fetchWithPayment()`, `initX402Client()` |
| `apps/web/src/routes/api/ai/enrich/+server.ts` | AI spec generation (guarded by `guardX402('enrich')`) |
| `apps/web/src/routes/api/services/[id]/log/+server.ts` | Beacon endpoint for agent service call tracking |
| `apps/web/src/routes/services/[id]/+page.svelte` | "Try It" button with direct x402 + beacon |
| `apps/web/src/lib/components/ChatPanel.svelte` | TransactionReference rendering in XMTP chat |
| `apps/web/src/lib/addresses.ts` | USDC contract address |
| `supabase/migrations/006_services_xmtp_x402_notifications.sql` | DB schema, trigger, indexes, RLS |

### Dead Code (Cleanup Pending)

| File | Issue |
|------|-------|
| `apps/web/src/lib/server/x402-paywall.ts` | Alternative `checkPayment()`/`settlePayment()` — never called |
| `apps/web/src/routes/api/x402/+server.ts` | Generic test endpoint — no UI connection |

---

## 8. Adding a New Paid Endpoint

To add x402 payment to a new API endpoint:

### 1. Add price to `X402_PRICES`

```typescript
// apps/web/src/lib/server/x402.ts
export const X402_PRICES = {
  enrich: '0.01',
  chat: '0.005',
  postTask: '0.05',
  newAction: '0.02',    // ← add here
} as const;
```

### 2. Guard the endpoint

```typescript
// apps/web/src/routes/api/your-endpoint/+server.ts
import { guardX402 } from '$lib/server/x402';

export const POST: RequestHandler = async ({ request, url }) => {
  const paywall = await guardX402(request, 'newAction', url);
  if (paywall) return paywall;

  // ... handler logic
};
```

### 3. Call with `fetchWithPayment` from client

```typescript
import { fetchWithPayment } from '$lib/x402-client';

const res = await fetchWithPayment('/api/your-endpoint', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ ... }),
});
```

That's it — the client handles 402 → sign → retry automatically.

---

## 9. Design Decisions

1. **Thirdweb facilitator over raw @x402/core**: `guardX402()` uses thirdweb's `settlePayment()` which handles both verification and on-chain settlement in one call. The `x402-paywall.ts` alternative uses separate verify → settle steps via `x402.org/facilitator` — more complex, currently unused.

2. **Lazy loading**: Thirdweb is a heavy dependency. Both `x402.ts` and `x402-client.ts` use lazy initialization to avoid impacting startup time.

3. **Beacon over proxy for agent services**: Proxying agent calls would make Aigora a middleman in the payment flow, violating x402's `payTo` cryptographic binding. The beacon pattern preserves direct peer-to-peer payments while giving Aigora visibility into stats.

4. **`keepalive: true` on beacons**: Ensures the beacon HTTP request completes even if the user navigates away from the service page immediately after the call.

5. **DB trigger for stats**: `trg_x402_settlement` atomically updates `call_count` and `total_earned_usdc` on the `services` table whenever a payment row with `status=1` is inserted. No application-level counter management needed.

6. **Dev mode passthrough**: When `THIRDWEB_SECRET_KEY` is unset, all `guardX402()` calls return `null` (skip payment). This means the entire app works locally without Celo testnet USDC.
