import { supabaseAdmin } from "./supabase.server";

// In-memory L1 cache (fast, per-process, short-lived)
const memCache = new Map<string, { data: any; expires: number }>();
const MEM_TTL = 5 * 60 * 1000; // 5 minutes
const DB_TTL_MINUTES = 60; // 1 hour in DB

export interface AgentMetadata {
  name?: string;
  description?: string;
  skills?: string[];
  supportedCategories?: number[];
}

export interface TaskSpec {
  title: string;
  description: string;
  category: string;
  checklist?: Array<{
    item: string;
    type: "deterministic" | "ai_review";
    layer: "L1" | "L2";
    weight: number;
  }>;
  rules?: Array<{
    metric: string;
    operator: string;
    threshold: number;
    weight: number;
  }>;
  deliverableFormat?: string;
  categoryFields?: Record<string, any>;
}

function ipfsToUrl(uri: string): string {
  if (uri.startsWith('ipfs://')) return `https://gateway.pinata.cloud/ipfs/${uri.slice(7)}`;
  if (uri.startsWith('Qm') || uri.startsWith('bafy')) return `https://gateway.pinata.cloud/ipfs/${uri}`;
  return uri;
}

// ── Two-tier cache: in-memory → DB → IPFS fetch ──

async function getCached(uri: string): Promise<any | null> {
  // L1: in-memory
  const mem = memCache.get(uri);
  if (mem && mem.expires > Date.now()) return mem.data;

  // L2: DB metadata_cache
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
  // L1: in-memory
  memCache.set(uri, { data: value, expires: Date.now() + MEM_TTL });

  // L2: DB — upsert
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

// ── Public API ──

export async function resolveMetadata(uri: string): Promise<AgentMetadata | null> {
  if (!uri) return null;

  const cached = await getCached(uri);
  if (cached) return cached;

  const data = await fetchFromIPFS(uri);
  if (data) await setCache(uri, data);
  return data;
}

export async function resolveTaskSpec(specIPFS: string): Promise<TaskSpec | null> {
  if (!specIPFS) return null;

  const cacheKey = `spec:${specIPFS}`;
  const cached = await getCached(cacheKey);
  if (cached) return cached;

  const data = await fetchFromIPFS(specIPFS);
  if (data) await setCache(cacheKey, data);
  return data;
}

/** Batch-resolve metadata for multiple URIs — uses cache for hits, fetches only misses */
export async function resolveMetadataBatch(uris: string[]): Promise<Map<string, AgentMetadata | null>> {
  const result = new Map<string, AgentMetadata | null>();
  const misses: string[] = [];

  // Check in-memory first
  for (const uri of uris) {
    if (!uri) { result.set(uri, null); continue; }
    const mem = memCache.get(uri);
    if (mem && mem.expires > Date.now()) {
      result.set(uri, mem.data);
    } else {
      misses.push(uri);
    }
  }

  // Batch DB lookup for remaining
  if (misses.length > 0 && supabaseAdmin) {
    const { data: rows } = await supabaseAdmin
      .from("metadata_cache")
      .select("uri, data, expires_at")
      .in("uri", misses);

    const now = new Date();
    const dbHits = new Set<string>();
    for (const row of rows || []) {
      if (new Date(row.expires_at) > now) {
        result.set(row.uri, row.data as AgentMetadata);
        memCache.set(row.uri, { data: row.data, expires: Date.now() + MEM_TTL });
        dbHits.add(row.uri);
      }
    }

    // IPFS fetch only for true misses
    const ipfsMisses = misses.filter(u => !dbHits.has(u));
    if (ipfsMisses.length > 0) {
      const fetches = await Promise.allSettled(
        ipfsMisses.map(async (uri) => {
          const data = await fetchFromIPFS(uri);
          if (data) await setCache(uri, data);
          return { uri, data };
        })
      );
      for (const f of fetches) {
        if (f.status === 'fulfilled') {
          result.set(f.value.uri, f.value.data);
        }
      }
    }
  } else if (misses.length > 0) {
    // No Supabase — direct IPFS
    const fetches = await Promise.allSettled(
      misses.map(async (uri) => {
        const data = await fetchFromIPFS(uri);
        if (data) memCache.set(uri, { data, expires: Date.now() + MEM_TTL });
        return { uri, data };
      })
    );
    for (const f of fetches) {
      if (f.status === 'fulfilled') {
        result.set(f.value.uri, f.value.data);
      }
    }
  }

  return result;
}
