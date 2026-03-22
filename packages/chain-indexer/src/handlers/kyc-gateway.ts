import { type Log, type Hex } from 'viem';
import { getSupabase, queueUpsert } from '../supabase.js';

const EVENT_NAMES = ['HumanVerified'] as const;
type EventName = (typeof EVENT_NAMES)[number];

/**
 * Handle a decoded KYCGateway log.
 *
 * ABI event signature (from abis.ts):
 *   HumanVerified(address indexed account, uint256 selfAgentId)
 *
 * Updates the agents table to mark the account as self-verified.
 *
 * Uses direct .update() instead of queueUpsert because this is a conditional
 * update (must find the agent first). This matches the pattern used by
 * URIUpdated and MetadataSet in agent-registry.ts.
 */
export async function handleKYCGatewayLog(log: Log): Promise<void> {
  const decoded = log as Log & { eventName?: string; args?: Record<string, unknown> };
  const name = decoded.eventName as EventName | undefined;
  if (!name || !EVENT_NAMES.includes(name)) return;

  const sb = getSupabase();
  const txHash = log.transactionHash!;
  const logIndex = log.logIndex!;
  const blockNumber = log.blockNumber!;
  const timestamp = (log as any)._timestamp ?? 0n;

  switch (name) {
    case 'HumanVerified': {
      const args = decoded.args as { account: Hex; selfAgentId: bigint };
      const account = args.account.toLowerCase();

      // Match by owner first (msg.sender == owner at registration time).
      // Only fall back to wallet if no owner match, to avoid non-deterministic
      // results when multiple agents share an address.
      let { data: agent } = await sb
        .from('agents')
        .select('id')
        .eq('owner', account)
        .order('id', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (!agent) {
        ({ data: agent } = await sb
          .from('agents')
          .select('id')
          .eq('wallet', account)
          .order('id', { ascending: true })
          .limit(1)
          .maybeSingle());
      }

      if (agent) {
        const { error } = await sb
          .from('agents')
          .update({
            self_verified: true,
            self_agent_id: args.selfAgentId.toString(),
            self_verified_at: Number(timestamp),
          })
          .eq('id', agent.id);

        if (error) {
          console.error('[kyc-gateway] HumanVerified update error:', error.message);
        } else {
          console.log(`[kyc-gateway] Marked agent #${agent.id} as self-verified (selfAgentId=${args.selfAgentId})`);
        }

        // Activity feed entry (matches pattern in agent-registry.ts)
        queueUpsert('activity_feed', {
          id: `${txHash}-${logIndex}`,
          type: 'HumanVerified',
          actor: account,
          data: { agentId: agent.id.toString(), selfAgentId: args.selfAgentId.toString() },
          created_at: timestamp.toString(),
          block_number: blockNumber.toString(),
          tx_hash: txHash,
          log_index: Number(logIndex),
        }, 'id');
      } else {
        console.warn(`[kyc-gateway] HumanVerified for ${account} but no agent found in DB`);
      }
      break;
    }
  }
}
