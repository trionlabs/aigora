const metadataCache = new Map<string, { data: any; expires: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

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

export async function resolveMetadata(uri: string): Promise<AgentMetadata | null> {
  if (!uri) return null;

  const cached = metadataCache.get(uri);
  if (cached && cached.expires > Date.now()) return cached.data;

  try {
    const url = ipfsToUrl(uri);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3_000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!res.ok) return null;
    const data = await res.json();

    metadataCache.set(uri, { data, expires: Date.now() + CACHE_TTL });
    return data;
  } catch {
    return null;
  }
}

export async function resolveTaskSpec(specIPFS: string): Promise<TaskSpec | null> {
  if (!specIPFS) return null;

  const cacheKey = `spec:${specIPFS}`;
  const cached = metadataCache.get(cacheKey);
  if (cached && cached.expires > Date.now()) return cached.data;

  try {
    const url = ipfsToUrl(specIPFS);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3_000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!res.ok) return null;
    const data = await res.json();

    metadataCache.set(cacheKey, { data, expires: Date.now() + CACHE_TTL });
    return data;
  } catch {
    return null;
  }
}
