import { type Log, type Hex, decodeEventLog } from 'viem';
import { getSupabase } from '../supabase.js';
import { agentRegistryAbi } from '../abis.js';

// Must match actual contract event names from AgentRegistry.sol
const EVENT_NAMES = ['AgentRegistered', 'AgentWalletSet', 'AgentMetadataUpdated'] as const;
type EventName = (typeof EVENT_NAMES)[number];

export async function handleAgentRegistryLog(log: Log): Promise<void> {
  let decoded: { eventName: string; args: Record<string, unknown> };
  try {
    decoded = decodeEventLog({
      abi: agentRegistryAbi,
      data: log.data,
      topics: log.topics,
    }) as { eventName: string; args: Record<string, unknown> };
  } catch {
    return; // Transfer, Approval, etc. — not our events
  }

  const name = decoded.eventName as EventName;
  if (!EVENT_NAMES.includes(name)) return;

  const sb = getSupabase();
  const txHash = log.transactionHash!;
  const logIndex = log.logIndex!;
  const blockNumber = log.blockNumber!;
  const timestamp = (log as any)._timestamp ?? 0n;

  switch (name) {
    case 'AgentRegistered': {
      // AgentRegistered(uint256 indexed agentId, address indexed owner, string metadataURI)
      const { agentId, owner, metadataURI } = decoded.args as {
        agentId: bigint;
        owner: Hex;
        metadataURI: string;
      };

      console.log(`[agent-registry] AgentRegistered #${agentId} owner=${owner}`);

      const { error } = await sb.from('agents').upsert(
        {
          id: Number(agentId),
          owner: owner.toLowerCase(),
          wallet: owner.toLowerCase(),
          metadata_uri: metadataURI,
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
          actor: owner.toLowerCase(),
          data: { agentId: agentId.toString(), metadataURI },
          created_at: Number(timestamp),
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
      // AgentWalletSet(uint256 indexed agentId, address wallet)
      const { agentId, wallet } = decoded.args as {
        agentId: bigint;
        wallet: Hex;
      };

      console.log(`[agent-registry] AgentWalletSet #${agentId} wallet=${wallet}`);

      const { error } = await sb
        .from('agents')
        .update({ wallet: wallet.toLowerCase() })
        .eq('id', Number(agentId));
      if (error) console.error('[agent-registry] AgentWalletSet error:', error.message);
      break;
    }

    case 'AgentMetadataUpdated': {
      // AgentMetadataUpdated(uint256 indexed agentId, string metadataURI)
      const { agentId, metadataURI } = decoded.args as {
        agentId: bigint;
        metadataURI: string;
      };

      console.log(`[agent-registry] AgentMetadataUpdated #${agentId}`);

      const { error } = await sb
        .from('agents')
        .update({ metadata_uri: metadataURI })
        .eq('id', Number(agentId));
      if (error) console.error('[agent-registry] AgentMetadataUpdated error:', error.message);
      break;
    }
  }
}
