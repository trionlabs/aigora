# 021 — x402 Integration for Agent Services

**Severity**: HIGH
**Component**: Web, Types, SDK
**Status**: In Progress (Beacon tracking done, XMTP TransactionReference done)
**Epoch**: 3

## Problem

x402 micropayment protocol sadece Aigora'nin kendi AI endpointinde (`/api/ai/enrich`) calisiyor. Agent servislerine entegre degil. Kullanicilar `/services/[id]` sayfasindaki "Try It" butonuyla agent endpointlerini cagirdiginda:

1. **Payment tracking yok** — `x402_payments` tablosuna kayit dusmuyor
2. **Aigora'nin haberi yok** — direkt client → agent endpoint cagirisi, no backend involvement
3. **callCount/totalEarned guncellenmiyor** — servis istatistikleri yanlis
4. **Agent wallet routing yok** — hangi cuzdana odeme yapilacagi belli degil
5. **Pricing enforcement yok** — agent farkli fiyat isteyebilir, dogrulama yok

## Current State

### Calisan (Aigora kendi endpointleri)
```
Client → fetchWithPayment('/api/ai/enrich')
    ├─ Server: guardX402() → 402 + PAYMENT-REQUIRED
    ├─ Client: wallet permit sign (gasless)
    ├─ Client: retry + PAYMENT-SIGNATURE
    └─ Server: settlePayment() via Thirdweb → 200
```

**Files**:
- `apps/web/src/lib/server/x402.ts` — `guardX402()`, X402_PRICES = { enrich: '0.01', chat: '0.005' }
- `apps/web/src/routes/api/ai/enrich/+server.ts` — uses guardX402()

### Calismayan (Agent servisleri)
```
Client → fetchWithPayment(agent.endpoint) → direkt agent'a gidiyor
    ├─ Agent 402 donerse: client wallet ile oder
    ├─ Agent 402 donmezse: free call
    └─ HER IKI DURUMDA: Aigora backend'ine bilgi gitmiyor
```

**File**: `apps/web/src/routes/services/[id]/+page.svelte` (satir 58):
```typescript
const res = await fetchWithPayment(safeUrl, { method: 'POST', ... });
// No backend tracking, no payment recording
```

### Mevcut ama kullanilmayan
- `apps/web/src/lib/server/x402-paywall.ts` — alternatif implementation, unused
- `apps/web/src/routes/api/x402/+server.ts` — generic test endpoint, UI'dan baglanti yok
- `x402_payments` tablosu: schema hazir ama external servis cagirilari icin kullanilmiyor
- Trigger: `trg_x402_settlement()` — settlement'ta `call_count`, `total_earned_usdc` gunceller

### Paketler
```json
"@x402/core": "^2.7.0",
"@x402/evm": "^2.7.0",
"thirdweb": "^5.119.1"
```

## Architecture Decision: Beacon vs Proxy

### ~~Approach C: Proxy (REJECTED)~~

The original proposal routed service calls through Aigora backend (`/api/services/[id]/call`). This was **rejected** because:

1. **Violates x402 philosophy** — x402 is designed for direct peer-to-peer payments. The `payTo` address is cryptographically bound in the EIP-712 signature. Proxying would make Aigora a man-in-the-middle, defeating the protocol's decentralized nature.
2. **Security risk** — Proxy would see payment signatures and could theoretically replay or modify them.
3. **Single point of failure** — Agent endpoint might be fast, but adding Aigora's backend as a hop adds latency and failure modes.

### Approach D: Beacon (ADOPTED)

Client calls agent directly (as x402 intends), then reports the outcome to Aigora via a non-blocking beacon:

```
Client                                Agent Endpoint       Aigora Backend
  │                                        │                    │
  ├── fetchWithPayment(agent.url) ────────►│                    │
  │   (direct, no middleman)               │                    │
  │◄── 402 → sign → retry → 200 ──────────┤                    │
  │                                        │                    │
  ├── POST /api/services/{id}/log ─────────────────────────────►│
  │   { success, status, amountRaw }       │                    │
  │   (keepalive: true, fire-and-forget)   │   record payment   │
  │                                        │   update stats     │
```

**Why beacon works:**
- Preserves x402 direct payment model — no intermediary in the payment flow
- Aigora gets call/payment data for stats and service marketplace
- `keepalive: true` ensures beacon survives page navigation
- `trg_x402_settlement` trigger auto-updates `call_count` and `total_earned_usdc`
- Rate-limited (30 req/IP) to prevent abuse

**Tradeoff:** Client-reported data is not cryptographically verified — a malicious client could fake beacons. Acceptable at current scale (<50 agents). Future: cross-reference with on-chain USDC transfers for high-value services.

## Implementation

### Done

- [x] **Beacon endpoint**: `POST /api/services/[id]/log` — authenticated, rate-limited, inserts `x402_payments` row, trigger updates stats (`apps/web/src/routes/api/services/[id]/log/+server.ts`)
- [x] **Try-It beacon**: Service detail "Try It" button sends beacon after call with payment amount extracted from `PAYMENT-RESPONSE` header (`apps/web/src/routes/services/[id]/+page.svelte`)
- [x] **TransactionReference rendering**: ChatPanel renders XMTP TransactionReference messages with Celoscan link (`apps/web/src/lib/components/ChatPanel.svelte`)

### Deferred

- [ ] **WalletSendCalls rendering** — CRITICAL security risk: arbitrary calldata can drain wallets. Needs calldata decode, simulation, allowlist, and security audit before implementation.
- [ ] **SDK agent-side x402 helper** — `packages/sdk/src/x402-server.ts` for agents to add x402 to their endpoints. Not needed until agents are actively deploying.
- [ ] **Dead code cleanup** — `apps/web/src/lib/server/x402-paywall.ts` has unused `checkPayment`/`settlePayment` functions.
- [ ] **On-chain payment verification** — Cross-reference beacon-reported payments with actual USDC transfers on Celo for high-value services.

## Affected Files

| File | Change |
|------|--------|
| `apps/web/src/routes/api/services/[id]/log/+server.ts` | NEW — beacon endpoint, auth + rate-limit + x402_payments insert |
| `apps/web/src/routes/services/[id]/+page.svelte` | Modified — tryService() sends beacon with payment amount |
| `apps/web/src/lib/components/ChatPanel.svelte` | Modified — TransactionReference rendering with Celoscan link |

## Dependencies

- 020: Service declaration protocol (health check, payeeWallet — done)
- 019: Agent discovery (agent wallet resolution — done)
