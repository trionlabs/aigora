/**
 * ERC-8004 Agent Scanner
 *
 * Scans all registered agents on Celo Mainnet and/or Celo Sepolia by
 * sequential ID probing (ownerOf(1)...ownerOf(N)), since the Identity
 * Registry does NOT implement ERC-721 Enumerable.
 *
 * Usage:
 *   tsx src/scanner.ts                  # scan all configured chains
 *   SCAN_CHAINS=42220 tsx src/scanner.ts  # scan mainnet only
 *   SCAN_CHAINS=11142220 tsx src/scanner.ts  # scan testnet only
 */
import 'dotenv/config';
import { createPublicClient, http, defineChain, type PublicClient, type Hex } from 'viem';
import { celo, celoAlfajores } from 'viem/chains';
import { agentRegistryReadAbi } from './abis.js';
import {
  AGENT_REGISTRIES,
  SCANNER_BATCH_SIZE,
  SCANNER_THROTTLE_MS,
} from './config.js';
import {
  getSupabase,
  queueUpsert,
  flushBatch,
  getLastProcessedBlock,
  setLastProcessedBlock,
} from './supabase.js';
import { fetchMetadata } from './handlers/agent-registry.js';

// ── Chain client factory ─────────────────────────────────────────────

const celoSepolia = defineChain({
  id: 11142220,
  name: 'Celo Sepolia',
  nativeCurrency: { name: 'CELO', symbol: 'CELO', decimals: 18 },
  rpcUrls: { default: { http: ['https://forno.celo-sepolia.celo-testnet.org'] } },
});

function createChainClient(chainId: number): PublicClient {
  const registry = AGENT_REGISTRIES[chainId];
  if (!registry) throw new Error(`Unknown chain: ${chainId}`);

  const chain = chainId === 42220 ? celo : celoSepolia;
  return createPublicClient({
    chain,
    transport: http(registry.rpcUrl),
    batch: { multicall: true },
  }) as PublicClient;
}

// ── Binary search for max agent ID ───────────────────────────────────

async function findMaxAgentId(
  client: PublicClient,
  registryAddress: Hex,
  startFrom: number,
): Promise<number> {
  // First, find an upper bound by doubling
  let lo = startFrom;
  let hi = Math.max(startFrom + 1, startFrom * 2);

  // Probe to find an upper bound where ownerOf reverts
  while (true) {
    try {
      await client.readContract({
        address: registryAddress,
        abi: agentRegistryReadAbi,
        functionName: 'ownerOf',
        args: [BigInt(hi)],
      });
      // Still valid — double the range
      lo = hi;
      hi = hi * 2;
      if (hi > 1_000_000) break; // safety cap
    } catch {
      break; // hi is beyond the max
    }
  }

  // Binary search between lo and hi
  while (lo < hi) {
    const mid = Math.floor((lo + hi + 1) / 2);
    try {
      await client.readContract({
        address: registryAddress,
        abi: agentRegistryReadAbi,
        functionName: 'ownerOf',
        args: [BigInt(mid)],
      });
      lo = mid; // mid is valid
    } catch {
      hi = mid - 1; // mid is invalid
    }
  }

  return lo;
}

// ── Scan a single chain ──────────────────────────────────────────────

