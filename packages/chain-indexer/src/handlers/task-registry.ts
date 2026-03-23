import { type Log, type Hex } from 'viem';
import { getSupabase, queueUpsert, insertNotification, lookupTaskParties } from '../supabase.js';
import { fetchMetadata } from './agent-registry.js';

// Review timeout in seconds (matches AigoraHub deploy config)
const REVIEW_TIMEOUT = 86400; // 24 hours

/** Map IPFS spec solverType → DB solver_type (constrained to 'any'|'agent'|'human') */
function mapSolverType(specSolverType: string | undefined): string {
  if (specSolverType === 'bot') return 'agent';
  if (specSolverType === 'human') return 'human';
  return 'any'; // 'any', 'human+bot', or undefined all map to 'any'
}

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
  'TaskSubmissionExpired',
  'TaskDisputed',
  'DisputeResolved',
  'BidWithdrawn',
] as const;

type TaskEventName = (typeof EVENT_NAMES)[number];

// ── Handler ──────────────────────────────────────────────────────────
/**
 * Handle a decoded TaskRegistry log.
 * When using getLogs({ events }), viem auto-decodes — log has eventName + args.
 *
 * Upsert operations are queued via queueUpsert() and flushed in bulk
 * by the caller (backfill/watcher) after each block or event batch.
 * Conditional .update() calls remain direct since they use .eq() filters.
 */
