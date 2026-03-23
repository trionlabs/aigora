import { type Log, type Hex } from 'viem';
import { getSupabase, queueUpsert, insertNotification, lookupTaskParties } from '../supabase.js';

const EVENT_NAMES = ['DisputeInitiated', 'DisputeResolved'] as const;
type DisputeEventName = (typeof EVENT_NAMES)[number];

/**
 * Handle a decoded DisputeResolver log.
 * When using getLogs({ events }), viem auto-decodes — log has eventName + args.
 *
 * DisputeInitiated uses queueUpsert (new row insert).
 * DisputeResolved uses direct .update() (conditional update on existing row).
 * Activity feed entries are always queued.
 */
export async function handleDisputeResolverLog(log: Log): Promise<void> {
  const decoded = log as Log & { eventName?: string; args?: Record<string, unknown> };
  const name = decoded.eventName as DisputeEventName | undefined;
  if (!name || !EVENT_NAMES.includes(name)) return;

  const sb = getSupabase();
  const txHash = log.transactionHash!;
  const logIndex = log.logIndex!;
  const blockNumber = log.blockNumber!;
  const timestamp =
    (log as unknown as { _timestamp?: bigint })._timestamp ?? 0n;
  const txFrom =
    ((log as unknown as { _txFrom?: Hex })._txFrom ?? '0x0') as Hex;

  switch (name) {
    case 'DisputeInitiated': {
      const { disputeId, taskId } = decoded.args as {
        disputeId: bigint;
        taskId: bigint;
      };

      queueUpsert('disputes', {
        id: disputeId.toString(),
        task_id: taskId.toString(),
        status: 0, // Open
        created_at: Number(timestamp),
        tx_hash: txHash,
        log_index: Number(logIndex),
      }, 'id');

      queueUpsert('activity_feed', {
        id: `${txHash}-${logIndex}`,
        type: 'DisputeInitiated',
        task_id: taskId.toString(),
        actor: txFrom.toLowerCase(),
        data: { disputeId: disputeId.toString() },
        created_at: timestamp.toString(),
        block_number: blockNumber.toString(),
        tx_hash: txHash,
        log_index: Number(logIndex),
      }, 'id');
      break;
    }

    case 'DisputeResolved': {
      const { disputeId, taskId, resolution } = decoded.args as {
        disputeId: bigint;
        taskId: bigint;
        resolution: number;
      };

      // Conditional update — remains direct
      const { error: resolveErr } = await sb
        .from('disputes')
        .update({
          status: 1, // Resolved
          resolution: Number(resolution),
          resolved_at: timestamp.toString(),
        })
        .eq('id', disputeId.toString());
      if (resolveErr) console.error(`[dispute-resolver] DisputeResolved disputes update failed (tx: ${txHash}):`, resolveErr.message);

      queueUpsert('activity_feed', {
        id: `${txHash}-${logIndex}`,
        type: 'DisputeResolved',
        task_id: taskId.toString(),
        actor: txFrom.toLowerCase(),
        data: {
          disputeId: disputeId.toString(),
          resolution: Number(resolution),
        },
        created_at: timestamp.toString(),
        block_number: blockNumber.toString(),
        tx_hash: txHash,
        log_index: Number(logIndex),
      }, 'id');
      break;
    }
  }
}
