const WINDOW_MS = 60_000;
const MAX_ENTRIES = 5_000;

const store = new Map<string, number[]>();

export function isRateLimited(ip: string, maxPerMinute: number): boolean {
  const now = Date.now();
  const timestamps = store.get(ip) ?? [];
  const recent = timestamps.filter((t) => now - t < WINDOW_MS);

  // Clean up stale entries
  if (recent.length === 0) {
    store.delete(ip);
  }

  // Enforce rate limit
  if (recent.length >= maxPerMinute) {
    store.set(ip, recent);
    return true;
  }

  recent.push(now);
  store.set(ip, recent);

  // Evict stale entries if map grows too large
  if (store.size > MAX_ENTRIES) {
    for (const [key, val] of store) {
      const live = val.filter((t) => now - t < WINDOW_MS);
      if (live.length === 0) store.delete(key);
      else store.set(key, live);
    }
  }

  return false;
}
