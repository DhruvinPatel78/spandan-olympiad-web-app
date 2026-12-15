import { useCallback, useRef, useState } from "react";
import { getCached, hasCached } from "./apiCache";

export const DEFAULT_PAGE_SIZE = 10;

export const isAbortError = (err) =>
  err?.code === "ERR_CANCELED" ||
  err?.name === "CanceledError" ||
  err?.name === "AbortError";

/**
 * Sync seed for list page state so remounts with a cache hit
 * don't flash the empty ("No … found") state for a frame.
 */
export const getListSeed = (
  listFn,
  params = {},
  page = 1,
  limit = DEFAULT_PAGE_SIZE,
) => {
  const query = {
    ...params,
    page: Math.max(1, Number(page) || 1),
    limit: Math.max(1, Number(limit) || DEFAULT_PAGE_SIZE),
  };
  if (!listFn?.cacheScope || !hasCached(listFn.cacheScope, query)) {
    return { rows: [], total: 0, hit: false };
  }
  const res = getCached(listFn.cacheScope, query);
  return {
    rows: res?.data || [],
    total: Number(res?.total) || 0,
    hit: true,
  };
};

/**
 * Shared pagination state and list-loader helper for server-paginated tables.
 * Automatically clamps the page if deletions leave the current page empty.
 * Cancels the previous in-flight list request when a newer one starts.
 * Skips the loading spinner when `listFn.cacheScope` already has a hit.
 */
export default function usePagination(initial = DEFAULT_PAGE_SIZE) {
  const isOptions = initial && typeof initial === "object";
  const initialPage = Math.max(
    1,
    Number(isOptions ? initial.initialPage : 1) || 1,
  );
  const resolvedInitialLimit = Math.max(
    1,
    Number(isOptions ? initial.initialLimit : initial) || DEFAULT_PAGE_SIZE,
  );
  const [page, setPageState] = useState(initialPage);
  const [limit, setLimitState] = useState(resolvedInitialLimit);
  const pageRef = useRef(initialPage);
  const limitRef = useRef(resolvedInitialLimit);
  const abortRef = useRef(null);
  const loadSeqRef = useRef(0);

  const loadPage = useCallback(
    async (
      listFn,
      params = {},
      nextPage = pageRef.current,
      nextLimit = limitRef.current,
      { setLoading } = {},
    ) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const seq = ++loadSeqRef.current;

      const targetPage = Math.max(1, Number(nextPage) || 1);
      const targetLimit = Math.max(1, Number(nextLimit) || resolvedInitialLimit);
      const cacheQuery = {
        ...params,
        page: targetPage,
        limit: targetLimit,
      };
      const fromCache = Boolean(
        listFn?.cacheScope && hasCached(listFn.cacheScope, cacheQuery),
      );

      if (setLoading && !fromCache) setLoading(true);

      try {
        let res = await listFn({
          ...params,
          page: targetPage,
          limit: targetLimit,
          signal: controller.signal,
        });
        const totalCount = Number(res?.total) || 0;
        const totalPages = Math.max(1, Math.ceil(totalCount / targetLimit));
        const clampedPage = Math.min(targetPage, totalPages);
        if (
          (res?.data || []).length === 0 &&
          totalCount > 0 &&
          targetPage > totalPages
        ) {
          res = await listFn({
            ...params,
            page: clampedPage,
            limit: targetLimit,
            signal: controller.signal,
          });
        }
        if (controller.signal.aborted) {
          return { aborted: true, fromCache };
        }
        pageRef.current = clampedPage;
        limitRef.current = targetLimit;
        setPageState(clampedPage);
        setLimitState(targetLimit);
        return {
          aborted: false,
          fromCache,
          res,
          rows: res?.data || [],
          total: totalCount,
          page: clampedPage,
          limit: targetLimit,
          totalPages,
        };
      } catch (err) {
        if (controller.signal.aborted || isAbortError(err)) {
          return { aborted: true, fromCache };
        }
        throw err;
      } finally {
        if (setLoading && seq === loadSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [resolvedInitialLimit],
  );

  return { page, limit, pageRef, limitRef, loadPage };
}
