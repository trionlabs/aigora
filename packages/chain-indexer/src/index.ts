import 'dotenv/config';
import { createPublicClient, http, type PublicClient, defineChain } from 'viem';
import { RPC_URL, CHAIN_ID, IS_MAINNET } from './config.js';
import { acquireAdvisoryLock, releaseAdvisoryLock, enableNotifications } from './supabase.js';
import { backfill } from './backfill.js';
import { startWatchers, stopWatchers } from './watcher.js';
import { startHealthServer, stopHealthServer } from './health.js';

// ── Chain definition ─────────────────────────────────────────────────
// Using defineChain instead of viem/chains to avoid Celo-specific
// transaction type serializers that cause generic PublicClient mismatch.
const chain = defineChain({
  id: CHAIN_ID,
  name: IS_MAINNET ? 'Celo' : 'Celo Sepolia',
  nativeCurrency: { name: 'CELO', symbol: 'CELO', decimals: 18 },
  rpcUrls: {
    default: { http: [RPC_URL] },
  },
  blockExplorers: {
    default: {
      name: IS_MAINNET ? 'Celoscan' : 'Celo Sepolia Blockscout',
      url: IS_MAINNET
        ? 'https://celoscan.io'
        : 'https://celo-sepolia.blockscout.com',
    },
  },
  testnet: !IS_MAINNET,
});

// ── Viem client ──────────────────────────────────────────────────────
const client: PublicClient = createPublicClient({
  chain,
  transport: http(RPC_URL),
  batch: { multicall: true },
});

// ── Graceful shutdown ────────────────────────────────────────────────
let shuttingDown = false;

function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n[main] Received ${signal}, shutting down...`);

  stopWatchers();
  stopHealthServer();

  // Release advisory lock and exit
  releaseAdvisoryLock().finally(() => {
    console.log('[main] Goodbye');
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

// ── Main ─────────────────────────────────────────────────────────────
async function main() {
  console.log(`[main] Aigora chain-indexer starting on ${IS_MAINNET ? 'Celo Mainnet' : 'Celo Sepolia'}...`);

  // 1. Advisory lock (single-writer guarantee)
  const gotLock = await acquireAdvisoryLock();
  if (!gotLock) {
    console.error(
      '[main] Another indexer instance holds the advisory lock. Exiting.',
    );
    process.exit(1);
  }
  console.log('[main] Advisory lock acquired');

  // 2. Health check server
  startHealthServer();

  // 3. Historical backfill
  console.log('[main] Starting backfill...');
  const latestBlock = await backfill(client);
  console.log(`[main] Backfill complete at block ${latestBlock}`);

  // 4. Enable notifications (only during live watching, not backfill)
  enableNotifications();

  // 5. Real-time event watching
  console.log('[main] Starting real-time watchers...');
  startWatchers(client);
  console.log('[main] Indexer is live and watching for events');
}

main().catch((err) => {
  console.error('[main] Fatal error:', err);
  process.exit(1);
});
