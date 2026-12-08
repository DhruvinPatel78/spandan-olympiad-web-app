/**
 * Data access for exports. Lists are server-paginated (max 100 per request), so
 * these helpers walk every page / chunk the selected ids so an export always
 * contains ALL matching records, never just the page that is on screen.
 */

const PAGE_LIMIT = 100;
const IDS_PER_REQUEST = 50;
const REQUEST_CONCURRENCY = 5;

export const createAbortError = () => {
  const error = new Error("Export cancelled.");
  error.name = "AbortError";
  return error;
};

export const throwIfAborted = (signal) => {
  if (signal?.aborted) throw createAbortError();
};

const idOf = (row) => String(row?.id ?? row?._id ?? "");

const dedupeById = (rows) => {
  const seen = new Set();
  return rows.filter((row) => {
    const id = idOf(row);
    if (!id) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
};

/**
 * Fetches every page of a list endpoint for the given (already applied) filters.
 * `maxRecords` aborts early with a friendly message instead of freezing the browser.
 */
export const fetchAllPages = async (
  listFn,
  baseParams = {},
  { maxRecords, onProgress, signal } = {},
) => {
  throwIfAborted(signal);
  const first = await listFn({
    ...baseParams,
    page: 1,
    limit: PAGE_LIMIT,
    signal,
  });
  const firstRows = Array.isArray(first?.data) ? first.data : [];
  const total = Number(first?.total) || firstRows.length;

  if (maxRecords && total > maxRecords) {
    throw new Error(
      `${total} records match. Narrow the search or filters to ${maxRecords} or fewer, or select specific rows.`,
    );
  }

  const rows = [...firstRows];
  if (typeof onProgress === "function") onProgress(rows.length, total);
  const totalPages = Math.max(1, Number(first?.totalPages) || 1);

  for (let page = 2; page <= totalPages; page += REQUEST_CONCURRENCY) {
    throwIfAborted(signal);
    const requests = [];
    for (
      let current = page;
      current < page + REQUEST_CONCURRENCY && current <= totalPages;
      current += 1
    ) {
      requests.push(
        listFn({
          ...baseParams,
          page: current,
          limit: PAGE_LIMIT,
          signal,
        }),
      );
    }
    const results = await Promise.all(requests);
    results.forEach((res) => {
      if (Array.isArray(res?.data)) rows.push(...res.data);
    });
    if (typeof onProgress === "function") onProgress(rows.length, total);
  }

  return dedupeById(rows);
};

/**
 * Fetches the given records by id (selected export), keeping the order of `ids`.
 * The list endpoint may ignore `ids` and return the whole collection, so only
 * requested ids are kept. Missing ids are found by walking later pages.
 */
export const fetchByIds = async (listFn, ids = [], { onProgress, signal } = {}) => {
  const uniqueIds = [...new Set(ids.map(String).filter(Boolean))];
  if (!uniqueIds.length) return [];

  const wanted = new Set(uniqueIds);
  const collected = new Map();
  const absorb = (list) => {
    if (!Array.isArray(list)) return;
    list.forEach((row) => {
      const id = idOf(row);
      if (wanted.has(id)) collected.set(id, row);
    });
  };
  const report = () => {
    if (typeof onProgress === "function") onProgress(collected.size, uniqueIds.length);
  };

  const chunks = [];
  for (let i = 0; i < uniqueIds.length; i += IDS_PER_REQUEST) {
    chunks.push(uniqueIds.slice(i, i + IDS_PER_REQUEST));
  }

  for (let i = 0; i < chunks.length; i += REQUEST_CONCURRENCY) {
    throwIfAborted(signal);
    const results = await Promise.all(
      chunks.slice(i, i + REQUEST_CONCURRENCY).map((chunk) =>
        listFn({
          ids: chunk.join(","),
          page: 1,
          limit: PAGE_LIMIT,
          signal,
        }),
      ),
    );
    results.forEach((res) => absorb(res?.data));
    report();
  }

  if (collected.size < uniqueIds.length) {
    const first = await listFn({ page: 1, limit: PAGE_LIMIT, signal });
    absorb(first?.data);
    report();
    const totalPages = Math.max(1, Number(first?.totalPages) || 1);
    for (
      let page = 2;
      page <= totalPages && collected.size < uniqueIds.length;
      page += REQUEST_CONCURRENCY
    ) {
      throwIfAborted(signal);
      const requests = [];
      for (
        let current = page;
        current < page + REQUEST_CONCURRENCY && current <= totalPages;
        current += 1
      ) {
        requests.push(listFn({ page: current, limit: PAGE_LIMIT, signal }));
      }
      const results = await Promise.all(requests);
      results.forEach((res) => absorb(res?.data));
      report();
    }
  }

  const order = new Map(uniqueIds.map((id, index) => [id, index]));
  return [...collected.values()].sort(
    (a, b) => (order.get(idOf(a)) ?? 0) - (order.get(idOf(b)) ?? 0),
  );
};
