const TTL_MS = 5 * 60 * 1000; // 5 minutes
const store  = new Map();

export function get(key) {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return null;
  }
  return entry.data;
}

export function set(key, data) {
  store.set(key, { data, expiresAt: Date.now() + TTL_MS });
}

export function stats() {
  const now = Date.now();
  let alive = 0;
  for (const entry of store.values()) {
    if (now <= entry.expiresAt) alive++;
  }
  return { total_entries: store.size, alive_entries: alive, ttl_seconds: TTL_MS / 1000 };
}
