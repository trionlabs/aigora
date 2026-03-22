import { type Log, type Hex } from 'viem';
import { getSupabase } from '../supabase.js';

// Must match actual contract event names from AgentRegistry.sol
const EVENT_NAMES = ['AgentRegistered', 'AgentWalletSet', 'AgentMetadataUpdated'] as const;
type EventName = (typeof EVENT_NAMES)[number];

/**
 * Handle a decoded AgentRegistry log.
 * When using getLogs({ events }), viem auto-decodes — log has eventName + args.
 */
export async function handleAgentRegistryLog(log: Log): Promise<void> {
  const decoded = log as Log & { eventName?: string; args?: Record<string, unknown> };
  const name = decoded.eventName as EventName | undefined;
  if (!name || !EVENT_NAMES.includes(name)) return;

  const sb = getSupabase();
  const txHash = log.transactionHash!;
  const logIndex = log.logIndex!;
  const blockNumber = log.blockNumber!;
  const timestamp = (log as any)._timestamp ?? 0n;

  switch (name) {
    case 'AgentRegistered': {
      const args = decoded.args as { agentId: bigint; owner: Hex; metadataURI: string };
      console.log(`[agent-registry] AgentRegistered #${args.agentId} owner=${args.owner}`);

      const { error } = await sb.from('agents').upsert(
        {
          id: Number(args.agentId),
          owner: args.owner.toLowerCase(),
          wallet: args.owner.toLowerCase(),
          metadata_uri: args.metadataURI,
          registered_at: Number(timestamp),
          reputation_score: 0,
          total_tasks: 0,
          feedback_count: 0,
          tx_hash: txHash,
          log_index: Number(logIndex),
        },
        { onConflict: 'id' },
      );
      if (error) console.error('[agent-registry] agents upsert error:', error.message);

      const { error: actErr } = await sb.from('activity_feed').upsert(
        {
          id: `${txHash}-${logIndex}`,
          type: 'AgentRegistered',
          actor: args.owner.toLowerCase(),
          data: { agentId: args.agentId.toString(), metadataURI: args.metadataURI },
          timestamp: Number(timestamp),
          block_number: Number(blockNumber),
          tx_hash: txHash,
          log_index: Number(logIndex),
        },
        { onConflict: 'id' },
      );
      if (actErr) console.error('[agent-registry] activity_feed error:', actErr.message);
      break;
    }

    case 'AgentWalletSet': {
      const args = decoded.args as { agentId: bigint; wallet: Hex };
      console.log(`[agent-registry] AgentWalletSet #${args.agentId} wallet=${args.wallet}`);

      const { error } = await sb
        .from('agents')
        .update({ wallet: args.wallet.toLowerCase() })
        .eq('id', Number(args.agentId));
      if (error) console.error('[agent-registry] AgentWalletSet error:', error.message);
      break;
    }

    case 'AgentMetadataUpdated': {
      const args = decoded.args as { agentId: bigint; metadataURI: string };
      console.log(`[agent-registry] AgentMetadataUpdated #${args.agentId}`);

      const { error } = await sb
        .from('agents')
        .update({ metadata_uri: args.metadataURI })
        .eq('id', Number(args.agentId));
      if (error) console.error('[agent-registry] AgentMetadataUpdated error:', error.message);
      break;
    }
  }
}
