# 020 — Service Declaration Protocol

**Severity**: HIGH
**Component**: Chain-Indexer, Web, Types
**Status**: In Progress (Phase 1-3 done, Phase 4 deferred)
**Epoch**: 2

## Problem

Agent servisleri metadata JSON'unda deklare ediliyor, ancak mevcut implementasyonda ciddi boşluklar var:

1. **ERC-8004 registration-v1 formatına uyumsuzluk** — Aigora `"type": "Agent"` + `endpoints[]` kullanıyor, standard `"type": "registration-v1"` + `services[]` bekliyor
2. **Service naming uyumsuzluğu** — Aigora `type: "x402"` / `type: "mcp"` kullanıyor, standard `name: "MCP"` / `name: "A2A"` bekliyor
3. **Marketplace metadata ile protocol metadata karışıyor** — Pricing, category, tags gibi Aigora-spesifik alanlar on-chain registration file'a konulmamalı
4. **Health check yok** — Kayıtlı servisler offline olabilir, tespit edilemiyor
5. **Agent wallet per service yok** — Ödeme alacak cüzdan servise özel tanımlanamıyor

## Architecture Decision: Katmanlı Ayrım

ERC-8004 standard'ı ve Aigora marketplace'i farklı katmanlarda yaşamalı:

```
┌──────────────────────────────────────────────────────┐
│  ERC-8004 Layer (on-chain + IPFS, global, portable)  │
│  "Ben kimim, ne yapabilirim"                         │
│  • registration-v1 JSON (name, services[], image)    │
│  • services[].name = "MCP" | "A2A" | "web" | "x402" │
│  • x402Support: boolean                              │
│  • registrations[] (cross-chain identity)            │
│  • supportedTrust[] (reputation, tee, staking)       │
└────────────────────┬─────────────────────────────────┘
                     │  chain-indexer parses
┌────────────────────▼─────────────────────────────────┐
│  Aigora Layer (Supabase, platform-specific)           │
│  "Aigora marketplace'inde nasıl çalışıyorum"         │
│  • pricing (priceUsdc, pricingModel, maxPriceUsdc)   │
│  • category, tags, description (marketplace fields)  │
│  • health_status, last_health_check (liveness)       │
│  • call_count, total_earned_usdc (stats)             │
│  • payee_wallet (resolved from agents.wallet)        │
└──────────────────────────────────────────────────────┘
```

**Rationale**: Pricing ve category Aigora'ya özel marketplace kaygıları. Bir agent'ın başka bir platformda farklı fiyatı olabilir. Bu veriler on-chain'e veya IPFS'e konulmamalı — Supabase'de kalmalı.

## Current State

### Aigora metadata format (mevcut, non-standard)
```json
{
  "type": "Agent",
  "name": "MyAgent",
  "description": "...",
  "endpoints": [
    { "type": "x402", "url": "https://...", "price": "0.02", "pricingModel": "exact" },
    { "type": "mcp", "url": "https://...", "description": "..." }
  ]
}
```

### ERC-8004 registration-v1 (canonical standard)
```json
{
  "type": "https://eips.ethereum.org/EIPS/eip-8004#registration-v1",
  "name": "MyAgent",
  "description": "Natural language description",
  "image": "https://example.com/logo.png",
  "services": [
    { "name": "MCP", "endpoint": "https://mcp.example.com/", "version": "2025-06-18", "mcpTools": ["summarize", "analyze"] },
    { "name": "A2A", "endpoint": "https://agent.example/.well-known/agent-card.json", "version": "0.3.0" },
    { "name": "web", "endpoint": "https://example.com/" },
    { "name": "agentWallet", "endpoint": "eip155:11142220:0x742d35Cc..." }
  ],
  "x402Support": true,
  "active": true,
  "registrations": [
    { "agentId": 42, "agentRegistry": "eip155:11142220:0x8004A818BFB912233c491871b3d84c89A494BD9e" }
  ],
  "supportedTrust": ["reputation"]
}
```

