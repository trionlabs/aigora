# Wallet & Environment Configuration

> Operational guide for managing wallets, API keys, and environment variables across the Aigora monorepo.

## Wallet Architecture

Aigora uses 4 distinct wallets, each with a specific role:

```
┌─ DEPLOYER ──────────────────────────────────────────────┐
│  Deploys smart contracts to Celo                        │
│  Key: DEPLOYER_PRIVATE_KEY (packages/contracts/.env)    │
│  Address: derived from private key                      │
│  Used by: hardhat deploy scripts only                   │
│  ⚠ Has admin access to AigoraHub                       │
└─────────────────────────────────────────────────────────┘

┌─ REVENUE ───────────────────────────────────────────────┐
│  Receives x402 micropayment revenue (USDC)              │
│  Env: X402_RECEIVER (apps/web/.env)                     │
│  Used by: x402 settlePayment payTo parameter            │
│  💰 This is where AI enrichment fees go                │
└─────────────────────────────────────────────────────────┘

┌─ THIRDWEB PROJECT ──────────────────────────────────────┐
│  Signs x402 settlement transactions (managed by thirdweb)│
│  Env: X402_SERVER_WALLET (apps/web/.env)                │
│  Found in: thirdweb dashboard → project → x402          │
│  🔒 You don't control this key — thirdweb manages it   │
└─────────────────────────────────────────────────────────┘

┌─ DEVELOPER FEE ─────────────────────────────────────────┐
│  Receives developer fee percentage on x402 transactions │
│  Set in: thirdweb dashboard → x402 → Fee Sharing        │
│  Not in .env — configured via thirdweb UI only          │
└─────────────────────────────────────────────────────────┘
```

## Fee Structure

| Layer | Fee | Recipient | How |
|-------|-----|-----------|-----|
| **x402 (AI enrichment)** | $0.01 USDC per spec generation | Revenue wallet | settlePayment |
| **thirdweb service** | 0.3% of x402 amount | thirdweb | Automatic |
| **Developer fee** | 2.2% of x402 amount | Developer fee wallet | thirdweb dashboard |
| **Escrow (task posting)** | 2.5% of task budget | Treasury (EscrowVault) | Smart contract |

## Environment Files

### `apps/web/.env`

The main configuration file for the web app.

| Variable | Required | Purpose |
|----------|----------|---------|
| `OPENROUTER_API_KEY` | Yes | AI spec generation (OpenRouter) |
| `OPENROUTER_MODEL` | No | AI model (default: qwen/qwen3-235b) |
| `PINATA_API_KEY` | No | IPFS uploads (empty = dev hash fallback) |
| `SUPABASE_URL` | Yes | Supabase Postgres (server-side) |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase admin access (bypasses RLS) |
| `PUBLIC_SUPABASE_URL` | Yes | Supabase (client-side, public) |
| `PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase (client-side, RLS enforced) |
| `SESSION_SECRET` | No | HMAC key for session cookies. If unset: random per restart |
| `THIRDWEB_SECRET_KEY` | No | x402 payments. If unset: AI features are free |
| `X402_SERVER_WALLET` | No | thirdweb project wallet for settlement |
| `X402_RECEIVER` | No | Your wallet that receives USDC revenue |
| `CELO_MAINNET` | No | Set `true` for mainnet, unset for Sepolia |

**Dev mode behavior when x402 keys are not set:**
- `guardX402()` returns null → AI features are free
- `guardSession()` returns dev session → no wallet signature needed
- All functionality works, just no payments collected

### `packages/contracts/.env`

| Variable | Required | Purpose |
|----------|----------|---------|
| `DEPLOYER_PRIVATE_KEY` | Yes | Wallet private key for contract deployment |

### `packages/chain-indexer/.env`

| Variable | Required | Purpose |
|----------|----------|---------|
| `SUPABASE_URL` | Yes | Supabase connection |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase write access |
| `RPC_URL` | No | Celo RPC (default: forno) |
| `HEALTH_PORT` | No | Health check server (default: 3001) |

## Security Rules

### Source Code

1. **NEVER** put private keys, API keys, or secrets in source files
2. **NEVER** hardcode fallback addresses or default secrets
3. **NEVER** log request bodies that may contain user data
4. All secrets must come from `env` (SvelteKit `$env/dynamic/private`)
5. Client-side code must NEVER import from `$env/dynamic/private`

### .env Files

1. All `.env` files are in `.gitignore` — verified ✅
2. `.env.example` files show structure with empty values — no real keys
3. Before committing, always verify: `git status` should NOT show `.env`
4. Rotate keys if you suspect exposure

### Pre-deployment Checklist

- [ ] `SESSION_SECRET` is set (not empty) — `openssl rand -hex 32`
- [ ] `THIRDWEB_SECRET_KEY` is set
- [ ] `X402_SERVER_WALLET` matches thirdweb dashboard
- [ ] `X402_RECEIVER` is your controlled wallet
- [ ] `DEPLOYER_PRIVATE_KEY` is a dedicated deployer (not your main wallet)
- [ ] Developer fee wallet set in thirdweb dashboard
- [ ] `CELO_MAINNET=true` for production

## Network Configuration

| Network | Chain ID | RPC | USDC |
|---------|----------|-----|------|
| **Celo Sepolia** (testnet) | 11142220 | `https://forno.celo-sepolia.celo-testnet.org` | `0x01C5C0122039549AD1493B8220cABEdD739BC44E` |
| **Celo Mainnet** | 42220 | `https://forno.celo.org` | `0xcebA9300f2b948710d2653dD7B07f33A8B32118C` |

Switching between networks:
- Set/unset `CELO_MAINNET` in `apps/web/.env`
- Redeploy contracts with mainnet RPC in `packages/contracts/.env`
- Update `apps/web/src/lib/addresses.ts` with mainnet contract addresses

## Wallet Generation

To create new wallets for production:

```bash
# Generate a new random wallet
node -e "const { generatePrivateKey, privateKeyToAddress } = require('viem/accounts'); const pk = generatePrivateKey(); console.log('Private Key:', pk); console.log('Address:', privateKeyToAddress(pk));"

# Or use cast (foundry)
cast wallet new
```

**Store private keys securely** — never in git, never in shared docs. Use a password manager or hardware wallet for production keys.
