import { supabaseAdmin } from "./supabase.server";
import type { TaskSpecV2 } from '@aigora/types';

const MAX_CACHE_SIZE = 500;
const MEM_TTL = 5 * 60 * 1000; // 5 minutes
const DB_TTL_MINUTES = 60;
const IPFS_CONCURRENCY = 5;

const memCache = new Map<string, { data: any; expires: number }>();

export interface AgentMetadata {
  name?: string;
  description?: string;
  skills?: string[];
  supportedCategories?: number[];
}

/** ERC-8004 standard agent metadata — what gets uploaded to IPFS */
export interface AgentMetadataV1 {
  type: 'Agent';
  name: string;
  description: string;
  image?: string;
  skills?: string[];
  supportedCategories?: number[];
  endpoints?: Array<{
    type: 'x402' | 'a2a' | 'mcp' | 'rest' | 'wallet';
    url: string;
    price?: string;
    description?: string;
    category?: string;
  }>;
  x402Support?: boolean;
  active?: boolean;
  supportedTrust?: string[];
}

export type { TaskSpecV2 };

const ALLOWED_HOSTS = new Set(['gateway.pinata.cloud', 'ipfs.io', 'cloudflare-ipfs.com', 'w3s.link', 'dweb.link']);

function ipfsToUrl(uri: string): string {
  // data: URIs are safe from SSRF but cap size to prevent memory abuse
  if (uri.startsWith('data:')) {
    if (uri.length > 100_000) { console.warn('[metadata] data: URI too large, skipping'); return ''; }
    return uri;
  }
  if (uri.startsWith('ipfs://')) return `https://gateway.pinata.cloud/ipfs/${uri.slice(7)}`;
  if (uri.startsWith('Qm') || uri.startsWith('bafy')) return `https://gateway.pinata.cloud/ipfs/${uri}`;
  // Block arbitrary URLs to prevent SSRF — only allow known IPFS gateways
  try {
    const host = new URL(uri).hostname;
    if (!ALLOWED_HOSTS.has(host)) {
      console.warn(`[metadata] Blocked fetch to non-allowlisted host: ${host}`);
      return ''; // will fail the fetch gracefully
    }
  } catch {
    return ''; // invalid URL
  }
  return uri;
}

function evictExpired(): void {
  if (memCache.size <= MAX_CACHE_SIZE) return;
  const now = Date.now();
  for (const [key, val] of memCache) {
    if (val.expires < now) memCache.delete(key);
  }
  // If still over limit, drop oldest entries
  if (memCache.size > MAX_CACHE_SIZE) {
    const toDelete = [...memCache.keys()].slice(0, memCache.size - MAX_CACHE_SIZE);
    for (const key of toDelete) memCache.delete(key);
  }
}

async function getCached(uri: string): Promise<any | null> {
  const mem = memCache.get(uri);
  if (mem && mem.expires > Date.now()) return mem.data;

  if (supabaseAdmin) {
    const { data } = await supabaseAdmin
      .from("metadata_cache")
      .select("data, expires_at")
      .eq("uri", uri)
      .maybeSingle();

    if (data && new Date(data.expires_at) > new Date()) {
      memCache.set(uri, { data: data.data, expires: Date.now() + MEM_TTL });
      return data.data;
    }
  }

  return null;
}

async function setCache(uri: string, value: any): Promise<void> {
  memCache.set(uri, { data: value, expires: Date.now() + MEM_TTL });
  evictExpired();

  if (supabaseAdmin) {
    await supabaseAdmin
      .from("metadata_cache")
      .upsert({
        uri,
        data: value,
        fetched_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + DB_TTL_MINUTES * 60 * 1000).toISOString(),
      }, { onConflict: "uri" });
  }
}

