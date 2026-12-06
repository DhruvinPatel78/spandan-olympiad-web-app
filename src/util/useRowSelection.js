import { useCallback, useEffect, useMemo, useState } from "react";

const defaultGetId = (row) => row?.id;

/**
 * Checkbox selection for a list page. Selected ids are always returned in on-screen
 * order and are dropped automatically when their row leaves the list
 * (search/filter change, deletion, reload).
 */
export default function useRowSelection(rows = [], getId = defaultGetId) {
  const [selected, setSelected] = useState([]);

  useEffect(() => {
    setSelected((prev) => {
      if (!prev.length) return prev;
      const present = new Set(rows.map((row) => String(getId(row))));
      const next = prev.filter((id) => present.has(id));
      return next.length === prev.length ? prev : next;
    });
    // getId is expected to be a stable accessor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);

  const selectedIds = useMemo(() => {
    if (!selected.length) return selected;
    const chosen = new Set(selected);
    return rows.map((row) => String(getId(row))).filter((id) => chosen.has(id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, selected]);

  const selectedRows = useMemo(() => {
    if (!selected.length) return [];
    const chosen = new Set(selected.map(String));
    return rows.filter((row) => chosen.has(String(getId(row))));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, selected]);

  const clearSelection = useCallback(() => setSelected([]), []);

  return { selectedIds, selectedRows, setSelectedIds: setSelected, clearSelection };
}
