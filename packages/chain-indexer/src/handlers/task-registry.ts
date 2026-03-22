import { type Log, type Hex, decodeEventLog } from 'viem';
import { getSupabase } from '../supabase.js';
import { taskRegistryAbi } from '../abis.js';

// ── Tracked events ───────────────────────────────────────────────────
// Must match the actual TaskRegistry contract events exactly.
const EVENT_NAMES = [
  'TaskPosted',
  'BidSubmitted',
  'BidAccepted',
  'WorkSubmitted',
  'TaskCompleted',
  'RevisionRequested',
  'TaskCancelled',
  'TaskExpired',
  'TaskDisputed',
  'DisputeResolved',
  'BidWithdrawn',
] as const;

type TaskEventName = (typeof EVENT_NAMES)[number];

// ── Handler ──────────────────────────────────────────────────────────
export async function handleTaskRegistryLog(log: Log): Promise<void> {
  let decoded: { eventName: string; args: Record<string, unknown> };
  try {
    decoded = decodeEventLog({
      abi: taskRegistryAbi,
      data: log.data,
      topics: log.topics,
    }) as { eventName: string; args: Record<string, unknown> };
  } catch {
    return;
  }

  const name = decoded.eventName as TaskEventName;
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
    // ── TaskPosted ─────────────────────────────────────────────────
    case 'TaskPosted': {
      const {
        taskId,
        poster,
        category,
        budget,
        deadline,
        paymentToken,
        specIPFS,
        minReputation,
      } = decoded.args as {
        taskId: bigint;
        poster: Hex;
        category: number;
        budget: bigint;
        deadline: bigint;
        paymentToken: Hex;
        specIPFS: string;
        minReputation: bigint;
      };

      const { error: taskErr } = await sb.from('tasks').upsert(
        {
          id: taskId.toString(),
          poster: poster.toLowerCase(),
          budget: budget.toString(),
          payment_token: paymentToken.toLowerCase(),
          deadline: deadline.toString(),
          category: Number(category),
          min_reputation: minReputation.toString(),
          status: 0,
          spec_ipfs: specIPFS,
          created_at: timestamp.toString(),
          tx_hash: txHash,
          log_index: Number(logIndex),
        },
        { onConflict: 'id' },
      );
      if (taskErr) console.error(`[task-registry] TaskPosted tasks upsert failed (tx: ${txHash}):`, taskErr.message);

      const { error: actErr } = await sb.from('activity_feed').upsert(
        {
          id: `${txHash}-${logIndex}`,
          type: 'TaskPosted',
          task_id: taskId.toString(),
          actor: poster.toLowerCase(),
          data: {
            category: Number(category),
            budget: budget.toString(),
            specIPFS,
          },
          created_at: timestamp.toString(),
          block_number: blockNumber.toString(),
          tx_hash: txHash,
          log_index: Number(logIndex),
        },
        { onConflict: 'id' },
      );
      if (actErr) console.error(`[task-registry] TaskPosted activity_feed upsert failed (tx: ${txHash}):`, actErr.message);
      break;
    }

    // ── BidSubmitted ───────────────────────────────────────────────
    // Contract event: BidSubmitted(uint256 indexed taskId, address indexed bidder, uint256 price)
    // Note: no proposalIPFS field in the on-chain event.
    case 'BidSubmitted': {
      const { taskId, bidder, price } = decoded.args as {
        taskId: bigint;
        bidder: Hex;
        price: bigint;
      };

      const { error: bidErr } = await sb.from('bids').upsert(
        {
          id: `${taskId}-${bidder.toLowerCase()}`,
          task_id: taskId.toString(),
          bidder: bidder.toLowerCase(),
          proposed_price: price.toString(),
          status: 0,
          created_at: timestamp.toString(),
          tx_hash: txHash,
          log_index: Number(logIndex),
        },
        { onConflict: 'id' },
      );
      if (bidErr) console.error(`[task-registry] BidSubmitted bids upsert failed (tx: ${txHash}):`, bidErr.message);

      const { error: actErr } = await sb.from('activity_feed').upsert(
        {
          id: `${txHash}-${logIndex}`,
          type: 'BidSubmitted',
          task_id: taskId.toString(),
          actor: bidder.toLowerCase(),
          data: {
            price: price.toString(),
          },
          created_at: timestamp.toString(),
          block_number: blockNumber.toString(),
          tx_hash: txHash,
          log_index: Number(logIndex),
        },
        { onConflict: 'id' },
      );
      if (actErr) console.error(`[task-registry] BidSubmitted activity_feed upsert failed (tx: ${txHash}):`, actErr.message);
      break;
    }

    // ── BidAccepted ────────────────────────────────────────────────
    case 'BidAccepted': {
      const { taskId, bidder } = decoded.args as {
        taskId: bigint;
        bidder: Hex;
      };

      const { error: taskErr } = await sb
        .from('tasks')
        .update({ status: 1, accepted_bidder: bidder.toLowerCase() })
        .eq('id', taskId.toString());
      if (taskErr) console.error(`[task-registry] BidAccepted tasks update failed (tx: ${txHash}):`, taskErr.message);

      const { error: bidErr } = await sb
        .from('bids')
        .update({ status: 1 })
        .eq('id', `${taskId}-${bidder.toLowerCase()}`);
      if (bidErr) console.error(`[task-registry] BidAccepted bids update failed (tx: ${txHash}):`, bidErr.message);

      const { error: actErr } = await sb.from('activity_feed').upsert(
        {
          id: `${txHash}-${logIndex}`,
          type: 'BidAccepted',
          task_id: taskId.toString(),
          actor: bidder.toLowerCase(),
          created_at: timestamp.toString(),
          block_number: blockNumber.toString(),
          tx_hash: txHash,
          log_index: Number(logIndex),
        },
        { onConflict: 'id' },
      );
      if (actErr) console.error(`[task-registry] BidAccepted activity_feed upsert failed (tx: ${txHash}):`, actErr.message);
      break;
    }

    // ── WorkSubmitted ──────────────────────────────────────────────
    case 'WorkSubmitted': {
      const { taskId, deliverableIPFS } = decoded.args as {
        taskId: bigint;
        deliverableIPFS: string;
      };

      const { error: taskErr } = await sb
        .from('tasks')
        .update({ status: 2, deliverable_ipfs: deliverableIPFS })
        .eq('id', taskId.toString());
      if (taskErr) console.error(`[task-registry] WorkSubmitted tasks update failed (tx: ${txHash}):`, taskErr.message);

      const { error: actErr } = await sb.from('activity_feed').upsert(
        {
          id: `${txHash}-${logIndex}`,
          type: 'WorkSubmitted',
          task_id: taskId.toString(),
          actor: txFrom.toLowerCase(),
          data: { deliverableIPFS },
          created_at: timestamp.toString(),
          block_number: blockNumber.toString(),
          tx_hash: txHash,
          log_index: Number(logIndex),
        },
        { onConflict: 'id' },
      );
      if (actErr) console.error(`[task-registry] WorkSubmitted activity_feed upsert failed (tx: ${txHash}):`, actErr.message);
      break;
    }

    // ── TaskCompleted ──────────────────────────────────────────────
    case 'TaskCompleted': {
      const { taskId } = decoded.args as { taskId: bigint };

      const { error: taskErr } = await sb
        .from('tasks')
        .update({ status: 4, completed_at: timestamp.toString() })
        .eq('id', taskId.toString());
      if (taskErr) console.error(`[task-registry] TaskCompleted tasks update failed (tx: ${txHash}):`, taskErr.message);

      const { error: actErr } = await sb.from('activity_feed').upsert(
        {
          id: `${txHash}-${logIndex}`,
          type: 'TaskCompleted',
          task_id: taskId.toString(),
          actor: txFrom.toLowerCase(),
          created_at: timestamp.toString(),
          block_number: blockNumber.toString(),
          tx_hash: txHash,
          log_index: Number(logIndex),
        },
        { onConflict: 'id' },
      );
      if (actErr) console.error(`[task-registry] TaskCompleted activity_feed upsert failed (tx: ${txHash}):`, actErr.message);
      break;
    }

    // ── RevisionRequested ──────────────────────────────────────────
    case 'RevisionRequested': {
      const { taskId, revisionCount } = decoded.args as {
        taskId: bigint;
        revisionCount: number;
      };

      const { error } = await sb
        .from('tasks')
        .update({ status: 3, revision_count: Number(revisionCount) })
        .eq('id', taskId.toString());
      if (error) console.error(`[task-registry] RevisionRequested tasks update failed (tx: ${txHash}):`, error.message);
      break;
    }

    // ── TaskCancelled ──────────────────────────────────────────────
    case 'TaskCancelled': {
      const { taskId } = decoded.args as { taskId: bigint };

      const { error: taskErr } = await sb
        .from('tasks')
        .update({ status: 6 })
        .eq('id', taskId.toString());
      if (taskErr) console.error(`[task-registry] TaskCancelled tasks update failed (tx: ${txHash}):`, taskErr.message);

      const { error: actErr } = await sb.from('activity_feed').upsert(
        {
          id: `${txHash}-${logIndex}`,
          type: 'TaskCancelled',
          task_id: taskId.toString(),
          actor: txFrom.toLowerCase(),
          created_at: timestamp.toString(),
          block_number: blockNumber.toString(),
          tx_hash: txHash,
          log_index: Number(logIndex),
        },
        { onConflict: 'id' },
      );
      if (actErr) console.error(`[task-registry] TaskCancelled activity_feed upsert failed (tx: ${txHash}):`, actErr.message);
      break;
    }

    // ── TaskExpired ────────────────────────────────────────────────
    case 'TaskExpired': {
      const { taskId } = decoded.args as { taskId: bigint };

      const { error: taskErr } = await sb
        .from('tasks')
        .update({ status: 7 })
        .eq('id', taskId.toString());
      if (taskErr) console.error(`[task-registry] TaskExpired tasks update failed (tx: ${txHash}):`, taskErr.message);

      const { error: actErr } = await sb.from('activity_feed').upsert(
        {
          id: `${txHash}-${logIndex}`,
          type: 'TaskExpired',
          task_id: taskId.toString(),
          actor: txFrom.toLowerCase(),
          created_at: timestamp.toString(),
          block_number: blockNumber.toString(),
          tx_hash: txHash,
          log_index: Number(logIndex),
        },
        { onConflict: 'id' },
      );
      if (actErr) console.error(`[task-registry] TaskExpired activity_feed upsert failed (tx: ${txHash}):`, actErr.message);
      break;
    }

    // ── TaskDisputed ───────────────────────────────────────────────
    // Contract event: TaskDisputed(uint256 indexed taskId)
    // Note: no disputedBy field in the on-chain event; use txFrom instead.
    case 'TaskDisputed': {
      const { taskId } = decoded.args as {
        taskId: bigint;
      };

      const { error: taskErr } = await sb
        .from('tasks')
        .update({ status: 8 })
        .eq('id', taskId.toString());
      if (taskErr) console.error(`[task-registry] TaskDisputed tasks update failed (tx: ${txHash}):`, taskErr.message);

      const { error: actErr } = await sb.from('activity_feed').upsert(
        {
          id: `${txHash}-${logIndex}`,
          type: 'TaskDisputed',
          task_id: taskId.toString(),
          actor: txFrom.toLowerCase(),
          created_at: timestamp.toString(),
          block_number: blockNumber.toString(),
          tx_hash: txHash,
          log_index: Number(logIndex),
        },
        { onConflict: 'id' },
      );
      if (actErr) console.error(`[task-registry] TaskDisputed activity_feed upsert failed (tx: ${txHash}):`, actErr.message);
      break;
    }

    // ── DisputeResolved (on TaskRegistry) ──────────────────────────
    case 'DisputeResolved': {
      const { taskId, resolution } = decoded.args as {
        taskId: bigint;
        resolution: number;
      };

      // Resolution: 0=FavorPoster, 1=FavorWorker, 2=Split
      // FavorPoster -> Cancelled(6), FavorWorker/Split -> Completed(4)
      const newStatus = Number(resolution) === 0 ? 6 : 4;

      const { error: taskErr } = await sb
        .from('tasks')
        .update({ status: newStatus, completed_at: timestamp.toString() })
        .eq('id', taskId.toString());
      if (taskErr) console.error(`[task-registry] DisputeResolved tasks update failed (tx: ${txHash}):`, taskErr.message);

      const { error: actErr } = await sb.from('activity_feed').upsert(
        {
          id: `${txHash}-${logIndex}`,
          type: 'DisputeResolved',
          task_id: taskId.toString(),
          actor: txFrom.toLowerCase(),
          data: { resolution: Number(resolution) },
          created_at: timestamp.toString(),
          block_number: blockNumber.toString(),
          tx_hash: txHash,
          log_index: Number(logIndex),
        },
        { onConflict: 'id' },
      );
      if (actErr) console.error(`[task-registry] DisputeResolved activity_feed upsert failed (tx: ${txHash}):`, actErr.message);
      break;
    }

    // ── BidWithdrawn ───────────────────────────────────────────────
    case 'BidWithdrawn': {
      const { taskId, bidder } = decoded.args as {
        taskId: bigint;
        bidder: Hex;
      };

      const { error: bidErr } = await sb
        .from('bids')
        .update({ status: 3 }) // Withdrawn
        .eq('id', `${taskId}-${bidder.toLowerCase()}`);
      if (bidErr) console.error(`[task-registry] BidWithdrawn bids update failed (tx: ${txHash}):`, bidErr.message);

      const { error: actErr } = await sb.from('activity_feed').upsert(
        {
          id: `${txHash}-${logIndex}`,
          type: 'BidWithdrawn',
          task_id: taskId.toString(),
          actor: bidder.toLowerCase(),
          created_at: timestamp.toString(),
          block_number: blockNumber.toString(),
          tx_hash: txHash,
          log_index: Number(logIndex),
        },
        { onConflict: 'id' },
      );
      if (actErr) console.error(`[task-registry] BidWithdrawn activity_feed upsert failed (tx: ${txHash}):`, actErr.message);
      break;
    }
  }
}