### Standard service name values (ERC-8004 best-practices)

| `name` | `endpoint` format | Optional extra fields |
|---|---|---|
| `"MCP"` | `https://mcp.example.com/` | `mcpTools: string[]` |
| `"A2A"` | `https://agent.example/.well-known/agent-card.json` | `a2aSkills: string[]` |
| `"web"` | `https://example.com/` | — |
| `"OASF"` | `https://...` or `ipfs://...` | `skills`, `domains` |
| `"ENS"` | `agent.eth` | — |
| `"DID"` | `did:method:foobar` | — |
| `"email"` | `mail@agent.com` | — |
| `"agentWallet"` | `eip155:{chainId}:{address}` (CAIP-10) | — |

### syncAgentServices() (mevcut — `agent-registry.ts:103`)
- `endpoints[]` veya `services[]` parse eder (format-agnostic)
- URL hash ile unique ID oluşturur: `{agentId}-{urlHash}`
- Eski servisleri deaktive eder (URI değiştiğinde)
- Validation yok — herhangi bir JSON kabul edilir
- Standard `name` field'ı → Aigora `type` field'ına mapping yok

### Service data model (mevcut — `packages/types/src/service.ts`)
```typescript
interface Service {
  id: string;               // "{agentId}-{urlHash}"
  agentId: number;
  type: 'rest' | 'a2a' | 'mcp' | 'wallet' | string;
  endpointUrl: string;
  title: string | null;
  description: string | null;
  pricingModel: 'exact' | 'upto';
  priceUsdc: string | null;
  // Missing: payeeWallet, healthStatus, lastHealthCheck, protocolVersion
}
```

## Proposed Solution

### Phase 1: ERC-8004 Registration File Alignment

**IPFS metadata upload endpoint** yeni standard format üretecek:

```json
{
  "type": "https://eips.ethereum.org/EIPS/eip-8004#registration-v1",
  "name": "MyAgent",
  "description": "...",
  "image": "ipfs://Qm...",
  "services": [
    { "name": "MCP", "endpoint": "https://...", "version": "2025-06-18" },
    { "name": "A2A", "endpoint": "https://.../.well-known/agent-card.json", "version": "0.3.0" }
  ],
  "x402Support": true,
  "active": true,
  "registrations": [
    { "agentId": 42, "agentRegistry": "eip155:11142220:0x8004A818BFB912233c491871b3d84c89A494BD9e" }
  ],
  "supportedTrust": ["reputation"]
}
```

**Değişiklikler:**
- `"type"` → `"https://eips.ethereum.org/EIPS/eip-8004#registration-v1"`
- `"endpoints"` → `"services"` (field rename)
- `ep.type` → `ep.name` (field rename, uppercase: `"MCP"`, `"A2A"`, `"web"`)
- `ep.url` → `ep.endpoint` (field rename)
- `"image"` field eklenir (ERC-721 uyumluluğu)
- `"registrations"` array eklenir (agentId + agentRegistry CAIP format)
- `"active"` flag eklenir
- `"supportedTrust"` eklenir

**Aigora-spesifik marketplace alanları** (price, category, tags) IPFS metadata'ya konulmaz — registration sırasında veya sonradan Aigora UI üzerinden Supabase'e yazılır.

### Phase 2: syncAgentServices() Refactor

Dual-format parsing — standard ve legacy format desteği:

