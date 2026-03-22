import { type Log, type Hex } from 'viem';
import { getSupabase, queueUpsert } from '../supabase.js';

const EVENT_NAMES = ['Deposited', 'Released', 'Refunded', 'Disputed', 'DisputeSettled'] as const;
type EscrowEventName = (typeof EVENT_NAMES)[number];

/**
 * Handle a decoded EscrowVault log.
 * When using getLogs({ events }), viem auto-decodes — log has eventName + args.
 *
 * Only `Deposited` uses an upsert (queued for batch). The rest are
 * conditional .update() calls that must remain direct.
 */
export async function handleEscrowVaultLog(log: Log): Promise<void> {
  const decoded = log as Log & { eventName?: string; args?: Record<string, unknown> };
  const name = decoded.eventName as EscrowEventName | undefined;
  if (!name || !EVENT_NAMES.includes(name)) return;

  const sb = getSupabase();
  const txHash = log.transactionHash!;
  const logIndex = log.logIndex!;

  switch (name) {
    case 'Deposited': {
      const { taskId, depositor, token, amount, fee } = decoded.args as {
        taskId: bigint; depositor: Hex; token: Hex; amount: bigint; fee: bigint;
      };

      queueUpsert('escrows', {
        task_id: Number(taskId),
        depositor: depositor.toLowerCase(),
        token: token.toLowerCase(),
        amount: amount.toString(),
        fee: fee.toString(),
        status: 0,
        tx_hash: txHash,
        log_index: Number(logIndex),
      }, 'task_id');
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
