import { type Log, type Hex } from 'viem';
import { getSupabase, queueUpsert } from '../supabase.js';

// Must match actual contract event name from ReputationRegistryUpgradeable
// ABI event: NewFeedback(uint256 indexed agentId, address indexed clientAddress,
//   uint64 feedbackIndex, int128 value, uint8 valueDecimals,
//   string indexed indexedTag1, string tag1, string tag2,
//   string endpoint, string feedbackURI, bytes32 feedbackHash)
const EVENT_NAMES = ['NewFeedback'] as const;
type EventName = (typeof EVENT_NAMES)[number];

/**
 * Handle a decoded ReputationRegistryUpgradeable log (ERC-8004).
 *
 * Feedback rows are written directly (not queued) so recalc_reputation_score
 * sees the new row. Activity feed entries remain queued for batch upsert.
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
    case 'NewFeedback': {
      const args = decoded.args as {
        agentId: bigint;
        clientAddress: Hex;
        feedbackIndex: bigint;
        value: bigint;
        valueDecimals: number;
        tag1: string;
        tag2: string;
        endpoint: string;
        feedbackURI: string;
        feedbackHash: Hex;
      };

      // value is int128 — can represent quality score (0-100) or arbitrary rating
      const score = Number(args.value);

      // Map ERC-8004 tags to columns: "starred" → quality, "delivery" → timeliness
      const isStarred = !args.tag1 || args.tag1 === 'starred' || args.tag1 === 'task';
      const isDelivery = args.tag1 === 'delivery';

      // Direct upsert (not queued) so recalc_reputation_score sees the new row
      const { error: fbErr } = await sb.from('feedbacks').upsert({
        id: `${txHash}-${logIndex}`,
        agent: args.agentId.toString(),
        from_address: args.clientAddress.toLowerCase(),
        quality: isStarred ? score : 0,
        timeliness: isDelivery ? score : 0,
        accuracy: 0,
        value_decimals: Number(args.valueDecimals),
        tag1: args.tag1 || '',
        tag2: args.tag2 || '',
        endpoint: args.endpoint || '',
        feedback_uri: args.feedbackURI || '',
        feedback_hash: args.feedbackHash || '',
        created_at: timestamp.toString(),
        tx_hash: txHash,
        log_index: Number(logIndex),
      }, { onConflict: 'id' });
      if (fbErr) console.error('[reputation] feedback upsert error:', fbErr.message);

      // Increment count + recalc score in parallel (both are independent agent updates)
      const agentId = Number(args.agentId);
      const [incResult, repResult] = await Promise.all([
        sb.rpc('increment_feedback_count_by_id', { p_agent_id: agentId }),
        sb.rpc('recalc_reputation_score', { p_agent_id: agentId }),
      ]);
      if (incResult.error) console.error('[reputation] increment_feedback_count_by_id error:', incResult.error.message);
      if (repResult.error) console.error('[reputation] recalc_reputation_score error:', repResult.error.message);

      // Activity feed
      queueUpsert('activity_feed', {
        id: `${txHash}-${logIndex}`,
        type: 'FeedbackGiven',
        actor: args.clientAddress.toLowerCase(),
        recipient: args.agentId.toString(),
        data: {
          agentId: args.agentId.toString(),
          value: score,
          valueDecimals: Number(args.valueDecimals),
          tag1: args.tag1,
          tag2: args.tag2,
        },
        timestamp: timestamp.toString(),
        block_number: blockNumber.toString(),
        tx_hash: txHash,
        log_index: Number(logIndex),
      }, 'id');
      break;
    }
  }
}
