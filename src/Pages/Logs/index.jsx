import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { PageShell } from "../../Component/layout";
import {
  Button,
  Card,
  ConfirmModal,
  CustomSelect,
  DataTable,
  PageHeader,
  SearchToolbar,
  TableActions,
} from "../../Component/UI";
import { clearActivityLogs, getActivityLogs } from "../../util/logsApi";
import usePagination, {
  DEFAULT_PAGE_SIZE,
  getListSeed,
} from "../../util/usePagination";
import {
  clearListFilterState,
  getListFilterState,
  patchListFilterState,
} from "../../util/listFilterStore";
import { formatLogTime, LogSummary, recordName } from "./LogSummary";

const ACTION_OPTIONS = [
  { value: "create", label: "Added" },
  { value: "update", label: "Updated" },
  { value: "delete", label: "Deleted" },
];

const ENTITY_OPTIONS = [
  { value: "user", label: "User" },
  { value: "player", label: "Player" },
  { value: "team", label: "Team" },
  { value: "sport", label: "Sport" },
  { value: "accommodation", label: "Accommodation" },
  { value: "event", label: "Event" },
  { value: "visitor", label: "Visitor" },
  { value: "paidVisitor", label: "Paid Visitor" },
  { value: "sportsConvenor", label: "Members" },
  { value: "travel", label: "Travel" },
  { value: "travelLocation", label: "Location" },
  { value: "tshirt", label: "Tshirts" },
];

const Logs = () => {
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const isAdmin = String(user?.role || "").toLowerCase() === "admin";

  const [savedState, setSavedState] = useState(() =>
    getListFilterState("logs"),
  );
  const initialPage = savedState?.page || 1;
  const initialLimit = savedState?.limit || DEFAULT_PAGE_SIZE;
  const initialFiltersRef = useRef({
    q: savedState?.q ?? "",
    action: savedState?.action ?? "",
    entityType: savedState?.entityType ?? "",
  });

  const listSeed = getListSeed(
    getActivityLogs,
    savedState?.appliedParams || {},
    initialPage,
    initialLimit,
  );
  const [rows, setRows] = useState(listSeed.rows);
  const [total, setTotal] = useState(listSeed.total);
  const [loading, setLoading] = useState(!listSeed.hit);
  const [error, setError] = useState("");
  const [q, setQ] = useState(savedState?.q ?? "");
  const [action, setAction] = useState(savedState?.action ?? "");
  const [entityType, setEntityType] = useState(savedState?.entityType ?? "");
  const [clearOpen, setClearOpen] = useState(false);
  const {
    page,
    limit,
    limitRef,
    loadingMore,
    loadMoreError,
    loadPage,
    loadMore,
    resetScroll,
  } = usePagination();

  const loadLogs = useCallback(
    async (search = q, nextPage = 1, nextLimit = limitRef.current) => {
      setError("");
      try {
        const params = {
          search: String(search || "").trim() || undefined,
          action: action || undefined,
          entityType: entityType || undefined,
        };
        const result = await loadPage(
          getActivityLogs,
          params,
          nextPage,
          nextLimit,
          { setLoading },
        );
        if (result.aborted) return;
        setRows(result.rows);
        setTotal(result.total);
        patchListFilterState("logs", {
          appliedParams: params,
          page: result.page,
          limit: result.limit,
        });
      } catch (err) {
        setError(err.response?.data?.message || "Could not load logs.");
        setRows([]);
        setTotal(0);
      }
    },
    [action, entityType, limitRef, loadPage, q],
  );

  useEffect(() => {
    patchListFilterState("logs", { q, action, entityType });
  }, [q, action, entityType]);

  useEffect(() => {
    if (!isAdmin) return undefined;
    const changed =
      initialFiltersRef.current.q !== q ||
      initialFiltersRef.current.action !== action ||
      initialFiltersRef.current.entityType !== entityType;
    initialFiltersRef.current = { q, action, entityType };
    const targetPage = changed ? 1 : initialPage;
    const timer = setTimeout(() => {
      loadLogs(q, targetPage);
    }, 300);
    return () => clearTimeout(timer);
  }, [isAdmin, action, entityType, initialPage, loadLogs, q]);

  const handleClear = async () => {
    setError("");
    try {
      await clearActivityLogs();
      setClearOpen(false);
      await loadLogs("", 1);
    } catch (err) {
      setError(err.response?.data?.message || "Could not clear logs.");
      setClearOpen(false);
    }
  };

  const columns = useMemo(
    () => [
      {
        key: "createdAt",
        label: "When",
        cardRole: "title",
        render: (row) => formatLogTime(row.createdAt),
      },
      {
        key: "summary",
        label: "What / Who",
        render: (row) => (
          <div className="max-w-xl text-left text-sm leading-snug">
            <LogSummary log={row} />
          </div>
        ),
      },
      {
        key: "action",
        label: "Action",
        render: (row) =>
          String(row.action || "").replace(/^\w/, (c) => c.toUpperCase()),
      },
      {
        key: "entityType",
        label: "Where",
        render: (row) =>
          String(row.entityType || "").replace(/^\w/, (c) => c.toUpperCase()),
      },
      {
        key: "entityLabel",
        label: "Record",
        render: (row) => recordName(row),
      },
      {
        key: "actions",
        label: "View",
        cardRole: "action",
        render: (row) => (
          <TableActions onView={() => navigate(`/logs/${row.id}`)} />
        ),
      },
    ],
    [navigate],
  );

  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <PageShell>
      <PageHeader
        title="Logs"
        description="Who changed what, where, and when across the portal."
        actions={
          <Button
            variant="danger"
            disabled={!total}
            onClick={() => setClearOpen(true)}
          >
            Clear logs
          </Button>
        }
      />

      <SearchToolbar
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onApply={() => loadLogs(q, 1)}
        onReset={() => {
          setQ("");
          setAction("");
          setEntityType("");
          setSavedState(null);
          clearListFilterState("logs");
          loadLogs("", 1);
        }}
        placeholder="Search actor, record, or summary"
      />

      <Card padded className="mb-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <CustomSelect
            label="Action"
            name="action"
            value={action}
            onChange={(event) => setAction(event.target.value)}
            options={ACTION_OPTIONS}
            placeholder="All actions"
          />
          <CustomSelect
            label="Where"
            name="entityType"
            value={entityType}
            onChange={(event) => setEntityType(event.target.value)}
            options={ENTITY_OPTIONS}
            placeholder="All records"
          />
        </div>
      </Card>

      {error ? <p className="mb-3 text-sm text-error">{error}</p> : null}

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        loadingText="Loading logs..."
        emptyText="No logs yet."
        getRowId={(row) => row.id}
        pagination={{
          page,
          limit,
          total,
          loadingMore,
          loadMoreError,
          onResetScroll: resetScroll,
          onLoadMore: () => loadMore(setRows, setTotal),
          onPageChange: (nextPage) => loadLogs(q, nextPage),
          onLimitChange: (nextLimit) => loadLogs(q, 1, nextLimit),
        }}
      />

      <ConfirmModal
        open={clearOpen}
        title="Clear all logs?"
        description="This permanently deletes every activity log. This cannot be undone."
        confirmText="Clear logs"
        cancelText="Cancel"
        onClose={() => setClearOpen(false)}
        onConfirm={handleClear}
      />
    </PageShell>
  );
};

export default Logs;