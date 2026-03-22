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
        for (const log of logs) {
          try {
            // Fetch block timestamp
            const block = await client.getBlock({
              blockNumber: log.blockNumber!,
            });

            // Fetch tx.from
            const tx = await client.getTransaction({
              hash: log.transactionHash!,
            });

            const enriched = log as unknown as Log & {
              _timestamp: bigint;
              _txFrom: Hex;
            };
            enriched._timestamp = block.timestamp;
            enriched._txFrom = tx.from;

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
