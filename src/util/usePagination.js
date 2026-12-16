import { useCallback, useRef, useState } from "react";
import { getCached, hasCached } from "./apiCache";

export const DEFAULT_PAGE_SIZE = 10;

export const isAbortError = (err) =>
  err?.code === "ERR_CANCELED" ||
  err?.name === "CanceledError" ||
  err?.name === "AbortError";

export const mergeRowsById = (
  prev = [],
  next = [],
  getId = (row) => row?.id,
) => {
  if (!prev.length) return next;
  const seen = new Set(prev.map((row) => String(getId(row))));
  const extra = next.filter((row) => {
    const id = String(getId(row));
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  return extra.length ? [...prev, ...extra] : prev;
};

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
 * Supports desktop page switching as well as mobile infinite scroll (`loadMore`),
 * while preserving scrolled mobile rows across in-place edits/deletes.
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
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState("");
  const pageRef = useRef(initialPage);
  const limitRef = useRef(resolvedInitialLimit);
  const abortRef = useRef(null);
  const moreAbortRef = useRef(null);
  const loadSeqRef = useRef(0);
  const loadingMoreRef = useRef(false);
  const lastRequestRef = useRef(null);
  const scrollAppendedRef = useRef(false);
  const desktopNavRef = useRef(false);

  const resetScroll = useCallback(() => {
    desktopNavRef.current = true;
    scrollAppendedRef.current = false;
  }, []);

  const loadPage = useCallback(
    async (
      listFn,
      params = {},
      nextPage = pageRef.current,
      nextLimit = limitRef.current,
      { setLoading } = {},
    ) => {
      abortRef.current?.abort();
      moreAbortRef.current?.abort();
      moreAbortRef.current = null;
      loadingMoreRef.current = false;
      setLoadingMore(false);
      setLoadMoreError("");

      const controller = new AbortController();
      abortRef.current = controller;
      const seq = ++loadSeqRef.current;

      const targetPage = Math.max(1, Number(nextPage) || 1);
      const targetLimit = Math.max(1, Number(nextLimit) || resolvedInitialLimit);
      const isDesktopNav = desktopNavRef.current;
      desktopNavRef.current = false;
      if (isDesktopNav || targetPage <= 1) {
        scrollAppendedRef.current = false;
      }

      const preserveScrollPages =
        !isDesktopNav && scrollAppendedRef.current && targetPage > 1;

      const cacheQuery = {
        ...params,
        page: preserveScrollPages ? 1 : targetPage,
        limit: targetLimit,
      };
      const fromCache = Boolean(
        listFn?.cacheScope && hasCached(listFn.cacheScope, cacheQuery),
      );

      if (setLoading && !fromCache) setLoading(true);

      try {
        if (preserveScrollPages) {
          const pagesToFetch = Math.min(targetPage, 25);
          const responses = await Promise.all(
            Array.from({ length: pagesToFetch }, (_, idx) =>
              listFn({
                ...params,
                page: idx + 1,
                limit: targetLimit,
                signal: controller.signal,
              }),
            ),
          );
          if (controller.signal.aborted) {
            return { aborted: true, fromCache };
          }
          const lastNonEmpty = [...responses]
            .reverse()
            .find((r) => (r?.data || []).length > 0);
          const totalCount = Number(responses[0]?.total) || 0;
          const totalPages = Math.max(1, Math.ceil(totalCount / targetLimit));
          const loadedPages = Math.min(pagesToFetch, totalPages);
          const merged = responses
            .slice(0, loadedPages)
            .reduce(
              (acc, r) => mergeRowsById(acc, r?.data || []),
              [],
            );
          pageRef.current = loadedPages;
          limitRef.current = targetLimit;
          setPageState(loadedPages);
          setLimitState(targetLimit);
          lastRequestRef.current = { listFn, params, totalPages };
          return {
            aborted: false,
            fromCache,
            res: lastNonEmpty || responses[0],
            rows: merged,
            total: totalCount,
            page: loadedPages,
            limit: targetLimit,
            totalPages,
          };
        }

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
        lastRequestRef.current = { listFn, params, totalPages };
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

  const loadMore = useCallback(async (setRows, setTotal, getId) => {
    const last = lastRequestRef.current;
    if (!last || loadingMoreRef.current) return { aborted: true };
    const nextPage = pageRef.current + 1;
    if (nextPage > (last.totalPages || 1)) return { aborted: true };

    loadingMoreRef.current = true;
    setLoadingMore(true);
    setLoadMoreError("");
    const controller = new AbortController();
    moreAbortRef.current?.abort();
    moreAbortRef.current = controller;

    try {
      const targetLimit = limitRef.current;
      const res = await last.listFn({
        ...last.params,
        page: nextPage,
        limit: targetLimit,
        signal: controller.signal,
      });
      if (controller.signal.aborted) {
        return { aborted: true };
      }
      const nextRows = res?.data || [];
      const totalCount = Number(res?.total) || 0;
      const totalPages = Math.max(1, Math.ceil(totalCount / targetLimit));
      scrollAppendedRef.current = true;
      pageRef.current = nextPage;
      setPageState(nextPage);
      lastRequestRef.current = { ...last, totalPages };
      if (typeof setRows === "function") {
        setRows((prev) => mergeRowsById(prev, nextRows, getId));
      }
      if (typeof setTotal === "function") {
        setTotal(totalCount);
      }
      return { aborted: false, rows: nextRows, total: totalCount, page: nextPage };
    } catch (err) {
      if (controller.signal.aborted || isAbortError(err)) {
        return { aborted: true };
      }
      setLoadMoreError("Could not load more.");
      return { aborted: false, error: err };
    } finally {
      if (moreAbortRef.current === controller) {
        moreAbortRef.current = null;
        loadingMoreRef.current = false;
        setLoadingMore(false);
      }
    }
  }, []);

  return {
    page,
    limit,
    pageRef,
    limitRef,
    loadingMore,
    loadMoreError,
    loadPage,
    loadMore,
    resetScroll,
  };
}