export async function handleTaskRegistryLog(log: Log): Promise<void> {
  const decoded = log as Log & { eventName?: string; args?: Record<string, unknown> };
  const name = decoded.eventName as TaskEventName | undefined;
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

      queueUpsert('tasks', {
        id: taskId.toString(),
        poster: poster.toLowerCase(),
        budget: budget.toString(),
        payment_token: paymentToken.toLowerCase(),
        deadline: deadline.toString(),
        category: Number(category),
        min_reputation: minReputation.toString(),
        status: 0,
        spec_ipfs: specIPFS,
        solver_type: 'any',
        created_at: Number(timestamp),
        tx_hash: txHash,
        log_index: Number(logIndex),
      }, 'id');

      // Async: denormalize spec fields from IPFS (non-blocking, best-effort)
      fetchMetadata(specIPFS).then(async (spec) => {
        if (!spec) return;
        const solverType = mapSolverType(spec.solverType);
        const updates: Record<string, unknown> = {};
        if (solverType !== 'any') updates.solver_type = solverType;
        if (spec.title) updates.spec_title = spec.title;
        if (spec.description) updates.spec_description = spec.description.slice(0, 1000);
        if (Object.keys(updates).length === 0) return;
        const { error: updateErr } = await sb.from('tasks').update(updates).eq('id', taskId.toString());
        if (updateErr) console.warn(`[task-registry] spec denorm failed for task ${taskId}:`, updateErr.message);
      }).catch((e) => console.warn(`[task-registry] spec fetch failed for task ${taskId}:`, e.message));

      queueUpsert('activity_feed', {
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
      }, 'id');
      break;
    }

    // ── BidSubmitted ───────────────────────────────────────────────
    // Contract event: BidSubmitted(uint256 indexed taskId, address indexed bidder, uint256 price, string proposalIPFS)
    case 'BidSubmitted': {
      const { taskId, bidder, price, proposalIPFS } = decoded.args as {
        taskId: bigint;
        bidder: Hex;
        price: bigint;
        proposalIPFS: string;
      };

      queueUpsert('bids', {
        id: `${taskId}-${bidder.toLowerCase()}`,
        task_id: taskId.toString(),
        bidder: bidder.toLowerCase(),
        proposed_price: price.toString(),
        proposal_ipfs: proposalIPFS,
        status: 0,
        created_at: Number(timestamp),
        tx_hash: txHash,
        log_index: Number(logIndex),
      }, 'id');

      queueUpsert('activity_feed', {
        id: `${txHash}-${logIndex}`,
        type: 'BidSubmitted',
        task_id: taskId.toString(),
        actor: bidder.toLowerCase(),
        data: {
          price: price.toString(),
          proposalIPFS,
        },
        created_at: timestamp.toString(),
        block_number: blockNumber.toString(),
        tx_hash: txHash,
        log_index: Number(logIndex),
      }, 'id');

      // Notify poster about new bid
      const { poster: bidPoster } = await lookupTaskParties(taskId.toString());
      if (bidPoster) {
        await insertNotification({
          wallet: bidPoster,
          type: 'BidReceived',
          title: `New bid on task #${taskId}`,
          data: { bidder: bidder.toLowerCase(), price: price.toString() },
          relatedTaskId: Number(taskId),
        });
      }
      break;
    }

    // ── BidAccepted ────────────────────────────────────────────────
    case 'BidAccepted': {
      const { taskId, bidder, submissionDeadline } = decoded.args as {
        taskId: bigint;
        bidder: Hex;
        submissionDeadline: bigint;
      };

      // Run independent updates in parallel
      const [{ error: taskErr }, { error: bidErr }, { error: escrowErr }] = await Promise.all([
        sb.from('tasks')
          .update({
            status: 1,
            accepted_bidder: bidder.toLowerCase(),
            submission_deadline: Number(submissionDeadline),
          })
          .eq('id', taskId.toString()),
        sb.from('bids')
          .update({ status: 1 })
          .eq('id', `${taskId}-${bidder.toLowerCase()}`),
        sb.from('escrows')
          .update({ beneficiary: bidder.toLowerCase() })
          .eq('task_id', taskId.toString()),
      ]);
      if (taskErr) console.error(`[task-registry] BidAccepted tasks update failed (tx: ${txHash}):`, taskErr.message);
      if (bidErr) console.error(`[task-registry] BidAccepted bids update failed (tx: ${txHash}):`, bidErr.message);
      if (escrowErr) console.error(`[task-registry] BidAccepted escrows update failed (tx: ${txHash}):`, escrowErr.message);

      queueUpsert('activity_feed', {
        id: `${txHash}-${logIndex}`,
        type: 'BidAccepted',
        task_id: taskId.toString(),
        actor: txFrom.toLowerCase(),
        recipient: bidder.toLowerCase(),
        created_at: timestamp.toString(),
        block_number: blockNumber.toString(),
        tx_hash: txHash,
        log_index: Number(logIndex),
      }, 'id');

      // Notify accepted worker
      await insertNotification({
        wallet: bidder.toLowerCase(),
        type: 'BidAccepted',
        title: `Your bid was accepted on task #${taskId}`,
        relatedTaskId: Number(taskId),
      });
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
        .update({
          status: 2,
          deliverable_ipfs: deliverableIPFS,
          review_deadline: Number(timestamp) + REVIEW_TIMEOUT,
        })
        .eq('id', taskId.toString());
      if (taskErr) console.error(`[task-registry] WorkSubmitted tasks update failed (tx: ${txHash}):`, taskErr.message);

      queueUpsert('activity_feed', {
        id: `${txHash}-${logIndex}`,
        type: 'WorkSubmitted',
        task_id: taskId.toString(),
        actor: txFrom.toLowerCase(),
        data: { deliverableIPFS },
        created_at: timestamp.toString(),
        block_number: blockNumber.toString(),
        tx_hash: txHash,
        log_index: Number(logIndex),
      }, 'id');

      // Notify poster about work submission
      const { poster: wsPoster } = await lookupTaskParties(taskId.toString());
      if (wsPoster) {
        await insertNotification({
          wallet: wsPoster,
          type: 'WorkSubmitted',
          title: `Work submitted on task #${taskId}`,
          description: 'Review the deliverable and approve, request revision, or dispute.',
          relatedTaskId: Number(taskId),
        });
      }
      break;
    }

    // ── TaskCompleted ──────────────────────────────────────────────
    case 'TaskCompleted': {
      const { taskId } = decoded.args as { taskId: bigint };

      // Heuristic: if caller != poster, it's triggerAutoApprove (permissionless)
      const { poster: tcPoster } = await lookupTaskParties(taskId.toString());
      const isAutoApprove = tcPoster && txFrom.toLowerCase() !== tcPoster.toLowerCase();
      const completedStatus = isAutoApprove ? 5 : 4;

      const { error: taskErr } = await sb
        .from('tasks')
        .update({ status: completedStatus, completed_at: timestamp.toString() })
        .eq('id', taskId.toString());
      if (taskErr) console.error(`[task-registry] TaskCompleted tasks update failed (tx: ${txHash}):`, taskErr.message);

      queueUpsert('activity_feed', {
        id: `${txHash}-${logIndex}`,
        type: 'TaskCompleted',
        task_id: taskId.toString(),
        actor: txFrom.toLowerCase(),
        created_at: timestamp.toString(),
        block_number: blockNumber.toString(),
        tx_hash: txHash,
        log_index: Number(logIndex),
      }, 'id');

      // Notify worker about completion & payment
      const { worker: tcWorker } = await lookupTaskParties(taskId.toString());
      if (tcWorker) {
        await insertNotification({
          wallet: tcWorker,
          type: 'TaskCompleted',
          title: `Task #${taskId} completed — payment released`,
          relatedTaskId: Number(taskId),
        });
      }
      break;
    }

    // ── RevisionRequested ──────────────────────────────────────────
    // Contract event: RevisionRequested(uint256 indexed taskId, uint8 revisionCount, string feedbackIPFS)
    case 'RevisionRequested': {
      const { taskId, revisionCount, feedbackIPFS } = decoded.args as {
        taskId: bigint;
        revisionCount: number;
        feedbackIPFS: string;
      };

      const { error } = await sb
        .from('tasks')
        .update({ status: 3, revision_count: Number(revisionCount), feedback_ipfs: feedbackIPFS })
        .eq('id', taskId.toString());
      if (error) console.error(`[task-registry] RevisionRequested tasks update failed (tx: ${txHash}):`, error.message);

      // Notify worker about revision request
      const { worker: rrWorker } = await lookupTaskParties(taskId.toString());
      if (rrWorker) {
        await insertNotification({
          wallet: rrWorker,
          type: 'RevisionRequested',
          title: `Revision requested on task #${taskId}`,
          description: `Revision #${revisionCount} — review feedback and resubmit.`,
          relatedTaskId: Number(taskId),
        });
      }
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

      queueUpsert('activity_feed', {
        id: `${txHash}-${logIndex}`,
        type: 'TaskCancelled',
        task_id: taskId.toString(),
        actor: txFrom.toLowerCase(),
        created_at: timestamp.toString(),
        block_number: blockNumber.toString(),
        tx_hash: txHash,
        log_index: Number(logIndex),
      }, 'id');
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

      queueUpsert('activity_feed', {
        id: `${txHash}-${logIndex}`,
        type: 'TaskExpired',
        task_id: taskId.toString(),
        actor: txFrom.toLowerCase(),
        created_at: timestamp.toString(),
        block_number: blockNumber.toString(),
        tx_hash: txHash,
        log_index: Number(logIndex),
      }, 'id');

      // Notify poster (and worker if assigned)
      const teParties = await lookupTaskParties(taskId.toString());
      if (teParties.poster) {
        await insertNotification({
          wallet: teParties.poster,
          type: 'TaskExpired',
          title: `Task #${taskId} expired`,
          description: 'Task deadline passed — budget refunded.',
          relatedTaskId: Number(taskId),
        });
      }
      if (teParties.worker) {
        await insertNotification({
          wallet: teParties.worker,
          type: 'TaskExpired',
          title: `Task #${taskId} expired`,
          relatedTaskId: Number(taskId),
        });
      }
      break;
    }

    // ── TaskSubmissionExpired ────────────────────────────────────────
    case 'TaskSubmissionExpired': {
      const { taskId } = decoded.args as { taskId: bigint };

      const { error: taskErr } = await sb
        .from('tasks')
        .update({ status: 7 }) // Expired
        .eq('id', taskId.toString());
      if (taskErr) console.error(`[task-registry] TaskSubmissionExpired tasks update failed (tx: ${txHash}):`, taskErr.message);

      queueUpsert('activity_feed', {
        id: `${txHash}-${logIndex}`,
        type: 'TaskSubmissionExpired',
        task_id: taskId.toString(),
        actor: txFrom.toLowerCase(),
        description: 'Worker missed submission deadline — task expired',
        created_at: timestamp.toString(),
        block_number: blockNumber.toString(),
        tx_hash: txHash,
        log_index: Number(logIndex),
      }, 'id');

      // Notify poster about missed deadline
      const { poster: tsePoster } = await lookupTaskParties(taskId.toString());
      if (tsePoster) {
        await insertNotification({
          wallet: tsePoster,
          type: 'TaskExpired',
          title: `Worker missed deadline on task #${taskId}`,
          description: 'Submission deadline passed — budget refunded.',
          relatedTaskId: Number(taskId),
        });
      }
      break;
    }

    // ── TaskDisputed ───────────────────────────────────────────────
    // Contract event: TaskDisputed(uint256 indexed taskId, address disputedBy)
    case 'TaskDisputed': {
      const { taskId, disputedBy } = decoded.args as {
        taskId: bigint;
        disputedBy: Hex;
      };

      const { error: taskErr } = await sb
        .from('tasks')
        .update({ status: 8, dispute_initiated_by: disputedBy.toLowerCase() })
        .eq('id', taskId.toString());
      if (taskErr) console.error(`[task-registry] TaskDisputed tasks update failed (tx: ${txHash}):`, taskErr.message);

      queueUpsert('activity_feed', {
        id: `${txHash}-${logIndex}`,
        type: 'TaskDisputed',
        task_id: taskId.toString(),
        actor: disputedBy.toLowerCase(),
        created_at: timestamp.toString(),
        block_number: blockNumber.toString(),
        tx_hash: txHash,
        log_index: Number(logIndex),
      }, 'id');

      // Notify both parties about dispute
      const tdParties = await lookupTaskParties(taskId.toString());
      const disputeInitiator = disputedBy.toLowerCase();
      // Notify the OTHER party (the one who didn't initiate)
      if (tdParties.poster && tdParties.poster !== disputeInitiator) {
        await insertNotification({
          wallet: tdParties.poster,
          type: 'TaskDisputed',
          title: `Task #${taskId} disputed`,
          description: 'A dispute has been opened. A validator will review the case.',
          relatedTaskId: Number(taskId),
        });
      }
      if (tdParties.worker && tdParties.worker !== disputeInitiator) {
        await insertNotification({
          wallet: tdParties.worker,
          type: 'TaskDisputed',
          title: `Task #${taskId} disputed`,
          description: 'A dispute has been opened. A validator will review the case.',
          relatedTaskId: Number(taskId),
        });
      }
      break;
    }

    // ── DisputeResolved (on TaskRegistry) ──────────────────────────
    case 'DisputeResolved': {
      const { taskId, resolution } = decoded.args as {
        taskId: bigint;
        resolution: number;
      };

      // Resolution enum: None(0), FavorPoster(1), FavorWorker(2), Split(3)
      // FavorPoster -> Cancelled(6), FavorWorker/Split -> Completed(4)
      const newStatus = Number(resolution) === 1 ? 6 : 4;

      const { error: taskErr } = await sb
        .from('tasks')
        .update({ status: newStatus, completed_at: timestamp.toString() })
        .eq('id', taskId.toString());
      if (taskErr) console.error(`[task-registry] DisputeResolved tasks update failed (tx: ${txHash}):`, taskErr.message);

      queueUpsert('activity_feed', {
        id: `${txHash}-${logIndex}`,
        type: 'DisputeResolved',
        task_id: taskId.toString(),
        actor: txFrom.toLowerCase(),
        data: { resolution: Number(resolution) },
        created_at: timestamp.toString(),
        block_number: blockNumber.toString(),
        tx_hash: txHash,
        log_index: Number(logIndex),
      }, 'id');

      // Notify both parties about resolution
      const resLabels: Record<number, string> = { 1: 'in favor of poster', 2: 'in favor of worker', 3: 'split' };
      const resLabel = resLabels[Number(resolution)] ?? 'resolved';
      const drParties = await lookupTaskParties(taskId.toString());
      for (const wallet of [drParties.poster, drParties.worker]) {
        if (wallet) {
          await insertNotification({
            wallet,
            type: 'DisputeResolved',
            title: `Dispute resolved on task #${taskId}`,
            description: `Resolution: ${resLabel}.`,
            data: { resolution: Number(resolution) },
            relatedTaskId: Number(taskId),
          });
        }
      }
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

      queueUpsert('activity_feed', {
        id: `${txHash}-${logIndex}`,
        type: 'BidWithdrawn',
        task_id: taskId.toString(),
        actor: bidder.toLowerCase(),
        created_at: timestamp.toString(),
        block_number: blockNumber.toString(),
        tx_hash: txHash,
        log_index: Number(logIndex),
      }, 'id');

      // Notify poster about withdrawn bid
      const { poster: bwPoster } = await lookupTaskParties(taskId.toString());
      if (bwPoster) {
        await insertNotification({
          wallet: bwPoster,
          type: 'BidWithdrawn',
          title: `A bid was withdrawn on task #${taskId}`,
          relatedTaskId: Number(taskId),
        });
      }
      break;
    }
  }
}
