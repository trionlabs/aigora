import {
  type PublicClient,
  type Hex,
  type Log,
  type Abi,
} from 'viem';
import { CONTRACT_DEFS } from './backfill.js';
import { setLastProcessedBlock, getLastProcessedBlock, flushBatch } from './supabase.js';

const POLL_INTERVAL = 5_000; // 5s — Celo block time
let timers: ReturnType<typeof setInterval>[] = [];
let running = true;

/**
 * Start real-time watchers for every contract.
 *
 * Uses manual getLogs polling instead of watchContractEvent because
 * Celo Forno doesn't support eth_newFilter / eth_getFilterChanges.
 */
export function startWatchers(client: PublicClient): void {
  running = true;

  for (const def of CONTRACT_DEFS) {
    if (def.address === '0x0000000000000000000000000000000000000000') {
      console.log(`[watch] ${def.name}: skipped (not deployed)`);
      continue;
    }

    const events = (def.abi as any[]).filter((item: any) => item.type === 'event');
    let polling = false;

    const poll = async () => {
      if (!running || polling) return;
      polling = true;

      try {
        const lastBlock = await getLastProcessedBlock(def.name);
        const chainHead = await client.getBlockNumber();

        if (chainHead <= lastBlock) {
          polling = false;
          return;
        }

        const fromBlock = lastBlock + 1n;
        const logs = await client.getLogs({
          address: def.address,
          events: events as any,
          fromBlock,
          toBlock: chainHead,
        });

        if (logs.length === 0) {
          await setLastProcessedBlock(def.name, chainHead);
          polling = false;
          return;
        }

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
          } catch (err) {
            console.error(
              `[watch] ${def.name} error processing log at block ${log.blockNumber}:`,
              err,
            );
          }
        }

        await flushBatch();
        await setLastProcessedBlock(def.name, chainHead);

        console.log(`[watch] ${def.name}: processed ${logs.length} events up to block ${chainHead}`);
      } catch (err) {
        console.error(`[watch] ${def.name} poll error:`, err);
      } finally {
        polling = false;
      }
    };

    const timer = setInterval(poll, POLL_INTERVAL);
    timers.push(timer);
    console.log(`[watch] Listening to ${def.name} at ${def.address}`);
  }
}

/**
 * Stop all active watchers.
 */
export function stopWatchers(): void {
  running = false;
  for (const timer of timers) {
    clearInterval(timer);
  }
  timers = [];
  console.log('[watch] All watchers stopped');
}
