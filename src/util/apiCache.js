/**
 * In-memory GET cache for the SPA session.
 * Cleared automatically on full page refresh (memory is gone).
 * Call invalidate(prefix) after create/update/delete.
 */

const store = new Map();
const inflight = new Map();

const stableParams = (params = {}) => {
  const keys = Object.keys(params)
    .filter((key) => {
      const value = params[key];
      return value !== undefined && value !== null && value !== "";
    })
    .sort();
  return keys.map((key) => `${key}=${String(params[key])}`).join("&");
};

export const cacheKey = (scope, params = {}) =>
  `${scope}?${stableParams(params)}`;

/**
 * Return cached data for `scope`+params, or run `fetcher` and store the result.
 * Concurrent identical requests share one in-flight promise.
 */
export const cachedGet = async (scope, params, fetcher) => {
  const key = cacheKey(scope, params);
  if (store.has(key)) {
    return store.get(key);
  }
  if (inflight.has(key)) {
    return inflight.get(key);
  }
  const pending = Promise.resolve()
    .then(fetcher)
    .then((data) => {
      store.set(key, data);
      inflight.delete(key);
      return data;
    })
    .catch((error) => {
      inflight.delete(key);
      throw error;
    });
  inflight.set(key, pending);
  return pending;
};

/** Drop every entry whose key starts with `prefix` (e.g. "player", "team"). */
export const invalidateCache = (...prefixes) => {
  const list = prefixes.filter(Boolean);
  if (!list.length) {
    store.clear();
    inflight.clear();
    return;
  }
  const matches = (key) =>
    list.some((prefix) => key === prefix || key.startsWith(`${prefix}?`));
  for (const key of [...store.keys()]) {
    if (matches(key)) store.delete(key);
  }
  for (const key of [...inflight.keys()]) {
    if (matches(key)) inflight.delete(key);
  }
};

export const clearApiCache = () => {
  store.clear();
  inflight.clear();
};
