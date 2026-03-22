const metadataCache = new Map<string, { data: any; expires: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

export interface AgentMetadata {
  name?: string;
  description?: string;
  skills?: string[];
  supportedCategories?: number[];
}

export async function resolveMetadata(uri: string): Promise<AgentMetadata | null> {
  if (!uri) return null;

  const cached = metadataCache.get(uri);
  if (cached && cached.expires > Date.now()) return cached.data;

  try {
    const url = uri.startsWith('ipfs://')
      ? `https://gateway.pinata.cloud/ipfs/${uri.slice(7)}`
      : uri;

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