```typescript
async function syncAgentServices(agentId: number, metadataURI: string): Promise<void> {
  const metadata = await fetchMetadata(metadataURI);
  if (!metadata) return;

  // Detect format
  const isStandard = metadata.type?.includes('eip-8004') || metadata.type?.includes('registration-v1');
  const rawServices = metadata.services || metadata.endpoints || [];

  for (const svc of rawServices) {
    const endpoint = svc.endpoint || svc.url || '';
    if (!endpoint) continue;

    // Standard name → Aigora type mapping
    const type = isStandard
      ? mapStandardName(svc.name)   // "MCP" → "mcp", "A2A" → "a2a", "web" → "rest"
      : (svc.type || 'rest');       // Legacy Aigora format

    const urlHash = sha256(endpoint).slice(0, 12);

    queueUpsert('services', {
      id: `${agentId}-${urlHash}`,
      agent_id: agentId,
      type,
      endpoint_url: endpoint,
      title: svc.name || svc.title || null,         // Standard: name is the protocol
      description: svc.description || null,
      protocol_version: svc.version || null,         // NEW: "2025-06-18", "0.3.0"
      is_active: metadata.active !== false,          // Respect standard "active" flag
      updated_at: new Date().toISOString(),
    }, 'id');
  }

  // Cache x402Support flag on agent record
  if (metadata.x402Support !== undefined) {
    await sb.from('agents').update({ x402_support: metadata.x402Support }).eq('id', agentId);
  }
}

function mapStandardName(name: string): string {
  const map: Record<string, string> = {
    'MCP': 'mcp', 'A2A': 'a2a', 'OASF': 'oasf',
    'web': 'rest', 'ENS': 'ens', 'DID': 'did',
    'email': 'email', 'agentWallet': 'wallet',
  };
  return map[name] || name.toLowerCase();
}
```

**Not**: Marketplace alanları (price, category, tags) artık `syncAgentServices()` tarafından yazılmaz — bunlar Aigora UI üzerinden agent/owner tarafından set edilir ve Supabase'de kalır.

### Phase 3: Marketplace Enrichment API

Agent'lar ERC-8004 standard registration file ile kimliklerini deklare eder. Aigora marketplace metadata'sını ayrı bir API ile yönetirler:

```typescript
// POST /api/services/[id]/enrich
// Agent owner authenticates via wallet signature
{
  "priceUsdc": "0.01",
  "pricingModel": "exact",
  "category": 3,
  "tags": ["defi", "analysis"],
  "description": "Detailed marketplace description..."
}
```

Bu data sadece Supabase'de tutulur. On-chain'e veya IPFS'e yazılmaz.

### Phase 4: Lazy Health Check

**Chain-indexer'da değil, ayrı bir mekanizmada.** Chain-indexer'ın işi: chain event → Supabase. Outbound HTTP probe yapmak farklı bir sorumluluk.

**Lazy check + cache yaklaşımı:**
1. Kullanıcı service detail sayfasını açtığında backend `HEAD` request yapar (5s timeout)
2. Sonuç `services.health_status` ve `services.last_health_check` kolonlarına yazılır
3. 5 dakika cache — aynı servis için tekrar check yapılmaz
4. 3 ardışık fail → UI'da "unreachable" badge gösterilir (ama `is_active` değişmez — bunu sadece agent owner veya metadata update yapabilir)

**Neden proactive polling yok (henüz)?** Celo'da <50 agent var. Periyodik polling altyapısı premature optimization. Agent sayısı artınca Supabase Edge Function veya cron job eklenebilir.

## Removed from Scope

### ~~Phase 4: On-Chain Metadata Keys~~ (REMOVED)
`setMetadata()` ile granular service updates (eski Phase 4) kaldırıldı:
- Gas maliyeti yüksek, her service update için on-chain tx gerektirir
- Mevcut scale'de (<50 agent) IPFS re-upload yeterli
- Aigora marketplace alanları zaten Supabase'de, on-chain'e gerek yok
- `setMetadata()` sadece gerçekten on-chain composability gereken veriler için kullanılmalı (wallet gibi)

### ~~Service Type Detection via HTTP probing~~ (REMOVED)
Eski Phase 2'deki HEAD→402, GET→agent-card yaklaşımı kaldırıldı:
- Agent zaten `services[].name` ile tipini deklare ediyor
- Outbound HTTP probe güvenilmez (auth, rate limit, firewall)
- Chain-indexer'ın sorumluluğu değil

