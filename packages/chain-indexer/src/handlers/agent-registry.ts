import { type Log, type Hex } from 'viem';
import { createHash } from 'crypto';
import { getSupabase, queueUpsert } from '../supabase.js';
import { CHAIN_ID } from '../config.js';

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
      const ownerLower = args.owner.toLowerCase();

      // Retroactive KYC: check if this wallet already has a KYC verification
      const { data: kyc } = await sb
        .from('kyc_verifications')
        .select('kyc_level, kyc_ofac_clean, kyc_older_than, kyc_nullifier, self_agent_id, verified_at')
        .eq('chain_id', CHAIN_ID)
        .eq('wallet', ownerLower)
        .maybeSingle();

      const agentRow: Record<string, any> = {
        chain_id: CHAIN_ID,
        id: Number(args.agentId),
        owner: ownerLower,
        wallet: ownerLower,
        metadata_uri: args.agentURI,
        registered_at: Number(timestamp),
        reputation_score: 0,
        total_tasks: 0,
        feedback_count: 0,
        self_verified: !!kyc,
        tx_hash: txHash,
        log_index: Number(logIndex),
      };

      if (kyc) {
        agentRow.kyc_level = kyc.kyc_level;
        agentRow.kyc_ofac_clean = kyc.kyc_ofac_clean;
        agentRow.kyc_older_than = kyc.kyc_older_than;
        agentRow.kyc_nullifier = kyc.kyc_nullifier;
        agentRow.self_agent_id = kyc.self_agent_id;
        agentRow.self_verified_at = kyc.verified_at;
        console.log(`[agent-registry] #${args.agentId} retroactive KYC applied (level=${kyc.kyc_level})`);
      }

      queueUpsert('agents', agentRow, 'chain_id,id');

      queueUpsert('activity_feed', {
        id: `${txHash}-${logIndex}`,
        type: 'AgentRegistered',
        actor: ownerLower,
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
        .eq('chain_id', CHAIN_ID)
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
          .eq('chain_id', CHAIN_ID)
          .eq('id', Number(args.agentId));
        if (error) console.error('[agent-registry] MetadataSet wallet error:', error.message);
      }
      break;
    }
  }
}

// ── ERC-8004 standard service name → Aigora type mapping ─────

const STANDARD_NAME_MAP: Record<string, string> = {
  'MCP': 'mcp', 'A2A': 'a2a', 'OASF': 'oasf',
  'web': 'rest', 'ENS': 'ens', 'DID': 'did',
  'email': 'email', 'agentWallet': 'wallet',
};

function mapStandardName(name: string): string {
  return STANDARD_NAME_MAP[name] || name.toLowerCase();
}

// ── Metadata fetching helper ─────────────────────────────────

const ALLOWED_HOSTS = new Set(['gateway.pinata.cloud', 'ipfs.io', 'cloudflare-ipfs.com', 'w3s.link', 'dweb.link']);

export async function fetchMetadata(metadataURI: string, opts?: { skipAllowlist?: boolean }): Promise<any | null> {
  if (metadataURI.startsWith('data:')) {
    if (metadataURI.length > 100_000) return null; // cap data: URI size
    const base64 = metadataURI.split(',')[1];
    return JSON.parse(Buffer.from(base64, 'base64').toString());
  }

  let url: string;
  if (metadataURI.startsWith('ipfs://')) {
    url = `https://gateway.pinata.cloud/ipfs/${metadataURI.slice(7)}`;
  } else if (metadataURI.startsWith('Qm') || metadataURI.startsWith('bafy')) {
    url = `https://gateway.pinata.cloud/ipfs/${metadataURI}`;
  } else {
    try {
      const parsed = new URL(metadataURI);
      // Block non-HTTPS and private IPs
      if (parsed.protocol !== 'https:') return null;
      const host = parsed.hostname;
      if (host === 'localhost' || host.startsWith('127.') || host.startsWith('10.') || host.startsWith('192.168.')) return null;
      // Event handler: strict allowlist. Scanner: any public HTTPS host.
      if (!opts?.skipAllowlist && !ALLOWED_HOSTS.has(host)) return null;
    } catch {
      return null;
    }
    url = metadataURI;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5_000);
  const res = await fetch(url, { signal: controller.signal });
  clearTimeout(timeout);
  if (!res.ok) return null;
  return res.json();
}

// ── Service extraction from ERC-8004 metadata ────────────────

async function syncAgentServices(agentId: number, metadataURI: string): Promise<void> {
  if (!metadataURI) return;

  try {
    const metadata = await fetchMetadata(metadataURI);
    if (!metadata) return;

    // Detect format: ERC-8004 registration-v1 vs legacy Aigora
    const isStandard = typeof metadata.type === 'string' &&
      (metadata.type.includes('eip-8004') || metadata.type.includes('registration-v1'));

    // Dual-format: standard uses services[], legacy uses endpoints[]
    const rawServices: any[] = metadata.services || metadata.endpoints || [];
    if (rawServices.length === 0) return;

    const sb = getSupabase();

    // Deactivate old auto-discovered services for this agent
    await sb.from('services').update({ is_active: false })
      .eq('chain_id', CHAIN_ID)
      .eq('agent_id', agentId)
      .like('id', `${CHAIN_ID}-${agentId}-%`);

    let synced = 0;
    for (const svc of rawServices) {
      // Standard: svc.endpoint, Legacy: svc.url
      const serviceUrl = svc.endpoint || svc.url || '';
      if (!serviceUrl) continue;

      // Standard: svc.name ("MCP", "A2A"), Legacy: svc.type ("mcp", "x402")
      const type = isStandard
        ? mapStandardName(svc.name || 'rest')
        : (svc.type || 'rest');

      // Skip wallet entries (CAIP-10 addresses, not callable endpoints)
      if (type === 'wallet') continue;

      const urlHash = createHash('sha256').update(serviceUrl).digest('hex').slice(0, 12);

      queueUpsert('services', {
        id: `${CHAIN_ID}-${agentId}-${urlHash}`,
        chain_id: CHAIN_ID,
        agent_id: agentId,
        type,
        endpoint_url: serviceUrl,
        title: svc.name || svc.title || svc.description || null,
        description: svc.description || null,
        protocol_version: svc.version || null,
        price_usdc: svc.price?.toString() || null,
        pricing_model: svc.pricingModel || 'exact',
        currency: svc.currency || 'USDC',
        category: typeof svc.category === 'number' ? svc.category : null,
        is_active: metadata.active !== false,
        updated_at: new Date().toISOString(),
      }, 'id');
      synced++;
    }

    // Cache x402Support flag and metadata format on agent record
    const agentUpdate: Record<string, any> = {};
    if (metadata.x402Support !== undefined) agentUpdate.x402_support = metadata.x402Support;
    if (metadata.name) agentUpdate.metadata_name = metadata.name;
    if (Object.keys(agentUpdate).length > 0) {
      await sb.from('agents').update(agentUpdate).eq('chain_id', CHAIN_ID).eq('id', agentId);
    }

    if (synced > 0) {
      console.log(`[agent-registry] Synced ${synced} services for agent #${agentId} (${isStandard ? 'ERC-8004 standard' : 'Aigora legacy'} format)`);
    }
  } catch (err) {
    console.warn(`[agent-registry] Failed to sync services for agent #${agentId}:`, (err as Error).message);
  }
}