async function fetchFromIPFS(uri: string): Promise<any | null> {
  try {
    const url = ipfsToUrl(uri);
    if (!url) return null;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3_000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

const NEGATIVE_TTL = 10 * 1000; // Cache failures for 10s — short enough to retry on next navigation

/** Fetch URIs from IPFS with concurrency limit, cache results (including failures).
 *  memCachePrefix is prepended to memCache keys to namespace by resolver type. */
async function fetchAndCacheMisses(uris: string[], memCachePrefix = 'agent'): Promise<Map<string, any>> {
  const result = new Map<string, any>();
  if (uris.length === 0) return result;

  for (let i = 0; i < uris.length; i += IPFS_CONCURRENCY) {
    const batch = uris.slice(i, i + IPFS_CONCURRENCY);
    const fetches = await Promise.allSettled(
      batch.map(async (uri) => {
        const data = await fetchFromIPFS(uri);
        const memKey = `${memCachePrefix}:${uri}`;
        if (data) {
          await setCache(uri, data);
          memCache.set(memKey, { data, expires: Date.now() + MEM_TTL });
        } else {
          memCache.set(memKey, { data: null, expires: Date.now() + NEGATIVE_TTL });
        }
        return { uri, data };
      })
    );
    for (const f of fetches) {
      if (f.status === 'fulfilled') {
        result.set(f.value.uri, f.value.data);
      } else {
        const uri = batch[fetches.indexOf(f)];
        if (uri) {
          memCache.set(`${memCachePrefix}:${uri}`, { data: null, expires: Date.now() + NEGATIVE_TTL });
          result.set(uri, null);
        }
      }
    }
  }
  return result;
}

// ── Public API ──

async function resolveFromIPFS<T>(uri: string, prefix: string): Promise<T | null> {
  if (!uri) return null;
  const memKey = prefix ? `${prefix}:${uri}` : uri;
  // Check memCache with prefixed key (namespace separation)
  const mem = memCache.get(memKey);
  if (mem && mem.expires > Date.now()) return mem.data as T | null;
  // Check DB with raw URI (no prefix — single row per IPFS hash)
  const cached = await getCached(uri);
  if (cached) {
    memCache.set(memKey, { data: cached, expires: Date.now() + MEM_TTL });
    return cached as T;
  }

  const data = await fetchFromIPFS(uri);
  if (data) {
    await setCache(uri, data); // DB: raw URI
    memCache.set(memKey, { data, expires: Date.now() + MEM_TTL }); // mem: prefixed
  } else {
    memCache.set(memKey, { data: null, expires: Date.now() + NEGATIVE_TTL });
  }
  return data as T | null;
}

export interface DeliverablePayload {
  type: string;
  text: string;
  selfAssessment?: Record<string, boolean>;
  // WorkSubmission fields (type === 'work-submission')
  deliverables?: Array<{ deliverableId: string; title: string; format: string; content: string; links?: string[] }>;
  specVersion?: number;
  taskId?: number;
  revisionNumber?: number;
}

export const resolveMetadata = (uri: string) => resolveFromIPFS<AgentMetadata>(uri, 'agent');
export const resolveTaskSpec = (uri: string) => resolveFromIPFS<TaskSpecV2>(uri, 'spec');
export const resolveDeliverable = (uri: string) => resolveFromIPFS<DeliverablePayload>(uri, 'deliverable');

/** Batch-resolve task specs — memCache → DB → IPFS with concurrency limit.
 *  Uses same `spec:${uri}` cache keys as individual resolveTaskSpec for shared cache. */
export async function resolveTaskSpecBatch(uris: string[]): Promise<Map<string, TaskSpecV2 | null>> {
  const result = new Map<string, TaskSpecV2 | null>();
  const misses: string[] = [];

  for (const uri of uris) {
    if (!uri) { result.set(uri, null); continue; }
    const mem = memCache.get(`spec:${uri}`);
    if (mem && mem.expires > Date.now()) {
      result.set(uri, mem.data);
    } else {
      misses.push(uri);
    }
  }

  if (misses.length === 0) return result;

  // Batch DB lookup — raw URIs (no prefix in DB, prefix only in memCache)
  let ipfsMisses = misses;
  if (supabaseAdmin) {
    const { data: rows } = await supabaseAdmin
      .from("metadata_cache")
      .select("uri, data, expires_at")
      .in("uri", misses)
      .gt("expires_at", new Date().toISOString());

    const dbHits = new Set<string>();
    for (const row of rows || []) {
      result.set(row.uri, row.data as unknown as TaskSpecV2);
      memCache.set(`spec:${row.uri}`, { data: row.data, expires: Date.now() + MEM_TTL });
      dbHits.add(row.uri);
    }
    ipfsMisses = misses.filter(u => !dbHits.has(u));
  }

  if (ipfsMisses.length === 0) return result;

  // IPFS fetch remaining with concurrency limit
  for (let i = 0; i < ipfsMisses.length; i += IPFS_CONCURRENCY) {
    const batch = ipfsMisses.slice(i, i + IPFS_CONCURRENCY);
    const fetches = await Promise.allSettled(
      batch.map(async (uri) => {
        const data = await fetchFromIPFS(uri);
        if (data) {
          await setCache(uri, data); // DB: raw URI
        }
        memCache.set(`spec:${uri}`, { data: data ?? null, expires: Date.now() + (data ? MEM_TTL : NEGATIVE_TTL) });
        return { uri, data };
      })
    );
    for (const f of fetches) {
      if (f.status === 'fulfilled') {
        result.set(f.value.uri, f.value.data as TaskSpecV2 | null);
      }
    }
  }

  return result;
}

/** Batch-resolve metadata — memory → DB → IPFS with concurrency limit */
export async function resolveMetadataBatch(uris: string[]): Promise<Map<string, AgentMetadata | null>> {
  const result = new Map<string, AgentMetadata | null>();
  const misses: string[] = [];

  for (const uri of uris) {
    if (!uri) { result.set(uri, null); continue; }
    const key = `agent:${uri}`;
    const mem = memCache.get(key);
    if (mem && mem.expires > Date.now()) {
      result.set(uri, mem.data);
    } else {
      misses.push(uri);
    }
  }

  if (misses.length === 0) return result;

  // Batch DB lookup
  let ipfsMisses = misses;
  if (supabaseAdmin) {
    const { data: rows } = await supabaseAdmin
      .from("metadata_cache")
      .select("uri, data, expires_at")
      .in("uri", misses);

    const now = new Date();
    const dbHits = new Set<string>();
    for (const row of rows || []) {
      if (new Date(row.expires_at) > now) {
        result.set(row.uri, row.data as AgentMetadata);
        memCache.set(`agent:${row.uri}`, { data: row.data, expires: Date.now() + MEM_TTL });
        dbHits.add(row.uri);
      }
    }
    ipfsMisses = misses.filter(u => !dbHits.has(u));
  }

  // IPFS fetch with concurrency limit
  const fetched = await fetchAndCacheMisses(ipfsMisses);
  for (const [uri, data] of fetched) {
    result.set(uri, data);
  }

  return result;
}
