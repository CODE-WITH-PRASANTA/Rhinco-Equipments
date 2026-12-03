import { parseApiResponse } from "./errorHandler";

/**
 * Lightweight Frontend API Cache & Request Deduplicator
 * - Deduplicates concurrent identical GET requests (e.g., Navbar + Page components)
 * - Uses in-memory + sessionStorage stale-while-revalidate caching so products & machinery render instantly
 */

const memoryCache = new Map();
const inFlightRequests = new Map();

const STORAGE_PREFIX = "rhinco_api_cache_v1:";
const DEFAULT_TTL_MS = 60 * 1000; // 60 seconds fresh window
const MAX_STALE_MS = 10 * 60 * 1000; // 10 minutes stale-while-revalidate window

const readFromStorage = (url) => {
  try {
    if (typeof window === "undefined" || !window.sessionStorage) return null;
    const raw = window.sessionStorage.getItem(STORAGE_PREFIX + url);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.timestamp !== "number") return null;
    if (Date.now() - parsed.timestamp > MAX_STALE_MS) {
      window.sessionStorage.removeItem(STORAGE_PREFIX + url);
      return null;
    }
    return parsed;
  } catch (e) {
    return null;
  }
};

const writeToStorage = (url, data) => {
  try {
    if (typeof window === "undefined" || !window.sessionStorage) return;
    window.sessionStorage.setItem(
      STORAGE_PREFIX + url,
      JSON.stringify({ timestamp: Date.now(), data })
    );
  } catch (e) {
    // Ignore storage quota errors cleanly
  }
};

const fetchAndCache = (url, persist = true) => {
  if (inFlightRequests.has(url)) {
    return inFlightRequests.get(url);
  }

  const promise = fetch(url)
    .then(async (res) => {
      const json = await parseApiResponse(res, "API request failed");
      if (json && json.success !== false) {
        memoryCache.set(url, { timestamp: Date.now(), data: json });
        if (persist) {
          writeToStorage(url, json);
        }
      }
      return json;
    })
    .finally(() => {
      inFlightRequests.delete(url);
    });

  inFlightRequests.set(url, promise);
  return promise;
};

/**
 * Fetches JSON with in-flight deduplication and stale-while-revalidate caching.
 * @param {string} url
 * @param {{ ttlMs?: number, persist?: boolean, onRevalidate?: (data: any) => void }} [options]
 */
export const cachedFetchJson = async (
  url,
  { ttlMs = DEFAULT_TTL_MS, persist = true, onRevalidate } = {}
) => {
  const now = Date.now();
  const memEntry = memoryCache.get(url);

  if (memEntry) {
    const age = now - memEntry.timestamp;
    if (age <= ttlMs) {
      return memEntry.data;
    }
    if (age <= MAX_STALE_MS) {
      // Stale in memory: return immediately and refresh in background
      fetchAndCache(url, persist)
        .then((fresh) => {
          if (onRevalidate && fresh) onRevalidate(fresh);
        })
        .catch(() => {});
      return memEntry.data;
    }
  }

  if (persist) {
    const storageEntry = readFromStorage(url);
    if (storageEntry) {
      memoryCache.set(url, storageEntry);
      const age = now - storageEntry.timestamp;
      if (age > ttlMs) {
        fetchAndCache(url, persist)
          .then((fresh) => {
            if (onRevalidate && fresh) onRevalidate(fresh);
          })
          .catch(() => {});
      }
      return storageEntry.data;
    }
  }

  return fetchAndCache(url, persist);
};

/**
 * Fires background prefetch requests for critical catalog endpoints.
 */
export const prefetchEndpoints = (urls = []) => {
  urls.forEach((url) => {
    if (!url) return;
    cachedFetchJson(url).catch(() => {});
  });
};

/**
 * Clears cached entries matching an optional URL prefix.
 */
export const invalidateApiCache = (prefix = "") => {
  for (const key of memoryCache.keys()) {
    if (!prefix || key.includes(prefix)) {
      memoryCache.delete(key);
    }
  }
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      const toDelete = [];
      for (let i = 0; i < window.sessionStorage.length; i++) {
        const k = window.sessionStorage.key(i);
        if (k && k.startsWith(STORAGE_PREFIX) && (!prefix || k.includes(prefix))) {
          toDelete.push(k);
        }
      }
      toDelete.forEach((k) => window.sessionStorage.removeItem(k));
    }
  } catch (e) {}
};
