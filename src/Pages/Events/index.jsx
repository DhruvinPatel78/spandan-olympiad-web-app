import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import AddIcon from "@mui/icons-material/Add";
import SportsSoccerOutlinedIcon from "@mui/icons-material/SportsSoccerOutlined";
import { PageShell } from "../../Component/layout";
import {
  Button,
  ConfirmModal,
  CustomAutocomplete,
  DataTable,
  DetailModal,
  EventCheckInModal,
  ExportMenu,
  SportsModal,
  getDeleteDescription,
  PageHeader,
  SearchToolbar,
  TableActions,
} from "../../Component/UI";
import { deleteEvents, listEvents } from "../../util/eventApi";
import { getTeam } from "../../util/teamApi";
import { getCouncilLabel, getRegionLabel } from "../../util/locationOptions";
import { getAllSports } from "../../util/sportApi";
import toPascalCase from "../../util/toPascalCase";

const EVENT_TYPE_OPTIONS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "mixed", label: "Mixed" },
];

const STATUS_OPTIONS = [
  { value: "scheduled", label: "Scheduled" },
  { value: "started", label: "Started" },
  { value: "ended", label: "Ended" },
];

const emptyEventFilters = {
  eventTypes: [],
  sports: [],
  grounds: [],
  statuses: [],
};

const eventFiltersEmpty = (value = emptyEventFilters) =>
  !value.eventTypes.length &&
  !value.sports.length &&
  !value.grounds.length &&
  !value.statuses.length;

