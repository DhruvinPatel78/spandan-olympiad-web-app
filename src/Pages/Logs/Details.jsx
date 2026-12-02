import { useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { PageShell } from "../../Component/layout";
import { Button, Card, PageHeader } from "../../Component/UI";
import { getActivityLog } from "../../util/logsApi";
import { ActorId, EntityId, formatLogTime, LogSummary } from "./LogSummary";

const SNAPSHOT_SKIP = new Set(["password", "confirmPassword", "__v", "_id"]);

const labelize = (field) =>
  String(field || "")
    .replace(/[_.]/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

const displaySnapshotValue = (value) => {
  if (value === undefined || value === null || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
};

const flattenSnapshot = (obj, prefix = "") => {
  if (obj == null || typeof obj !== "object" || Array.isArray(obj)) {
    return prefix ? [{ field: prefix, value: obj }] : [];
  }
  return Object.entries(obj).flatMap(([key, value]) => {
    if (SNAPSHOT_SKIP.has(key)) return [];
    const path = prefix ? `${prefix}.${key}` : key;
    if (
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      !(value instanceof Date)
    ) {
      return flattenSnapshot(value, path);
    }
    return [{ field: path, value }];
  });
};

function DetailItem({ label, value }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
        {label}
      </p>
      <div className="mt-0.5 break-words text-sm text-primary">{value || "—"}</div>
    </div>
  );
}

const LogDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const isAdmin = String(user?.role || "").toLowerCase() === "admin";
  const [log, setLog] = useState(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (!id || !isAdmin) return;
    getActivityLog(id)
      .then(setLog)
      .catch(() => setMissing(true));
  }, [id, isAdmin]);

  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  const changes = log?.changes || [];
  const snapshotRows = flattenSnapshot(log?.snapshot || {});

  return (
    <PageShell>
      <PageHeader
        title="Log details"
        description="Who performed the action and what changed."
        leading={
          <Button
            type="button"
            variant="secondary"
            className="!min-w-[44px] !px-3"
            icon={<ArrowBackIcon sx={{ fontSize: 18 }} />}
            onClick={() => navigate("/logs")}
          >
            Back
          </Button>
        }
      />

      {missing ? (
        <Card>
          <p className="text-sm text-primary">This log was not found.</p>
        </Card>
      ) : (
        <>
          <Card className="mb-4">
            <p className="text-sm leading-relaxed text-primary">
              <LogSummary log={log} />
            </p>
            <div className="mt-6 grid grid-cols-1 gap-x-8 gap-y-4 border-t border-line pt-5 sm:grid-cols-2">
              <DetailItem label="When" value={formatLogTime(log?.createdAt)} />
              <DetailItem
                label="Action"
                value={String(log?.action || "—").replace(/^\w/, (c) =>
                  c.toUpperCase(),
                )}
              />
              <DetailItem label="Who" value={<ActorId log={log || {}} />} />
              <DetailItem
                label="Actor role"
                value={String(log?.actorRole || "—")}
              />
              <DetailItem
                label="Where"
                value={String(log?.entityType || "—").replace(/^\w/, (c) =>
                  c.toUpperCase(),
                )}
              />
              <DetailItem label="Record" value={<EntityId log={log || {}} />} />
            </div>
          </Card>

          <Card className="mb-4">
            <h2 className="mb-4 text-base font-semibold text-primary">
              {log?.action === "create"
                ? "Created details"
                : log?.action === "delete"
                  ? "Deleted details"
                  : "What changed"}
            </h2>
            {changes.length ? (
              <div className="flex flex-col gap-3">
                {changes.map((change, index) => {
                  const fieldName =
                    change.label || labelize(change.field) || "Field";
                  if (log?.action === "create") {
                    return (
                      <p
                        key={`${change.field || "change"}-${index}`}
                        className="break-words text-sm text-primary"
                      >
                        <span className="font-semibold">{fieldName}</span>
                        {": "}
                        <span>{displaySnapshotValue(change.to)}</span>
                      </p>
                    );
                  }
                  if (log?.action === "delete") {
                    return (
                      <p
                        key={`${change.field || "change"}-${index}`}
                        className="break-words text-sm text-primary"
                      >
                        <span className="font-semibold">{fieldName}</span>
                        {": "}
                        <span>{displaySnapshotValue(change.from)}</span>
                      </p>
                    );
                  }
                  return (
                    <p
                      key={`${change.field || "change"}-${index}`}
                      className="break-words text-sm text-primary"
                    >
                      <span className="font-semibold">{fieldName}</span>
                      {" from "}
                      <span className="font-semibold">
                        {displaySnapshotValue(change.from)}
                      </span>
                      {" to "}
                      <span className="font-semibold">
                        {displaySnapshotValue(change.to)}
                      </span>
                    </p>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-ink-muted">
                No field-level changes were stored for this action.
              </p>
            )}
          </Card>

          <Card>
            <h2 className="mb-4 text-base font-semibold text-primary">
              Record snapshot
            </h2>
            {snapshotRows.length ? (
              <div className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
                {snapshotRows.map((row) => (
                  <DetailItem
                    key={row.field}
                    label={labelize(row.field)}
                    value={displaySnapshotValue(row.value)}
                  />
                ))}
              </div>
            ) : (
              <p className="text-sm text-ink-muted">
                No record snapshot is available.
              </p>
            )}
          </Card>
        </>
      )}
    </PageShell>
  );
};

export default LogDetails;