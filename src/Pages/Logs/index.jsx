import { useCallback, useEffect, useMemo, useState } from "react";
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
import usePagination, { getListSeed } from "../../util/usePagination";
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
  { value: "sportsConvenor", label: "Sports Convenor" },
];

const Logs = () => {
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const isAdmin = String(user?.role || "").toLowerCase() === "admin";

  const listSeed = getListSeed(getActivityLogs);
  const [rows, setRows] = useState(listSeed.rows);
  const [total, setTotal] = useState(listSeed.total);
  const [loading, setLoading] = useState(!listSeed.hit);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [action, setAction] = useState("");
  const [entityType, setEntityType] = useState("");
  const [clearOpen, setClearOpen] = useState(false);
  const { page, limit, limitRef, loadPage } = usePagination();

  const loadLogs = useCallback(
    async (search = q, nextPage = 1, nextLimit = limitRef.current) => {
      setError("");
      try {
        const result = await loadPage(
          getActivityLogs,
          {
            search: String(search || "").trim() || undefined,
            action: action || undefined,
            entityType: entityType || undefined,
          },
          nextPage,
          nextLimit,
          { setLoading },
        );
        if (result.aborted) return;
        setRows(result.rows);
        setTotal(result.total);
      } catch (err) {
        setError(err.response?.data?.message || "Could not load logs.");
        setRows([]);
        setTotal(0);
      }
    },
    [action, entityType, limitRef, loadPage, q],
  );

  useEffect(() => {
    if (!isAdmin) return undefined;
    const timer = setTimeout(() => {
      loadLogs(q, 1);
    }, 300);
    return () => clearTimeout(timer);
  }, [isAdmin, action, entityType, loadLogs, q]);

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