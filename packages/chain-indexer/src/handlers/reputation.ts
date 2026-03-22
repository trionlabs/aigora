import { type Log, type Hex, decodeEventLog } from 'viem';
import { getSupabase } from '../supabase.js';
import { reputationManagerAbi } from '../abis.js';

export async function handleReputationLog(log: Log): Promise<void> {
  let decoded: { eventName: string; args: Record<string, unknown> };
  try {
    decoded = decodeEventLog({
      abi: reputationManagerAbi,
      data: log.data,
      topics: log.topics,
    }) as { eventName: string; args: Record<string, unknown> };
  } catch {
    return;
  }

  if (decoded.eventName !== 'NewFeedback') return;

  const sb = getSupabase();
  const txHash = log.transactionHash!;
  const logIndex = log.logIndex!;
  const blockNumber = log.blockNumber!;
  const timestamp = (log as any)._timestamp ?? 0n;

  const { agentId, clientAddress, feedbackIndex, value, tag1 } = decoded.args as {
    agentId: bigint;
    clientAddress: Hex;
    feedbackIndex: bigint;
    value: bigint;
    valueDecimals: number;
    indexedTag1: string;
    tag1: string;
    tag2: string;
    endpoint: string;
    feedbackURI: string;
    feedbackHash: Hex;
  };

  // Map the ERC-8004 feedback value to quality/timeliness/accuracy
  // The tag1 field indicates the dimension (e.g., "quality", "timeliness", "accuracy")
  const score = Number(value);

  const { error: fbErr } = await sb.from('feedbacks').upsert(
    {
      id: `${agentId}-${clientAddress.toLowerCase()}-${feedbackIndex}`,
      agent: agentId.toString(),
      from_address: clientAddress.toLowerCase(),
      quality: tag1 === 'quality' ? score : 0,
      timeliness: tag1 === 'timeliness' ? score : 0,
      accuracy: tag1 === 'accuracy' ? score : 0,
      created_at: timestamp.toString(),
      tx_hash: txHash,
      log_index: Number(logIndex),
    },
    { onConflict: 'id' },
  );
  if (fbErr) console.error('[reputation] NewFeedback feedbacks error:', fbErr.message);

  // Increment feedback count on agent
  const { data: agent, error: selErr } = await sb
    .from('agents')
    .select('id, feedback_count')
    .eq('id', Number(agentId))
    .maybeSingle();
  if (selErr) console.error('[reputation] agent select error:', selErr.message);

  if (agent) {
    await sb.from('agents')
      .update({ feedback_count: (agent.feedback_count ?? 0) + 1 })
      .eq('id', agent.id);
  }

  // Activity feed
  const { error: actErr } = await sb.from('activity_feed').upsert(
    {
      id: `${txHash}-${logIndex}`,
      type: 'NewFeedback',
      actor: clientAddress.toLowerCase(),
      data: { agentId: agentId.toString(), value: score, tag: tag1 },
      created_at: timestamp.toString(),
      block_number: Number(blockNumber),
      tx_hash: txHash,
      log_index: Number(logIndex),
    },
    { onConflict: 'id' },
  );
  if (actErr) console.error('[reputation] activity_feed error:', actErr.message);
}
