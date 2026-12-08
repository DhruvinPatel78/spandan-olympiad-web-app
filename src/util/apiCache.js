/**
 * In-memory GET cache for the SPA session (survives client-side route changes).
 * Reset on full page load / bfcache restore via clearApiCache() in main.jsx.
 * Call invalidate(prefix) after create/update/delete.
 *
 * AbortSignal is honored for the caller (stale results are discarded),
 * but the shared network request is not cancelled by any one caller —
 * otherwise a superseded request can abort the in-flight fetch that a
 * newer caller is waiting on, leaving UI loading stuck forever.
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

/** True when `scope`+params already has a stored response. */
export const hasCached = (scope, params = {}) =>
  store.has(cacheKey(scope, params));

/** Sync read of a cached response, or `undefined` on miss. */
export const getCached = (scope, params = {}) => {
  const key = cacheKey(scope, params);
  return store.has(key) ? store.get(key) : undefined;
};

export const createAbortError = () => {
  const err = new Error("Request aborted");
  err.name = "CanceledError";
  err.code = "ERR_CANCELED";
  return err;
};

const throwIfAborted = (signal) => {
  if (signal?.aborted) throw createAbortError();
};

/**
 * Return cached data for `scope`+params, or run `fetcher` and store the result.
 * Concurrent identical requests share one in-flight promise.
 * @param {AbortSignal} [signal] optional; checked before/after await only
 */
export const cachedGet = async (scope, params, fetcher, signal) => {
  const key = cacheKey(scope, params);
  throwIfAborted(signal);

  if (store.has(key)) {
    return store.get(key);
  }

  if (!inflight.has(key)) {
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
  }

  try {
    const data = await inflight.get(key);
    throwIfAborted(signal);
    return data;
  } catch (error) {
    throwIfAborted(signal);
    throw error;
  }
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
