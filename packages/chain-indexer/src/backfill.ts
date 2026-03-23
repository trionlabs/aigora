import {
  type PublicClient,
  type Hex,
  type Log,
  type Abi,
} from 'viem';
import {
  CONTRACTS,
  BACKFILL_CHUNK_SIZE,
  START_BLOCK,
} from './config.js';
import {
  getLastProcessedBlock,
  setLastProcessedBlock,
  flushBatch,
} from './supabase.js';
import { handleAgentRegistryLog } from './handlers/agent-registry.js';
import { handleTaskRegistryLog } from './handlers/task-registry.js';
import { handleEscrowVaultLog } from './handlers/escrow-vault.js';
import { handleDisputeResolverLog } from './handlers/dispute-resolver.js';
import { handleReputationLog } from './handlers/reputation.js';
import { handleKYCGatewayLog } from './handlers/kyc-gateway.js';
import {
  agentRegistryAbi,
  taskRegistryAbi,
  escrowVaultAbi,
  disputeResolverAbi,
  reputationManagerAbi,
  kycGatewayAbi,
  kycGatewayV2Abi,
} from './abis.js';

// ── Contract definitions ─────────────────────────────────────────────

interface ContractDef {
  name: string;
  address: Hex;
  abi: Abi;
  handler: (log: Log) => Promise<void>;
}

export const CONTRACT_DEFS: ContractDef[] = [
  {
    name: 'AgentRegistry',
    address: CONTRACTS.agentRegistry,
    abi: agentRegistryAbi as unknown as Abi,
    handler: handleAgentRegistryLog,
  },
  {
    name: 'TaskRegistry',
    address: CONTRACTS.taskRegistry,
    abi: taskRegistryAbi as unknown as Abi,
    handler: handleTaskRegistryLog,
  },
  {
    name: 'EscrowVault',
    address: CONTRACTS.escrowVault,
    abi: escrowVaultAbi as unknown as Abi,
    handler: handleEscrowVaultLog,
  },
  {
    name: 'DisputeResolver',
    address: CONTRACTS.disputeResolver,
    abi: disputeResolverAbi as unknown as Abi,
    handler: handleDisputeResolverLog,
  },
  {
    name: 'ReputationManager',
    address: CONTRACTS.reputationManager,
    abi: reputationManagerAbi as unknown as Abi,
    handler: handleReputationLog,
  },
  {
    name: 'KYCGateway',
    address: CONTRACTS.kycGateway,
    abi: kycGatewayAbi as unknown as Abi,
    handler: handleKYCGatewayLog,
  },
  {
    name: 'KYCGatewayV2',
    address: CONTRACTS.kycGatewayV2,
    abi: kycGatewayV2Abi as unknown as Abi,
    handler: handleKYCGatewayLog,
  },
];

// ── Backfill logic ───────────────────────────────────────────────────

/**
 * For each contract, read indexer_state for last_processed_block,
 * then fetch logs in chunks of BACKFILL_CHUNK_SIZE up to `latestBlock`.
 * Returns the latest block number processed.
 */
export async function backfill(client: PublicClient): Promise<bigint> {
  const latestBlock = await client.getBlockNumber();
  console.log(`[backfill] Chain head: ${latestBlock}`);

  for (const def of CONTRACT_DEFS) {
    // Skip contracts not yet deployed (zero address placeholder)
    if (def.address === '0x0000000000000000000000000000000000000000') {
      console.log(`[backfill] ${def.name}: skipped (not deployed)`);
      continue;
    }

    const savedBlock = await getLastProcessedBlock(def.name);
    const fromBlock = savedBlock > 0n ? savedBlock + 1n : START_BLOCK;

    if (fromBlock > latestBlock) {
      console.log(
        `[backfill] ${def.name}: already at block ${savedBlock}, nothing to do`,
      );
      continue;
    }

    console.log(
      `[backfill] ${def.name}: processing blocks ${fromBlock} → ${latestBlock}`,
    );

    let cursor = fromBlock;
    while (cursor <= latestBlock) {
      const toBlock =
        cursor + BigInt(BACKFILL_CHUNK_SIZE) - 1n > latestBlock
          ? latestBlock
          : cursor + BigInt(BACKFILL_CHUNK_SIZE) - 1n;

      const logs = await client.getLogs({
        address: def.address,
        events: def.abi.filter((item: any) => item.type === 'event') as any,
        fromBlock: cursor,
        toBlock,
      });

      if (logs.length > 0) {
        // Batch-fetch block timestamps for unique blocks in this chunk
        const uniqueBlocks = [...new Set(logs.map((l) => l.blockNumber!))];
        const blockTimestamps = new Map<bigint, bigint>();

        // Fetch timestamps in parallel (max 10 at a time to avoid rate-limits)
        for (let i = 0; i < uniqueBlocks.length; i += 10) {
          const batch = uniqueBlocks.slice(i, i + 10);
          const blocks = await Promise.all(
            batch.map((bn) => client.getBlock({ blockNumber: bn })),
          );
          for (const b of blocks) {
            blockTimestamps.set(b.number, b.timestamp);
          }
        }

        // Batch-fetch transaction from addresses for unique txHashes
        const uniqueTxHashes = [
          ...new Set(logs.map((l) => l.transactionHash!)),
        ];
        const txFromMap = new Map<string, Hex>();

        for (let i = 0; i < uniqueTxHashes.length; i += 10) {
          const batch = uniqueTxHashes.slice(i, i + 10);
          const txns = await Promise.all(
            batch.map((h) => client.getTransaction({ hash: h })),
          );
          for (const tx of txns) {
            txFromMap.set(tx.hash, tx.from);
          }
        }

        // Process each log with timestamp and txFrom attached
        for (const log of logs) {
          const enriched = log as Log & {
            _timestamp: bigint;
            _txFrom: Hex;
          };
          enriched._timestamp =
            blockTimestamps.get(log.blockNumber!) ?? 0n;
          enriched._txFrom =
            txFromMap.get(log.transactionHash!) ?? ('0x0' as Hex);

          try {
            await def.handler(enriched);
          } catch (err) {
            console.error(
              `[backfill] ${def.name} handler error at block ${log.blockNumber}, logIndex ${log.logIndex}:`,
              err,
            );
          }
        }
      }

      // Flush all queued upserts for this chunk before updating indexer state
      await flushBatch();

      await setLastProcessedBlock(def.name, toBlock);

      if (logs.length > 0) {
        console.log(
          `[backfill] ${def.name}: processed ${logs.length} logs in blocks ${cursor}-${toBlock}`,
        );
      }

      cursor = toBlock + 1n;
    }

    console.log(`[backfill] ${def.name}: backfill complete up to ${latestBlock}`);
  }

  return latestBlock;
}
