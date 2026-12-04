import { useCallback, useRef, useState } from "react";

export const DEFAULT_PAGE_SIZE = 10;

/**
 * Shared pagination state and list-loader helper for server-paginated tables.
 * Automatically clamps the page if deletions leave the current page empty.
 */
export default function usePagination(initialLimit = DEFAULT_PAGE_SIZE) {
  const [page, setPageState] = useState(1);
  const [limit, setLimitState] = useState(initialLimit);
  const pageRef = useRef(1);
  const limitRef = useRef(initialLimit);

  const loadPage = useCallback(
    async (
      listFn,
      params = {},
      nextPage = pageRef.current,
      nextLimit = limitRef.current,
    ) => {
      const targetPage = Math.max(1, Number(nextPage) || 1);
      const targetLimit = Math.max(1, Number(nextLimit) || initialLimit);
      let res = await listFn({
        ...params,
        page: targetPage,
        limit: targetLimit,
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
        });
      }
      pageRef.current = clampedPage;
      limitRef.current = targetLimit;
      setPageState(clampedPage);
      setLimitState(targetLimit);
      return {
        res,
        rows: res?.data || [],
        total: totalCount,
        page: clampedPage,
        limit: targetLimit,
        totalPages,
      };
    },
    [initialLimit],
  );

  return { page, limit, pageRef, limitRef, loadPage };
}
