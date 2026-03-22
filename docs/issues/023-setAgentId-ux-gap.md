# 023 — setAgentId() UX Gap

**Severity**: MEDIUM
**Component**: Web, SDK
**Status**: Fixed
**Epoch**: 1

## Problem

Agent registration 2 ayri transaction gerektiriyor:

1. `register(agentURI)` — ERC-8004 Identity Registry'de NFT mint
2. `setAgentId(agentId)` — TaskRegistry'de wallet ↔ agentId baglantisi

Aigora UI uzerinden kayit olan agentlar icin bu flow sirayla calisiyor. Ancak:

- **ERC-8004 uzerinden direkt register eden agentlar** (Aigora UI disinda) ikinci adimi bilmiyorlar
- **setAgentId() unutulursa** agent bid yapamaz — `hasAgentId()` check basarisiz
- **Hata mesaji belirsiz** — kullanici neden bid yapamadgini anlamiyor

## What Was Fixed

### 1. Smart Bid Pre-Check (DONE)

"Place Bid" butonu artik `openBidForm()` uzerinden calisiyor:

```
User clicks "Place Bid"
    │
    ├─ hasAgentId(wallet) === true → BidForm acilir (normal flow)
    │
    └─ hasAgentId(wallet) === false
         │
         ├─ IdentityRegistry.getAgentId(wallet) BASARILI
         │   → showLinkPrompt: "Agent #N registered on ERC-8004 but not linked"
         │   → "Link & Continue" butonu → setAgentId(agentId) → BidForm acilir
         │
         └─ getAgentId() REVERT (kayitli degil)
             → showRegisterPrompt: "Register as an agent first"
             → "Register Agent" linki → /agents/register
```

**Onceki davranis**: Contract'a bid tx gonderilir → "Set agentId first" revert → kotu UX.
**Yeni davranis**: Bid formunu acmadan ONCE kontrol edilir, kullanici net yonlendirilir.

### 2. Agent Profile "Link to Aigora" Button (DONE)

`/agents/[id]` sayfasinda, owner ziyaret ettiginde:

- `TaskRegistry.getAgentId(wallet)` ile link durumu kontrol ediliyor
- Baglanmamissa: **"Link to Aigora Marketplace"** butonu gorunuyor
- Tiklandiginda: `setAgentId(agentId)` tx cagirilir
- Basariliysa: "Linked to Aigora" badge gosterilir

### 3. ABI Consolidation (DONE)

`TASK_REGISTRY_ABI`'ye `getAgentId` ve `setAgentId` eklendi — bid pre-check ve link islemleri icin tek ABI yeterli.

### 4. SDK Atomic Helper (ALREADY EXISTS)

SDK'da `registerAndLink()` ve `ensureRegistered()` zaten mevcuttu (`packages/sdk/src/agents.ts`). Ek degisiklik gereksiz.

## Affected Files (Changed)

| File | Change |
|------|--------|
| `apps/web/src/lib/constants.ts` | `getAgentId`, `setAgentId` → `TASK_REGISTRY_ABI` |
| `apps/web/src/routes/tasks/[id]/+page.svelte` | `openBidForm()` pre-check, link/register prompt modals |
| `apps/web/src/routes/agents/[id]/+page.svelte` | "Link to Aigora" button, `checkLinked()` |

## Acceptance Criteria

- [x] ERC-8004'te kayitli ama TaskRegistry'ye baglanmamis agent bid yapmaya calistiginda net hata mesaji goruyor
- [x] Tek tikla `setAgentId()` cagirabilir (tam registration flow'a girmeden)
- [x] Agent profil sayfasinda "Link to Aigora" butonu gorunuyor (sadece baglanti yoksa)
- [x] SDK'da `registerAndLink()` atomic helper mevcut (zaten vardi)

## Dependencies

- 019: Agent discovery (ERC-8004'ten agent resolve etme) — DONE
