import {
  type PublicClient,
  type Hex,
  type Log,
  type WatchContractEventReturnType,
} from 'viem';
import { CONTRACT_DEFS } from './backfill.js';
import { setLastProcessedBlock, flushBatch } from './supabase.js';

// Store unwatch functions so we can tear them down on shutdown
const unwatchers: WatchContractEventReturnType[] = [];

/**
 * Start real-time watchers for every contract.
 * Each watcher calls the same handler used during backfill,
 * enriching the log with block timestamp and tx.from.
 */
export function startWatchers(client: PublicClient): void {
  for (const def of CONTRACT_DEFS) {
    const unwatch = client.watchContractEvent({
      address: def.address,
      abi: def.abi,
      poll: true,
      pollingInterval: 5_000, // 5s — Celo block time
      onLogs: async (logs) => {
        let maxBlock = 0n;

        // Batch-fetch unique blocks and transactions in parallel
        const uniqueBlocks = [...new Set(logs.map((l) => l.blockNumber!))];
        const uniqueTxHashes = [...new Set(logs.map((l) => l.transactionHash!))];

        const [blockResults, txResults] = await Promise.all([
          Promise.all(uniqueBlocks.map((bn) => client.getBlock({ blockNumber: bn }).catch(() => null))),
          Promise.all(uniqueTxHashes.map((h) => client.getTransaction({ hash: h }).catch(() => null))),
        ]);

        const blockMap = new Map<bigint, bigint>();
        for (let i = 0; i < uniqueBlocks.length; i++) {
          if (blockResults[i]) blockMap.set(uniqueBlocks[i], blockResults[i]!.timestamp);
        }
        const txMap = new Map<string, Hex>();
        for (let i = 0; i < uniqueTxHashes.length; i++) {
          if (txResults[i]) txMap.set(uniqueTxHashes[i], txResults[i]!.from);
        }

        for (const log of logs) {
          try {
            const enriched = log as unknown as Log & {
              _timestamp: bigint;
              _txFrom: Hex;
            };
            enriched._timestamp = blockMap.get(log.blockNumber!) ?? 0n;
            enriched._txFrom = txMap.get(log.transactionHash!) ?? '0x0' as Hex;

            await def.handler(enriched);

            if (log.blockNumber! > maxBlock) {
              maxBlock = log.blockNumber!;
            }
          } catch (err) {
            console.error(
              `[watch] ${def.name} error processing log at block ${log.blockNumber}:`,
              err,
            );
          }
        }

        // Flush all queued upserts after processing the entire event batch
        try {
          await flushBatch();
        } catch (err) {
          console.error(`[watch] ${def.name} batch flush error:`, err);
        }

        // Update indexer_state once for the highest block in this batch
        if (maxBlock > 0n) {
          await setLastProcessedBlock(def.name, maxBlock);
        }
      },
      onError: (err) => {
        console.error(`[watch] ${def.name} subscription error:`, err);
      },
    });

    unwatchers.push(unwatch);
    console.log(`[watch] Listening to ${def.name} at ${def.address}`);
  }
}

/**
 * Stop all active watchers.
 */
export function stopWatchers(): void {
  for (const unwatch of unwatchers) {
    unwatch();
  }
  unwatchers.length = 0;
  console.log('[watch] All watchers stopped');
}
