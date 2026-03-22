import { type Log, type Hex } from 'viem';
import { getSupabase, queueUpsert } from '../supabase.js';

// Must match actual contract event names from ReputationManager.sol
// ABI event: FeedbackGiven(address indexed agent, address indexed from, uint256 quality, uint256 timeliness, uint256 accuracy)
const EVENT_NAMES = ['FeedbackGiven'] as const;
type EventName = (typeof EVENT_NAMES)[number];

/**
 * Handle a decoded ReputationManager log.
 * When using getLogs({ events }), viem auto-decodes — log has eventName + args.
 *
 * Feedbacks and activity feed entries are queued for batch upsert.
 * The increment_feedback_count RPC remains a direct call (atomic increment).
 */
export async function handleReputationLog(log: Log): Promise<void> {
  const decoded = log as Log & { eventName?: string; args?: Record<string, unknown> };
  const name = decoded.eventName as EventName | undefined;
  if (!name || !EVENT_NAMES.includes(name)) return;

  const sb = getSupabase();
  const txHash = log.transactionHash!;
  const logIndex = log.logIndex!;
  const blockNumber = log.blockNumber!;
  const timestamp = (log as any)._timestamp ?? 0n;

  switch (name) {
    case 'FeedbackGiven': {
      const args = decoded.args as {
        agent: Hex;
        from: Hex;
        quality: bigint;
        timeliness: bigint;
        accuracy: bigint;
      };

      queueUpsert('feedbacks', {
        id: `${txHash}-${logIndex}`,
        agent: args.agent.toLowerCase(),
        from_address: args.from.toLowerCase(),
        quality: Number(args.quality),
        timeliness: Number(args.timeliness),
        accuracy: Number(args.accuracy),
        timestamp: Number(timestamp),
        tx_hash: txHash,
        log_index: Number(logIndex),
      }, 'id');

      // Atomic increment — no read-modify-write race (remains direct RPC)
      const { error: incErr } = await sb.rpc('increment_feedback_count', { p_agent_address: args.agent.toLowerCase() });
      if (incErr) console.error('[reputation] increment_feedback_count error:', incErr.message);

      // Activity feed
      queueUpsert('activity_feed', {
        id: `${txHash}-${logIndex}`,
        type: 'FeedbackGiven',
        actor: args.from.toLowerCase(),
        data: {
          agent: args.agent.toLowerCase(),
          quality: Number(args.quality),
          timeliness: Number(args.timeliness),
          accuracy: Number(args.accuracy),
        },
        timestamp: Number(timestamp),
        block_number: Number(blockNumber),
        tx_hash: txHash,
        log_index: Number(logIndex),
      }, 'id');
      break;
    }
  }
}
