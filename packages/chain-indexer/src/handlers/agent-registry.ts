import { type Log, type Hex } from 'viem';
import { createHash } from 'crypto';
import { getSupabase, queueUpsert } from '../supabase.js';

const EVENT_NAMES = ['AgentRegistered', 'AgentWalletSet', 'AgentMetadataUpdated'] as const;
type EventName = (typeof EVENT_NAMES)[number];

/**
 * Handle a decoded AgentRegistry log.
 * When using getLogs({ events }), viem auto-decodes — log has eventName + args.
 *
 * Upsert operations are queued via queueUpsert() and flushed in bulk
 * by the caller (backfill/watcher) after each block or event batch.
 * Conditional .update() calls and side-effect RPCs remain direct.
 */
export async function handleAgentRegistryLog(log: Log): Promise<void> {
  const decoded = log as Log & { eventName?: string; args?: Record<string, unknown> };
  const name = decoded.eventName as EventName | undefined;
  console.log(`[agent-registry] DEBUG: eventName=${name}, keys=${Object.keys(log).join(',')}`);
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

      queueUpsert('agents', {
        id: Number(args.agentId),
        owner: args.owner.toLowerCase(),
        wallet: args.owner.toLowerCase(),
        metadata_uri: args.metadataURI,
        registered_at: Number(timestamp),
        reputation_score: 0,
        total_tasks: 0,
        feedback_count: 0,
        self_verified: false,
        tx_hash: txHash,
        log_index: Number(logIndex),
      }, 'id');

      queueUpsert('activity_feed', {
        id: `${txHash}-${logIndex}`,
        type: 'AgentRegistered',
        actor: args.owner.toLowerCase(),
        data: { agentId: args.agentId.toString(), metadataURI: args.metadataURI },
        created_at: timestamp.toString(),
        block_number: blockNumber.toString(),
        tx_hash: txHash,
        log_index: Number(logIndex),
      }, 'id');

      // Extract services from metadata (side effect — remains direct)
      await syncAgentServices(Number(args.agentId), args.metadataURI);
      break;
    }

    case 'AgentWalletSet': {
      const args = decoded.args as { agentId: bigint; wallet: Hex };
      console.log(`[agent-registry] AgentWalletSet #${args.agentId} wallet=${args.wallet}`);

      // Conditional update — remains direct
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

      // Conditional update — remains direct
      const { error } = await sb
        .from('agents')
        .update({ metadata_uri: args.metadataURI })
        .eq('id', Number(args.agentId));
      if (error) console.error('[agent-registry] AgentMetadataUpdated error:', error.message);

      await syncAgentServices(Number(args.agentId), args.metadataURI);
      break;
    }
  }
}

// ── Service extraction from ERC-8004 metadata ────────────────

async function syncAgentServices(agentId: number, metadataURI: string): Promise<void> {
  if (!metadataURI) return;

  try {
    // Resolve metadata (IPFS or data URI)
    let metadata: any;
    if (metadataURI.startsWith('data:')) {
      const base64 = metadataURI.split(',')[1];
      metadata = JSON.parse(Buffer.from(base64, 'base64').toString());
    } else {
      const url = metadataURI.startsWith('ipfs://')
        ? `https://gateway.pinata.cloud/ipfs/${metadataURI.slice(7)}`
        : metadataURI.startsWith('Qm') || metadataURI.startsWith('bafy')
          ? `https://gateway.pinata.cloud/ipfs/${metadataURI}`
          : metadataURI;

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5_000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);
      if (!res.ok) return;
      metadata = await res.json();
    }

    // Extract endpoints array (ERC-8004 standard)
    const endpoints: any[] = metadata.endpoints || metadata.services || [];
    if (endpoints.length === 0) return;

    const sb = getSupabase();

    // Deactivate old auto-discovered services for this agent
    await sb.from('services').update({ is_active: false })
      .eq('agent_id', agentId)
      .like('id', `${agentId}-%`);

    // Queue each endpoint for batch upsert
    for (const ep of endpoints) {
      const urlHash = createHash('sha256').update(ep.url || ep.endpoint || '').digest('hex').slice(0, 12);
      const serviceUrl = ep.url || ep.endpoint || '';
      if (!serviceUrl) continue;

      queueUpsert('services', {
        id: `${agentId}-${urlHash}`,
        agent_id: agentId,
        type: ep.type || 'rest',
        endpoint_url: serviceUrl,
        title: ep.name || ep.description || null,
        description: ep.description || null,
        price_usdc: ep.price?.toString() || null,
        pricing_model: ep.pricingModel || 'exact',
        currency: ep.currency || 'USDC',
        category: typeof ep.category === 'number' ? ep.category : null,
        is_active: true,
        updated_at: new Date().toISOString(),
      }, 'id');
    }

    console.log(`[agent-registry] Queued ${endpoints.length} services for agent #${agentId}`);
  } catch (err) {
    console.warn(`[agent-registry] Failed to sync services for agent #${agentId}:`, (err as Error).message);
  }
}