async function scanChain(chainId: number): Promise<void> {
  const registry = AGENT_REGISTRIES[chainId];
  if (!registry) {
    console.error(`[scanner] Unknown chain ID: ${chainId}`);
    return;
  }

  const stateKey = `AgentScanner_${chainId}`;
  const lastScannedId = Number(await getLastProcessedBlock(stateKey));

  console.log(`[scanner] ${registry.name}: starting from agent #${lastScannedId + 1}`);

  const client = createChainClient(chainId);
  const registryAddress = registry.address.toLowerCase() as Hex;

  // Find the highest valid agent ID
  const startProbe = lastScannedId > 0 ? lastScannedId : 1;
  const maxId = await findMaxAgentId(client, registryAddress, startProbe);

  if (maxId <= lastScannedId) {
    console.log(`[scanner] ${registry.name}: no new agents (max ID: ${maxId})`);
    return;
  }

  console.log(`[scanner] ${registry.name}: scanning agents #${lastScannedId + 1} to #${maxId} (${maxId - lastScannedId} new)`);

  let scanned = 0;
  let failed = 0;

  for (let batchStart = lastScannedId + 1; batchStart <= maxId; batchStart += SCANNER_BATCH_SIZE) {
    const batchEnd = Math.min(batchStart + SCANNER_BATCH_SIZE - 1, maxId);
    const ids = Array.from({ length: batchEnd - batchStart + 1 }, (_, i) => batchStart + i);

    // Batch multicall: ownerOf + tokenURI + getAgentWallet for each ID
    const results = await Promise.allSettled(
      ids.map(async (id) => {
        const [owner, tokenURI, agentWallet] = await Promise.all([
          client.readContract({
            address: registryAddress,
            abi: agentRegistryReadAbi,
            functionName: 'ownerOf',
            args: [BigInt(id)],
          }) as Promise<string>,
          client.readContract({
            address: registryAddress,
            abi: agentRegistryReadAbi,
            functionName: 'tokenURI',
            args: [BigInt(id)],
          }) as Promise<string>,
          client.readContract({
            address: registryAddress,
            abi: agentRegistryReadAbi,
            functionName: 'getAgentWallet',
            args: [BigInt(id)],
          }).catch(() => null) as Promise<string | null>,
        ]);
        return { id, owner, tokenURI, agentWallet };
      }),
    );

    for (const result of results) {
      if (result.status === 'rejected') {
        failed++;
        continue;
      }

      const { id, owner, tokenURI, agentWallet } = result.value;
      const wallet = (agentWallet || owner).toLowerCase();

      queueUpsert('agents', {
        chain_id: chainId,
        id,
        owner: owner.toLowerCase(),
        wallet,
        metadata_uri: tokenURI || '',
        registered_at: 0, // unknown from probe, event handler will overwrite
        reputation_score: 0,
        total_tasks: 0,
        feedback_count: 0,
        self_verified: false,
        tx_hash: `scanner-${chainId}-${id}`,
        log_index: 0,
      }, 'chain_id,id');

      scanned++;
    }

    await flushBatch();

    // Update progress after each batch
    await setLastProcessedBlock(stateKey, BigInt(batchEnd));

    if (scanned % 500 === 0 || batchEnd === maxId) {
      console.log(`[scanner] ${registry.name}: ${scanned}/${maxId - lastScannedId} agents scanned (${failed} failed)`);
    }

    // Throttle to avoid rate limiting
    if (batchEnd < maxId) {
      await new Promise((r) => setTimeout(r, SCANNER_THROTTLE_MS));
    }
  }

  console.log(`[scanner] ${registry.name}: done. ${scanned} agents scanned, ${failed} failed.`);
}

// ── Entry point ──────────────────────────────────────────────────────

async function main(): Promise<void> {
  const scanChainsEnv = process.env.SCAN_CHAINS;
  const chainIds = scanChainsEnv
    ? scanChainsEnv.split(',').map(Number)
    : Object.keys(AGENT_REGISTRIES).map(Number);

  console.log(`[scanner] Scanning chains: ${chainIds.map((id) => AGENT_REGISTRIES[id]?.name || id).join(', ')}`);

  for (const chainId of chainIds) {
    try {
      await scanChain(chainId);
    } catch (err) {
      console.error(`[scanner] Chain ${chainId} failed:`, (err as Error).message);
    }
  }

  console.log('[scanner] All chains complete.');
  process.exit(0);
}

main().catch((err) => {
  console.error('[scanner] Fatal error:', err);
  process.exit(1);
});
