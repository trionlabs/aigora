import { type Log, type Hex, decodeEventLog } from 'viem';
import { getSupabase } from '../supabase.js';
import { disputeResolverAbi } from '../abis.js';

const EVENT_NAMES = ['DisputeInitiated', 'DisputeResolved'] as const;
type DisputeEventName = (typeof EVENT_NAMES)[number];

export async function handleDisputeResolverLog(log: Log): Promise<void> {
  let decoded: { eventName: string; args: Record<string, unknown> };
  try {
    decoded = decodeEventLog({
      abi: disputeResolverAbi,
      data: log.data,
      topics: log.topics,
    }) as { eventName: string; args: Record<string, unknown> };
  } catch {
    return;
  }

  const name = decoded.eventName as DisputeEventName;
  if (!(EVENT_NAMES as readonly string[]).includes(name)) return;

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

      const { error: disputeErr } = await sb.from('disputes').upsert(
        {
          id: disputeId.toString(),
          task_id: taskId.toString(),
          status: 0, // Open
          created_at: timestamp.toString(),
          tx_hash: txHash,
          log_index: Number(logIndex),
        },
        { onConflict: 'id' },
      );
      if (disputeErr) console.error(`[dispute-resolver] DisputeInitiated disputes upsert failed (tx: ${txHash}):`, disputeErr.message);

      const { error: actErr } = await sb.from('activity_feed').upsert(
        {
          id: `${txHash}-${logIndex}`,
          type: 'DisputeInitiated',
          task_id: taskId.toString(),
          actor: txFrom.toLowerCase(),
          data: { disputeId: disputeId.toString() },
          created_at: timestamp.toString(),
          block_number: blockNumber.toString(),
          tx_hash: txHash,
          log_index: Number(logIndex),
        },
        { onConflict: 'id' },
      );
      if (actErr) console.error(`[dispute-resolver] DisputeInitiated activity_feed upsert failed (tx: ${txHash}):`, actErr.message);
      break;
    }

    case 'DisputeResolved': {
      const { disputeId, taskId, resolution } = decoded.args as {
        disputeId: bigint;
        taskId: bigint;
        resolution: number;
      };

      // First look up the dispute to get taskId (for activity_feed)
      // The DisputeResolver ABI has taskId indexed so we already have it.
      const { error: resolveErr } = await sb
        .from('disputes')
        .update({
          status: 1, // Resolved
          resolution: Number(resolution),
          resolved_at: timestamp.toString(),
        })
        .eq('id', disputeId.toString());
      if (resolveErr) console.error(`[dispute-resolver] DisputeResolved disputes update failed (tx: ${txHash}):`, resolveErr.message);

      const { error: actErr } = await sb.from('activity_feed').upsert(
        {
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
        },
        { onConflict: 'id' },
      );
      if (actErr) console.error(`[dispute-resolver] DisputeResolved activity_feed upsert failed (tx: ${txHash}):`, actErr.message);
      break;
    }
  }
}
