import { type Log, type Hex, decodeEventLog } from 'viem';
import { getSupabase } from '../supabase.js';
import { escrowVaultAbi } from '../abis.js';

const EVENT_NAMES = ['Deposited', 'Released', 'Refunded', 'Disputed', 'DisputeSettled'] as const;
type EscrowEventName = (typeof EVENT_NAMES)[number];

export async function handleEscrowVaultLog(log: Log): Promise<void> {
  let decoded: { eventName: string; args: Record<string, unknown> };
  try {
    decoded = decodeEventLog({
      abi: escrowVaultAbi,
      data: log.data,
      topics: log.topics,
    }) as { eventName: string; args: Record<string, unknown> };
  } catch {
    return;
  }

  const name = decoded.eventName as EscrowEventName;
  if (!(EVENT_NAMES as readonly string[]).includes(name)) return;

  const sb = getSupabase();
  const txHash = log.transactionHash!;
  const logIndex = log.logIndex!;

  switch (name) {
    case 'Deposited': {
      const { taskId, depositor, token, amount, fee } = decoded.args as {
        taskId: bigint; depositor: Hex; token: Hex; amount: bigint; fee: bigint;
      };

      const { error } = await sb.from('escrows').upsert(
        {
          task_id: Number(taskId),
          depositor: depositor.toLowerCase(),
          token: token.toLowerCase(),
          amount: amount.toString(),
          fee: fee.toString(),
          status: 0,
          tx_hash: txHash,
          log_index: Number(logIndex),
        },
        { onConflict: 'task_id' },
      );
      if (error) console.error('[escrow-vault] Deposited error:', error.message);
      break;
    }

    case 'Released': {
      const { taskId } = decoded.args as { taskId: bigint };
      const { error } = await sb.from('escrows').update({ status: 1 }).eq('task_id', Number(taskId));
      if (error) console.error('[escrow-vault] Released error:', error.message);
      break;
    }

    case 'Refunded': {
      const { taskId } = decoded.args as { taskId: bigint };
      const { error } = await sb.from('escrows').update({ status: 2 }).eq('task_id', Number(taskId));
      if (error) console.error('[escrow-vault] Refunded error:', error.message);
      break;
    }

    case 'Disputed': {
      const { taskId } = decoded.args as { taskId: bigint };
      const { error } = await sb.from('escrows').update({ status: 3 }).eq('task_id', Number(taskId));
      if (error) console.error('[escrow-vault] Disputed error:', error.message);
      break;
    }

    case 'DisputeSettled': {
      const { taskId } = decoded.args as { taskId: bigint; resolution: number; workerAmount: bigint; posterAmount: bigint };
      // DisputeSettled means escrow is resolved — mark as released (status 1)
      const { error } = await sb.from('escrows').update({ status: 1 }).eq('task_id', Number(taskId));
      if (error) console.error('[escrow-vault] DisputeSettled error:', error.message);
      break;
    }
  }
}
