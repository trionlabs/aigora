import { type Log, type Hex } from 'viem';
import { getSupabase, queueUpsert } from '../supabase.js';
import { CHAIN_ID } from '../config.js';

const EVENT_NAMES = ['HumanVerified', 'HumanVerifiedV2'] as const;
type EventName = (typeof EVENT_NAMES)[number];

/**
 * HumanVerified(address indexed account, uint256 selfAgentId)          — V1 (KYCGateway)
 * HumanVerifiedV2(address indexed account, uint8 kycLevel,
 *                 uint256 nullifier, uint256 olderThan, bool ofacClean) — V2 (KYCGatewayV2)
 *
 * Uses direct .update() instead of queueUpsert because this is a conditional
 * update (must find the agent first). Matches URIUpdated/MetadataSet in agent-registry.ts.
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

      // Always persist KYC (order-independent — no agent required)
      queueUpsert('kyc_verifications', {
        chain_id: CHAIN_ID,
        wallet: account,
        kyc_level: 1,
        kyc_ofac_clean: false,
        self_agent_id: args.selfAgentId.toString(),
        verified_at: Number(timestamp),
        tx_hash: txHash,
        log_index: Number(logIndex),
        block_number: Number(blockNumber),
      }, 'chain_id,wallet');

      // Also try to update agent directly (fast-path if already registered).
      // Match by owner first (msg.sender == owner at registration time).
      // Only fall back to wallet if no owner match, to avoid non-deterministic
      // results when multiple agents share an address.
      let { data: agent } = await sb
        .from('agents')
        .select('id')
        .eq('chain_id', CHAIN_ID)
        .eq('owner', account)
        .order('id', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (!agent) {
        ({ data: agent } = await sb
          .from('agents')
          .select('id')
          .eq('chain_id', CHAIN_ID)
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
          .eq('chain_id', CHAIN_ID)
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
        console.log(`[kyc-gateway] HumanVerified for ${account} saved to kyc_verifications (no agent yet)`);
      }
      break;
    }

    // ── HumanVerifiedV2 (KYCGatewayV2 — granular attributes) ───
    case 'HumanVerifiedV2': {
      const args = decoded.args as {
        account: Hex;
        kycLevel: number;
        nullifier: bigint;
        olderThan: bigint;
        ofacClean: boolean;
      };
      const account = args.account.toLowerCase();

      // Always persist KYC (order-independent — no agent required)
      queueUpsert('kyc_verifications', {
        chain_id: CHAIN_ID,
        wallet: account,
        kyc_level: args.kycLevel,
        kyc_ofac_clean: args.ofacClean,
        kyc_older_than: Number(args.olderThan),
        kyc_nullifier: args.nullifier.toString(),
        verified_at: Number(timestamp),
        tx_hash: txHash,
        log_index: Number(logIndex),
        block_number: Number(blockNumber),
      }, 'chain_id,wallet');

      // Also try to update agent directly (fast-path if already registered)
      let { data: agent } = await sb
        .from('agents')
        .select('id')
        .eq('chain_id', CHAIN_ID)
        .eq('owner', account)
        .order('id', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (!agent) {
        ({ data: agent } = await sb
          .from('agents')
          .select('id')
          .eq('chain_id', CHAIN_ID)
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
            self_verified_at: Number(timestamp),
            kyc_level: args.kycLevel,
            kyc_older_than: Number(args.olderThan),
            kyc_ofac_clean: args.ofacClean,
            kyc_nullifier: args.nullifier.toString(),
          })
          .eq('chain_id', CHAIN_ID)
          .eq('id', agent.id);

        if (error) {
          console.error('[kyc-gateway] HumanVerifiedV2 update error:', error.message);
        } else {
          console.log(`[kyc-gateway] Agent #${agent.id} verified V2 (level=${args.kycLevel}, age>=${args.olderThan}, ofac=${args.ofacClean})`);
        }

        queueUpsert('activity_feed', {
          id: `${txHash}-${logIndex}`,
          type: 'HumanVerifiedV2',
          actor: account,
          data: {
            agentId: agent.id.toString(),
            kycLevel: args.kycLevel.toString(),
            olderThan: args.olderThan.toString(),
            ofacClean: String(args.ofacClean),
          },
          created_at: timestamp.toString(),
          block_number: blockNumber.toString(),
          tx_hash: txHash,
          log_index: Number(logIndex),
        }, 'id');
      } else {
        console.log(`[kyc-gateway] HumanVerifiedV2 for ${account} saved to kyc_verifications (no agent yet)`);
      }
      break;
    }
  }
}
