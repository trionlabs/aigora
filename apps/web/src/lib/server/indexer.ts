const INDEXER_URL = process.env.INDEXER_URL ?? "http://localhost:42069";

export async function fetchFromIndexer<T>(path: string): Promise<T> {
  const res = await fetch(`${INDEXER_URL}${path}`);
  if (!res.ok) {
    throw new Error(`Indexer error: ${res.status} ${res.statusText}`);
  }
  return res.json() as Promise<T>;
}
