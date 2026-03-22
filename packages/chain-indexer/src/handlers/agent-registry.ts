import { type Log, type Hex } from 'viem';
import { createHash } from 'crypto';
import { getSupabase, queueUpsert } from '../supabase.js';

// Must match abis.ts — sourced from Blockscout verified IdentityRegistryUpgradeable
const EVENT_NAMES = ['Registered', 'URIUpdated', 'MetadataSet'] as const;
type EventName = (typeof EVENT_NAMES)[number];

/**
 * Handle a decoded AgentRegistry (IdentityRegistryUpgradeable / ERC-8004) log.
 *
 * ABI event signatures (from abis.ts):
 *   Registered(uint256 indexed agentId, string agentURI, address indexed owner)
 *   URIUpdated(uint256 indexed agentId, string newURI, address indexed updatedBy)
 *   MetadataSet(uint256 indexed agentId, string indexed indexedMetadataKey, string metadataKey, bytes metadataValue)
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
    // ── Registered ─────────────────────────────────────────────
    case 'Registered': {
      const args = decoded.args as { agentId: bigint; agentURI: string; owner: Hex };

      queueUpsert('agents', {
        id: Number(args.agentId),
        owner: args.owner.toLowerCase(),
        wallet: args.owner.toLowerCase(),
        metadata_uri: args.agentURI,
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
        data: { agentId: args.agentId.toString(), metadataURI: args.agentURI },
        created_at: timestamp.toString(),
        block_number: blockNumber.toString(),
        tx_hash: txHash,
        log_index: Number(logIndex),
      }, 'id');

      await syncAgentServices(Number(args.agentId), args.agentURI);
      break;
    }

    // ── URIUpdated ─────────────────────────────────────────────
    case 'URIUpdated': {
      const args = decoded.args as { agentId: bigint; newURI: string; updatedBy: Hex };

      const { error } = await sb
        .from('agents')
        .update({ metadata_uri: args.newURI })
        .eq('id', Number(args.agentId));
      if (error) console.error('[agent-registry] URIUpdated error:', error.message);

      await syncAgentServices(Number(args.agentId), args.newURI);
      break;
    }

    // ── MetadataSet ────────────────────────────────────────────
    // ERC-8004 stores arbitrary key-value metadata on-chain.
    // The "wallet" key stores an ABI-encoded address (last 20 bytes).
    case 'MetadataSet': {
      const args = decoded.args as {
        agentId: bigint;
        metadataKey: string;
        metadataValue: Hex;
      };

      if (args.metadataKey === 'wallet' && args.metadataValue.length >= 42) {
        // ABI-encoded address: last 20 bytes of the value
        const wallet = ('0x' + args.metadataValue.slice(-40)) as Hex;

        const { error } = await sb
          .from('agents')
          .update({ wallet: wallet.toLowerCase() })
          .eq('id', Number(args.agentId));
        if (error) console.error('[agent-registry] MetadataSet wallet error:', error.message);
      }
      break;
    }
  }
}

// ── Service extraction from ERC-8004 metadata ────────────────

async function syncAgentServices(agentId: number, metadataURI: string): Promise<void> {
  if (!metadataURI) return;

  try {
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

    const endpoints: any[] = metadata.endpoints || metadata.services || [];
    if (endpoints.length === 0) return;

    const sb = getSupabase();

    // Deactivate old auto-discovered services for this agent
    await sb.from('services').update({ is_active: false })
      .eq('agent_id', agentId)
      .like('id', `${agentId}-%`);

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

    console.log(`[agent-registry] Synced ${endpoints.length} services for agent #${agentId}`);
  } catch (err) {
    console.warn(`[agent-registry] Failed to sync services for agent #${agentId}:`, (err as Error).message);
  }
}
