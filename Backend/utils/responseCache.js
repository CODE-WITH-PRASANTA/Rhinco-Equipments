/**
 * Lightweight in-memory TTL cache for read-heavy catalog endpoints.
 * Automatically invalidated on create / update / delete mutations.
 */
const stores = new Map();

const getStore = (namespace) => {
  if (!stores.has(namespace)) {
    stores.set(namespace, new Map());
  }
  return stores.get(namespace);
};

const getCached = (namespace, key) => {
  const store = getStore(namespace);
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return null;
  }
  return entry.value;
};

const setCached = (namespace, key, value, ttlMs = 60 * 1000) => {
  const store = getStore(namespace);
  // Prevent unbounded cache growth from arbitrary search queries
  if (store.size >= 100) {
    const oldestKey = store.keys().next().value;
    if (oldestKey !== undefined) store.delete(oldestKey);
  }
  store.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
};

const invalidateCache = (namespace) => {
  if (!namespace) {
    stores.clear();
    return;
  }
  const store = stores.get(namespace);
  if (store) store.clear();
};

module.exports = {
  getCached,
  setCached,
  invalidateCache,
};
