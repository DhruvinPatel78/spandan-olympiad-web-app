import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import AddIcon from "@mui/icons-material/Add";
import SportsSoccerOutlinedIcon from "@mui/icons-material/SportsSoccerOutlined";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import { PageShell } from "../../Component/layout";
import {
  Button,
  ConfirmModal,
  CustomAutocomplete,
  DataTable,
  DetailModal,
  EventCheckInModal,
  EventDateWarningModal,
  EventMobileCard,
  EventWinnerModal,
  SportsModal,
  getDeleteDescription,
  PageHeader,
  SearchToolbar,
  TableActions,
} from "../../Component/UI";
import { deleteEvents, getEvent, listEvents, startEvent } from "../../util/eventApi";
import { getTeam } from "../../util/teamApi";
import { useExportRegistration } from "../../util/export/exportContext";
import {
  buildEventExtraTables,
  buildEventItems,
  buildEventMatchData,
  eventStatusText,
  getEventTeamIds,
  sportLabel,
  teamLabel,
} from "../../util/export/exportRecords";
import usePagination from "../../util/usePagination";
import useRowSelection from "../../util/useRowSelection";
import { getAllSports } from "../../util/sportApi";
import toPascalCase from "../../util/toPascalCase";
import { isScorer as roleIsScorer } from "../../util/roles";
import { isCricketSport } from "../../util/cricketHelpers";

const isKabaddiOrVolleyball = (event) => {
  const name =
    typeof event?.sport === "object"
      ? String(event.sport?.sportName || "")
      : String(event?.sport || "");
  const n = name.trim().toLowerCase();
  return (
    n.includes("kabaddi") ||
    n.includes("kabbadi") ||
    n.includes("kabadi") ||
    n.includes("volleyball") ||
    n.includes("volley ball")
  );
};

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

// Date uses the device locale (as before); time is always 12-hour with AM/PM.
const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const time = date
    .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true })
    .replace(/[\u00a0\u202f]/g, " ");
  return `${date.toLocaleDateString()}, ${time}`;
};

const teamIdOf = (team) =>
  team && typeof team === "object"
    ? String(team.id || team._id || "")
    : String(team || "");

// Trophy after the name of the team that won an ended event.
const WinnerMark = ({ row, team }) => {
  const winnerId = row.eventEnd ? teamIdOf(row.winningTeam) : "";
  if (!winnerId || teamIdOf(team) !== winnerId) return null;
  return (
    <EmojiEventsIcon
      titleAccess="Winner"
      sx={{ fontSize: 16, ml: 0.5, verticalAlign: "-3px" }}
      className="text-amber-500"
    />
  );
};