const groundsForSports = (sports, sportIds) => {
  const source = sportIds.length
    ? sports.filter((sport) => sportIds.includes(String(sport.id)))
    : sports;
  return [
    ...new Set(
      source
        .flatMap((sport) => (Array.isArray(sport.grounds) ? sport.grounds : []))
        .map((ground) => String(ground || "").trim())
        .filter(Boolean),
    ),
  ];
};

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
  const [filters, setFilters] = useState(emptyEventFilters);
  const [sports, setSports] = useState([]);
  const [error, setError] = useState("");
  const filtersRef = useRef(emptyEventFilters);

  const resetEventList = () => {
    setQ("");
    filtersRef.current = emptyEventFilters;
    setFilters(emptyEventFilters);
    loadEvents("", emptyEventFilters);
  };

  const commitEventFilters = (previous, next) => {
    filtersRef.current = next;
    setFilters(next);
    if (!eventFiltersEmpty(previous) && eventFiltersEmpty(next)) {
      resetEventList();
    }
  };

  const setFilterValues = (key, values) => {
    const previous = filtersRef.current;
    commitEventFilters(previous, { ...previous, [key]: values });
  };

  const handleSportFilter = (nextSports) => {
    const previous = filtersRef.current;
    const allowed = new Set(groundsForSports(sports, nextSports));
    commitEventFilters(previous, {
      ...previous,
      sports: nextSports,
      grounds: nextSports.length
        ? previous.grounds.filter((ground) => allowed.has(ground))
        : previous.grounds,
    });
  };

  const sportOptions = useMemo(
    () =>
      sports.map((sport) => ({
        value: String(sport.id),
        label: sport.sportName,
      })),
    [sports],
  );

  const groundOptions = useMemo(
    () =>
      groundsForSports(sports, filters.sports).map((ground) => ({
        value: ground,
        label: ground,
      })),
    [sports, filters.sports],
  );

  const loadEvents = useCallback(async (search = "", activeFilters = filtersRef.current) => {
    const applied = activeFilters || emptyEventFilters;
    const asList = (items) => (items?.length ? items.join(",") : undefined);
    setLoading(true);
    setError("");
    try {
      const res = await listEvents({
        q: search || undefined,
        eventType: asList(applied.eventTypes),
        sport: asList(applied.sports),
        ground: asList(applied.grounds),
        status: asList(applied.statuses),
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

  useEffect(() => {
    let cancelled = false;
    const loadSports = async () => {
      try {
        const res = await getAllSports();
        if (cancelled) return;
        setSports(Array.isArray(res) ? res : res?.data || []);
      } catch {
        if (!cancelled) setSports([]);
      }
    };
    loadSports();
    return () => {
      cancelled = true;
    };
  }, []);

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
            <ExportMenu
              module="events"
              filters={{ q }}
              onError={setError}
            />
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
        onChange={(e) => {
          const next = e.target.value;
          setQ(next);
          if (!next.trim() && eventFiltersEmpty(filtersRef.current)) {
            loadEvents("", emptyEventFilters);
          }
        }}
        onApply={() => {
          if (!q.trim() && eventFiltersEmpty(filtersRef.current)) {
            resetEventList();
            return;
          }
          loadEvents(q);
        }}
        onReset={resetEventList}
      >
        <CustomAutocomplete
          multiple
          size="small"
          label="Type"
          placeholder="All types"
          value={filters.eventTypes}
          options={EVENT_TYPE_OPTIONS}
          onChange={(next) => setFilterValues("eventTypes", next)}
        />
        <CustomAutocomplete
          multiple
          size="small"
          label="Sport"
          placeholder="All sports"
          value={filters.sports}
          options={sportOptions}
          onChange={handleSportFilter}
        />
        <CustomAutocomplete
          multiple
          size="small"
          label="Ground"
          placeholder="All grounds"
          value={filters.grounds}
          options={groundOptions}
          onChange={(next) => setFilterValues("grounds", next)}
        />
        <CustomAutocomplete
          multiple
          size="small"
          label="Status"
          placeholder="All statuses"
          value={filters.statuses}
          options={STATUS_OPTIONS}
          onChange={(next) => setFilterValues("statuses", next)}
        />
      </SearchToolbar>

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
        exportRecordType="event"
        prepareExport={async () => {
          if (!viewRow) return null;
          const t1Id =
            typeof viewRow.team1 === "string"
              ? viewRow.team1
              : viewRow.team1?.id || viewRow.team1?._id || "";
          const t2Id =
            typeof viewRow.team2 === "string"
              ? viewRow.team2
              : viewRow.team2?.id || viewRow.team2?._id || "";

          const [t1Full, t2Full] = await Promise.all([
            t1Id ? getTeam(t1Id).catch(() => null) : Promise.resolve(null),
            t2Id ? getTeam(t2Id).catch(() => null) : Promise.resolve(null),
          ]);

          const normalizeTeam = (full, fallback) => {
            const src =
              (full && typeof full === "object" ? full : null) ||
              (fallback && typeof fallback === "object" ? fallback : {});
            const capId = String(src.captainId || src.captain || "").trim().toLowerCase();
            const vcId = String(src.viceCaptainId || src.viceCaptain || "").trim().toLowerCase();
            const players = Array.isArray(src.players)
              ? src.players
                  .filter((p) => p && typeof p === "object")
                  .map((p) => {
                    const fullName =
                      `${p.firstName || ""} ${p.lastName || ""}`.trim() || "—";
                    const pId = String(p.id || p._id || "").trim().toLowerCase();
                    const pNameLower = fullName.toLowerCase();
                    let roleShort = "";
                    if ((pId && pId === capId) || (capId && pNameLower === capId)) {
                      roleShort = "C";
                    } else if (
                      (pId && pId === vcId) ||
                      (vcId && pNameLower === vcId)
                    ) {
                      roleShort = "VC";
                    }
                    return {
                      id: p.id || p._id,
                      name: fullName,
                      roleShort,
                      mobile: p.mobile != null ? String(p.mobile) : "",
                      yskNo: p.yskNo != null ? String(p.yskNo) : "",
                      tShirtSize: p.tShirtSize != null ? String(p.tShirtSize) : "",
                      photo: p.photo || null,
                    };
                  })
              : [];
            return {
              teamName: String(src.teamName || "—"),
              region: getRegionLabel(src.region),
              council: getCouncilLabel(src.council),
              captain: src.captain != null ? String(src.captain) : "",
              viceCaptain: src.viceCaptain != null ? String(src.viceCaptain) : "",
              contactPersonName:
                src.contactPersonName != null ? String(src.contactPersonName) : "",
              contactPersonNumber:
                src.contactPersonNumber != null
                  ? String(src.contactPersonNumber)
                  : "",
              photo: src.photo || null,
              players,
            };
          };

          return {
            matchData: {
              eventName: viewRow.eventName || "",
              eventType: toPascalCase(viewRow.eventType) || "",
              sportName: sportLabel(viewRow.sport),
              ground: viewRow.eventGround || "—",
              startDateTime: formatDateTime(viewRow.eventStartDateTime),
              isTeam1CheckedIn: Boolean(viewRow.isTeam1CheckedIn),
              isTeam2CheckedIn: Boolean(viewRow.isTeam2CheckedIn),
              eventStarted: Boolean(viewRow.eventStarted),
              eventEnd: Boolean(viewRow.eventEnd),
              winningTeam: teamLabel(viewRow.winningTeam),
              team1: normalizeTeam(t1Full, viewRow.team1),
              team2: normalizeTeam(t2Full, viewRow.team2),
            },
          };
        }}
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
