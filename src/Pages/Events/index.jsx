import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import AddIcon from "@mui/icons-material/Add";
import SportsSoccerOutlinedIcon from "@mui/icons-material/SportsSoccerOutlined";
import { PageShell } from "../../Component/layout";
import {
  Button,
  ConfirmModal,
  DataTable,
  DetailModal,
  EventCheckInModal,
  SportsModal,
  getDeleteDescription,
  PageHeader,
  SearchToolbar,
  TableActions,
} from "../../Component/UI";
import { deleteEvents, listEvents } from "../../util/eventApi";
import toPascalCase from "../../util/toPascalCase";

const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString();
};

const teamLabel = (team) => {
  if (!team) return "—";
  if (typeof team === "object") return team.teamName || "—";
  return String(team);
};

const sportLabel = (sport) => {
  if (!sport) return "—";
  if (typeof sport === "object") return sport.sportName || "—";
  return String(sport);
};

const Events = () => {
  const navigate = useNavigate();
  const { user: currentUser } = useSelector((state) => state.auth);
  const role = String(currentUser?.role || "").toLowerCase();
  const isAdmin = role === "admin";
  const canCheckIn = role === "admin" || role === "manager";
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [viewRow, setViewRow] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [checkInEvent, setCheckInEvent] = useState(null);
  const [sportsOpen, setSportsOpen] = useState(false);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");

  const loadEvents = useCallback(async (search = "") => {
    setLoading(true);
    setError("");
    try {
      const res = await listEvents({
        q: search || undefined,
        limit: 100,
      });
      setRows(res.data || []);
      setTotal(res.total || 0);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load events.");
      setRows([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const handleDelete = async () => {
    if (!isAdmin || !deleteTarget?.id) return;
    setError("");
    try {
      await deleteEvents([deleteTarget.id]);
      setDeleteTarget(null);
      await loadEvents(q);
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete event.");
      setDeleteTarget(null);
    }
  };

  const columns = [
    {
      key: "eventName",
      label: "Event",
      cardTitle: true,
      render: (row) => (
        <button
          type="button"
          onClick={() => setViewRow(row)}
          className="cursor-pointer text-left font-semibold text-primary hover:underline"
        >
          {row.eventName}
        </button>
      ),
    },
    {
      key: "eventStartDateTime",
      label: "Start",
      render: (row) => formatDateTime(row.eventStartDateTime),
    },
    {
      key: "teams",
      label: "Teams",
      render: (row) => (
        <div className="text-sm">
          <div>{teamLabel(row.team1)}</div>
          <div className="text-ink-muted">vs {teamLabel(row.team2)}</div>
        </div>
      ),
    },
    {
      key: "eventType",
      label: "Type",
      render: (row) => toPascalCase(row.eventType) || "—",
    },
    {
      key: "sport",
      label: "Sport",
      render: (row) => sportLabel(row.sport),
    },
    { key: "eventGround", label: "Ground" },
    {
      key: "status",
      label: "Status",
      render: (row) => {
        if (row.eventEnd) return "Ended";
        if (row.eventStarted) return "Started";
        return "Scheduled";
      },
    },
    {
      key: "action",
      label: "Action",
      align: "right",
      render: (row) => (
        <TableActions
          onView={() => setViewRow(row)}
          onCheckIn={
            canCheckIn &&
            !row.eventEnd &&
            (isAdmin ||
              !row.isTeam1CheckedIn ||
              !row.isTeam2CheckedIn)
              ? () => setCheckInEvent(row)
              : undefined
          }
          onEdit={
            isAdmin ? () => navigate(`/events/${row.id}/edit`) : undefined
          }
          onDelete={isAdmin ? () => setDeleteTarget(row) : undefined}
        />
      ),
    },
  ];

  const viewItems = viewRow
    ? [
        {
          label: "Start",
          value: formatDateTime(viewRow.eventStartDateTime),
        },
        {
          label: "Event type",
          value: toPascalCase(viewRow.eventType) || "—",
        },
        {
          label: "Sport",
          value: sportLabel(viewRow.sport),
        },
        { label: "Ground", value: viewRow.eventGround },
        { label: "Team 1", value: teamLabel(viewRow.team1) },
        { label: "Team 2", value: teamLabel(viewRow.team2) },
        {
          label: "Team 1 checked in",
          value: viewRow.isTeam1CheckedIn ? "Yes" : "No",
        },
        {
          label: "Team 2 checked in",
          value: viewRow.isTeam2CheckedIn ? "Yes" : "No",
        },
        {
          label: "Event started",
          value: viewRow.eventStarted ? "Yes" : "No",
        },
        {
          label: "Event ended",
          value: viewRow.eventEnd ? "Yes" : "No",
        },
        {
          label: "Winning team",
          value: teamLabel(viewRow.winningTeam),
          fullWidth: true,
        },
      ]
    : [];

  return (
    <PageShell>
      <PageHeader
        title="Events"
        description={`${total} total events`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              icon={<SportsSoccerOutlinedIcon fontSize="small" />}
              onClick={() => setSportsOpen(true)}
            >
              Sports
            </Button>
            {isAdmin ? (
              <Button
                icon={<AddIcon fontSize="small" />}
                onClick={() => navigate("/events/new")}
              >
                Add event
              </Button>
            ) : null}
          </div>
        }
      />

      <SearchToolbar
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onApply={() => loadEvents(q)}
        onReset={() => {
          setQ("");
          loadEvents("");
        }}
      />

      {error ? <p className="mb-3 text-sm text-red-600">{error}</p> : null}

      <DataTable
        columns={columns}
        rows={rows}
        emptyText={loading ? "Loading events..." : "No events found."}
      />

      <DetailModal
        open={Boolean(viewRow)}
        onClose={() => setViewRow(null)}
        title={viewRow?.eventName || "Event details"}
        subtitle={`${teamLabel(viewRow?.team1)} vs ${teamLabel(viewRow?.team2)}`}
        badge={
          viewRow?.eventEnd
            ? "Ended"
            : viewRow?.eventStarted
              ? "Started"
              : "Scheduled"
        }
        items={viewItems}
        maxWidth="640px"
        fullScreenOnMobile
      />

      <SportsModal
        open={sportsOpen}
        onClose={() => setSportsOpen(false)}
        isAdmin={isAdmin}
      />

      <EventCheckInModal
        open={Boolean(checkInEvent)}
        event={checkInEvent}
        isAdmin={isAdmin}
        onClose={() => setCheckInEvent(null)}
        onSuccess={(updated) => {
          if (!updated?.id) {
            loadEvents(q);
            return;
          }
          setRows((prev) =>
            prev.map((row) =>
              String(row.id) === String(updated.id) ? updated : row,
            ),
          );
          if (
            viewRow &&
            String(viewRow.id) === String(updated.id)
          ) {
            setViewRow(updated);
          }
        }}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete event?"
        description={getDeleteDescription(deleteTarget?.eventName)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </PageShell>
  );
};

export default Events;