const Events = () => {
  const navigate = useNavigate();
  const { user: currentUser } = useSelector((state) => state.auth);
  const role = String(currentUser?.role || "").toLowerCase();
  const isAdmin = role === "admin";
  const isScorer = roleIsScorer(role);
  const canCheckIn = role === "admin" || role === "manager";
  const canManageSports = !isScorer;
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [viewRow, setViewRow] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [checkInEvent, setCheckInEvent] = useState(null);
  const [dateWarningEvent, setDateWarningEvent] = useState(null);
  const [startTarget, setStartTarget] = useState(null);
  const [endTarget, setEndTarget] = useState(null);
  const [winnerTarget, setWinnerTarget] = useState(null);
  const [sportsOpen, setSportsOpen] = useState(false);
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState(emptyEventFilters);
  const [appliedParams, setAppliedParams] = useState({});
  const [sports, setSports] = useState([]);
  const [error, setError] = useState("");
  const filtersRef = useRef(emptyEventFilters);
  const { page, limit, pageRef, limitRef, loadPage } = usePagination();
  const { selectedIds, setSelectedIds } = useRowSelection(rows);

  useExportRegistration({
    module: "events",
    selectedIds,
    params: appliedParams,
    total,
  });

  const resetEventList = () => {
    setQ("");
    filtersRef.current = emptyEventFilters;
    setFilters(emptyEventFilters);
    loadEvents("", emptyEventFilters, 1);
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

  const loadEvents = useCallback(
    async (
      search = "",
      activeFilters = filtersRef.current,
      nextPage = pageRef.current,
      nextLimit = limitRef.current,
    ) => {
      const applied = activeFilters || emptyEventFilters;
      const asList = (items) => (items?.length ? items.join(",") : undefined);
      setLoading(true);
      setError("");
      try {
        const params = {
          q: search || undefined,
          eventType: asList(applied.eventTypes),
          sport: asList(applied.sports),
          ground: asList(applied.grounds),
          status: asList(applied.statuses),
        };
        const result = await loadPage(listEvents, params, nextPage, nextLimit);
        setAppliedParams(params);
        setRows(result.rows);
        setTotal(result.total);
      } catch (err) {
        setError(err.response?.data?.message || "Could not load events.");
        setRows([]);
        setTotal(0);
      } finally {
        setLoading(false);
      }
    },
    [limitRef, loadPage, pageRef],
  );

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

  const applyUpdatedEvent = (updated) => {
    if (!updated?.id) {
      loadEvents(q);
      return;
    }
    setRows((prev) =>
      prev.map((row) => (String(row.id) === String(updated.id) ? updated : row)),
    );
    setViewRow((prev) =>
      prev && String(prev.id) === String(updated.id) ? updated : prev,
    );
  };

  // Teams can only be checked in on the day of the event.
  const handleCheckInClick = (row) => {
    const eventDate = new Date(row.eventStartDateTime);
    const sameDay =
      !Number.isNaN(eventDate.getTime()) &&
      eventDate.toDateString() === new Date().toDateString();
    if (sameDay) {
      setCheckInEvent(row);
      return;
    }
    setDateWarningEvent(row);
  };

  // Start shows once both teams are checked in; End shows once started.
  // Nothing shows before that, or after the event has ended.
  // Check-in is open until the event starts; after that it is locked.
  const canCheckInRow = (row) =>
    Boolean(
      canCheckIn &&
        !row.eventStarted &&
        !row.eventEnd &&
        (isAdmin || !row.isTeam1CheckedIn || !row.isTeam2CheckedIn),
    );

  const canStartEvent = (row) =>
    Boolean(
      !row.eventEnd &&
        !row.eventStarted &&
        row.isTeam1CheckedIn &&
        row.isTeam2CheckedIn,
    );
  const canEndEvent = (row) => Boolean(row.eventStarted && !row.eventEnd);
  const canUpdateScore = (row) =>
    Boolean(
      (canCheckIn || isScorer) && row.eventStarted && !row.eventEnd,
    );

  const handleStart = async () => {
    if (!startTarget?.id) return;
    setError("");
    try {
      const res = await startEvent(startTarget.id);
      applyUpdatedEvent(res.data);
    } catch (err) {
      setError(err.response?.data?.message || "Could not start event.");
    } finally {
      setStartTarget(null);
    }
  };

  // After confirming "End event", ask which team won (load rosters for MoM).
  const handleEndConfirmed = async () => {
    const target = endTarget;
    setEndTarget(null);
    if (!target?.id) {
      setWinnerTarget(target);
      return;
    }
    try {
      const full = await getEvent(target.id);
      setWinnerTarget(full || target);
    } catch {
      setWinnerTarget(target);
    }
  };

  const columns = [
    {
      key: "eventName",
      label: "Event",
      cardTitle: true,
      render: (row) =>
        isScorer ? (
          <span className="font-semibold text-ink">{row.eventName}</span>
        ) : (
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
          <div>
            {teamLabel(row.team1)}
            <WinnerMark row={row} team={row.team1} />
          </div>
          <div className="text-ink-muted">
            vs {teamLabel(row.team2)}
            <WinnerMark row={row} team={row.team2} />
          </div>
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
      render: (row) => eventStatusText(row),
    },
    {
      key: "score",
      label: "Score",
      render: (row) =>
        row.eventStarted || row.eventEnd
          ? `${Number(row.team1Score) || 0} – ${Number(row.team2Score) || 0}`
          : "—",
    },
    {
      key: "action",
      label: "Action",
      align: "right",
      render: (row) => (
        <TableActions
          onView={isScorer ? undefined : () => setViewRow(row)}
          onCheckIn={
            canCheckInRow(row) ? () => handleCheckInClick(row) : undefined
          }
          checkInCount={
            isScorer
              ? null
              : (row.isTeam1CheckedIn ? 1 : 0) + (row.isTeam2CheckedIn ? 1 : 0)
          }
          onStart={
            canCheckIn && canStartEvent(row)
              ? () => setStartTarget(row)
              : undefined
          }
          onEnd={
            canCheckIn && canEndEvent(row) ? () => setEndTarget(row) : undefined
          }
          onScore={
            canUpdateScore(row)
              ? () => navigate(`/events/${row.id}/score`)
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

  const viewItems = viewRow ? buildEventItems(viewRow) : [];

  return (
    <PageShell>
      <PageHeader
        title="Events"
        description={`${total} total events`}
        actions={
          canManageSports || isAdmin ? (
            <div className="flex flex-wrap gap-2">
              {canManageSports ? (
                <Button
                  variant="secondary"
                  icon={<SportsSoccerOutlinedIcon fontSize="small" />}
                  onClick={() => setSportsOpen(true)}
                >
                  Sports
                </Button>
              ) : null}
              {isAdmin ? (
                <Button
                  icon={<AddIcon fontSize="small" />}
                  onClick={() => navigate("/events/new")}
                >
                  Add event
                </Button>
              ) : null}
            </div>
          ) : null
        }
      />

      <SearchToolbar
        mobileFilterModal
        activeFilterCount={
          filters.eventTypes.length +
          filters.sports.length +
          filters.grounds.length +
          filters.statuses.length
        }
        exportable={!isScorer}
        value={q}
        onChange={(e) => {
          const next = e.target.value;
          setQ(next);
          if (!next.trim() && eventFiltersEmpty(filtersRef.current)) {
            loadEvents("", emptyEventFilters, 1);
          }
        }}
        onApply={() => {
          if (!q.trim() && eventFiltersEmpty(filtersRef.current)) {
            resetEventList();
            return;
          }
          loadEvents(q, filtersRef.current, 1);
        }}
        onReset={resetEventList}
      >
        <CustomAutocomplete
          multiple
          selectOnlyOnMobile
          size="small"
          label="Type"
          placeholder="All types"
          value={filters.eventTypes}
          options={EVENT_TYPE_OPTIONS}
          onChange={(next) => setFilterValues("eventTypes", next)}
        />
        <CustomAutocomplete
          multiple
          selectOnlyOnMobile
          size="small"
          label="Sport"
          placeholder="All sports"
          value={filters.sports}
          options={sportOptions}
          onChange={handleSportFilter}
        />
        <CustomAutocomplete
          multiple
          selectOnlyOnMobile
          size="small"
          label="Ground"
          placeholder="All grounds"
          value={filters.grounds}
          options={groundOptions}
          onChange={(next) => setFilterValues("grounds", next)}
        />
        <CustomAutocomplete
          multiple
          selectOnlyOnMobile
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
        selectable={!isScorer}
        embedMobileSelection={!isScorer}
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        pagination={{
          page,
          limit,
          total,
          onPageChange: (nextPage) => loadEvents(q, filtersRef.current, nextPage),
          onLimitChange: (nextLimit) => loadEvents(q, filtersRef.current, 1, nextLimit),
        }}
        renderMobileCard={(row, selection) => (
          <EventMobileCard
            event={row}
            isAdmin={isAdmin}
            selected={Boolean(selection?.selected)}
            onToggleSelect={isScorer ? undefined : selection?.toggle}
            onView={isScorer ? undefined : () => setViewRow(row)}
            onCheckIn={
              canCheckInRow(row) ? () => handleCheckInClick(row) : undefined
            }
            onStart={
              canCheckIn && canStartEvent(row)
                ? () => setStartTarget(row)
                : undefined
            }
            onEnd={
              canCheckIn && canEndEvent(row)
                ? () => setEndTarget(row)
                : undefined
            }
            onScore={
              canUpdateScore(row)
                ? () => navigate(`/events/${row.id}/score`)
                : undefined
            }
            onEdit={
              isAdmin ? () => navigate(`/events/${row.id}/edit`) : undefined
            }
            onDelete={isAdmin ? () => setDeleteTarget(row) : undefined}
          />
        )}
      />

      <DetailModal
        open={Boolean(viewRow)}
        onClose={() => setViewRow(null)}
        title={viewRow?.eventName || "Event details"}
        subtitle={`${teamLabel(viewRow?.team1)} vs ${teamLabel(viewRow?.team2)}`}
        badge={viewRow ? eventStatusText(viewRow) : ""}
        items={viewItems}
        exportRecordType="event"
        prepareExport={async () => {
          if (!viewRow) return null;
          const { team1Id, team2Id } = getEventTeamIds(viewRow);
          const [team1Full, team2Full] = await Promise.all([
            team1Id ? getTeam(team1Id).catch(() => null) : Promise.resolve(null),
            team2Id ? getTeam(team2Id).catch(() => null) : Promise.resolve(null),
          ]);
          return {
            matchData: buildEventMatchData(viewRow, team1Full, team2Full),
            extraTables: buildEventExtraTables(viewRow, team1Full, team2Full),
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

      <EventDateWarningModal
        open={Boolean(dateWarningEvent)}
        event={dateWarningEvent}
        canEdit={isAdmin}
        onClose={() => setDateWarningEvent(null)}
        onEditDate={() => {
          const id = dateWarningEvent?.id;
          setDateWarningEvent(null);
          if (id) navigate(`/events/${id}/edit`);
        }}
      />

      <EventCheckInModal
        open={Boolean(checkInEvent)}
        event={checkInEvent}
        isAdmin={isAdmin}
        onClose={() => setCheckInEvent(null)}
        onSuccess={applyUpdatedEvent}
      />

      <ConfirmModal
        open={Boolean(startTarget)}
        title="Start event?"
        description={`Start "${startTarget?.eventName || "this event"}" now? Both teams are checked in.`}
        confirmText="Start event"
        confirmVariant="primary"
        onClose={() => setStartTarget(null)}
        onConfirm={handleStart}
      />

      <ConfirmModal
        open={Boolean(endTarget)}
        title="End event?"
        description={`End "${endTarget?.eventName || "this event"}"? Next you will choose the winning team.`}
        confirmText="Yes, end event"
        onClose={() => setEndTarget(null)}
        onConfirm={handleEndConfirmed}
      />

      <EventWinnerModal
        open={Boolean(winnerTarget)}
        event={winnerTarget}
        showManOfTheMatch={
          isCricketSport(winnerTarget) || isKabaddiOrVolleyball(winnerTarget)
        }
        requireManOfTheMatch={isCricketSport(winnerTarget)}
        scoreLabel={
          typeof winnerTarget?.sport === "object" &&
          String(winnerTarget.sport?.sportName || "")
            .toLowerCase()
            .includes("volleyball")
            ? "Sets won"
            : isCricketSport(winnerTarget)
              ? "Runs"
              : "Score"
        }
        onClose={() => setWinnerTarget(null)}
        onSuccess={applyUpdatedEvent}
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