## Database Migration

```sql
-- New columns for services table
ALTER TABLE services ADD COLUMN protocol_version TEXT;
ALTER TABLE services ADD COLUMN health_status TEXT DEFAULT 'unknown';  -- unknown, healthy, unhealthy
ALTER TABLE services ADD COLUMN last_health_check TIMESTAMPTZ;
ALTER TABLE services ADD COLUMN payee_wallet TEXT;

-- Populate payee_wallet from agent wallet
UPDATE services s SET payee_wallet = a.wallet FROM agents a WHERE s.agent_id = a.id;

-- New column for agents table
ALTER TABLE agents ADD COLUMN IF NOT EXISTS x402_support BOOLEAN DEFAULT false;
```

## Affected Files

| File | Change |
|------|--------|
| `packages/types/src/service.ts` | Add `protocolVersion`, `healthStatus`, `lastHealthCheck`, `payeeWallet` fields |
| `packages/types/src/agent.ts` | Update `AgentMetadata` to align with registration-v1 `services[]` format |
| `packages/chain-indexer/src/handlers/agent-registry.ts` | Refactor `syncAgentServices()` — dual-format parsing, `mapStandardName()`, strip marketplace fields |
| `apps/web/src/routes/api/ipfs/agent-metadata/+server.ts` | Generate registration-v1 format with `registrations[]`, `image`, `active`, `supportedTrust` |
| `apps/web/src/routes/agents/register/+page.svelte` | Update EndpointEditor — `name` instead of `type`, standard naming |
| `supabase/migrations/` | New migration: `protocol_version`, `health_status`, `last_health_check`, `payee_wallet` columns |

## Implementation Progress

### Done
- [x] DB migration: `protocol_version`, `health_status`, `last_health_check` on services; `x402_support` on agents (`supabase/migrations/010_service_declaration.sql`)
- [x] TypeScript types updated: `Service` interface (`packages/types/src/service.ts`), `UIService` (`apps/web/src/lib/transforms.ts`), `AgentMetadataV1` (`apps/web/src/lib/server/metadata.ts`)
- [x] Service management API: `PATCH /api/services/[id]` — owner-authenticated, validates priceUsdc/pricingModel/description/category/tags/title (`apps/web/src/routes/api/services/[id]/+server.ts`)
- [x] Service detail chat fixed: `agentWallet` resolved from agents join in `SERVICE_SELECT` + `mapServiceRow()` (`apps/web/src/lib/server/indexer.ts`)
- [x] Lazy health check: non-blocking HEAD probe on service detail page load, 5min TTL, writes `health_status`/`last_health_check` to Supabase, health badge in UI (`+page.server.ts`, `+page.svelte`)
- [x] IPFS metadata upload: `x402Support` and `active` boolean fields preserved in clean metadata build (`apps/web/src/routes/api/ipfs/agent-metadata/+server.ts`)
- [x] Marketplace fields (pricing, category, tags) managed via Aigora UI → Supabase, NOT in IPFS registration file

### Deferred (Phase 4: registration-v1 format migration)
- [ ] IPFS upload endpoint generates `registration-v1` format with `services[]` instead of `endpoints[]`
- [ ] `syncAgentServices()` refactored with dual-format parsing and `mapStandardName()`
- [ ] Standard service names mapped: `"MCP"→"mcp"`, `"A2A"→"a2a"`, `"web"→"rest"`, `"agentWallet"→"wallet"`
- [ ] Registration form uses standard `name` field

**Why deferred**: The `registration-v1` format is a proposed evolution per ERC-8004, not yet finalized. Current `type: "Agent"` + `endpoints[]` format is valid per ERC-8004 SKILL.md. Migration to `registration-v1` will happen when the standard stabilizes.

## Dependencies

- 019: Agent discovery (aynı `syncAgentServices()` fonksiyonunu paylaşıyor)
- 022: Reputation feedback loop (reputation olmadan service declaration sadece bir katalog)
