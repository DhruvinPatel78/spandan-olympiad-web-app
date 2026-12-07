import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import AccessTimeOutlinedIcon from "@mui/icons-material/AccessTimeOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import SportsScoreOutlinedIcon from "@mui/icons-material/SportsScoreOutlined";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import PublicShell from "../../Component/layout/PublicShell";
import { listPublicEvents } from "../../util/publicEventApi";
import {
  isCricketSport,
  teamScoreLine,
} from "../../util/cricketHelpers";
import toPascalCase from "../../util/toPascalCase";

const STATUS_FILTERS = [
  { id: "", label: "All" },
  { id: "live", label: "Live" },
  { id: "upcoming", label: "Upcoming" },
  { id: "ended", label: "Ended" },
];

const STATUS_STYLES = {
  Upcoming: "bg-primary-soft text-primary",
  Live: "bg-green-50 text-green-700",
  Ended: "bg-gray-100 text-gray-600",
};

const teamName = (team) => {
  if (!team) return "—";
  if (typeof team === "object") return team.teamName || "—";
  return String(team);
};

const teamId = (team) =>
  team && typeof team === "object"
    ? String(team.id || team._id || "")
    : String(team || "");

const eventStatus = (event) => {
  if (event?.eventEnd) return "Ended";
  if (event?.eventStarted) return "Live";
  return "Upcoming";
};

const parseDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const formatDay = (date) =>
  date
    ? date.toLocaleDateString(undefined, {
        weekday: "short",
        day: "numeric",
        month: "short",
      })
    : "—";

const formatTime = (date) =>
  date
    ? date
        .toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
        })
        .replace(/[\u00a0\u202f]/g, " ")
    : "—";

const scoreValue = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? String(n) : "0";
};

const sortByStartDateTime = (events = []) =>
  [...events].sort((a, b) => {
    const ta = parseDate(a?.eventStartDateTime)?.getTime() ?? Number.POSITIVE_INFINITY;
    const tb = parseDate(b?.eventStartDateTime)?.getTime() ?? Number.POSITIVE_INFINITY;
    if (ta !== tb) return ta - tb;
    return String(a?.id || a?._id || "").localeCompare(
      String(b?.id || b?._id || ""),
    );
  });

const PublicEventCard = ({ event, onOpen }) => {
  const status = eventStatus(event);
  const start = parseDate(event?.eventStartDateTime);
  const sportName =
    typeof event?.sport === "object" ? event.sport?.sportName : event?.sport;
  const winnerId = event?.eventEnd ? teamId(event?.winningTeam) : "";
  const showScore = Boolean(event?.eventStarted || event?.eventEnd);
  const cricket = isCricketSport(event);
  const t1Line = cricket ? teamScoreLine(event, event?.team1) : null;
  const t2Line = cricket ? teamScoreLine(event, event?.team2) : null;
  const isWinner = (team) => Boolean(winnerId) && teamId(team) === winnerId;

  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full max-w-full min-w-0 overflow-hidden rounded-2xl border border-line bg-white p-3.5 text-left shadow-card transition-colors hover:border-primary/40 active:bg-primary-soft/30"
    >
      <div className="flex items-start gap-2">
        <h2 className="min-w-0 flex-1 break-words text-[16px] font-semibold leading-tight text-ink md:text-[17px]">
          {event?.eventName || "Event"}
        </h2>
        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_STYLES[status]}`}
        >
          {status}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-ink">
        <span className="inline-flex items-center gap-1.5">
          <CalendarMonthOutlinedIcon
            sx={{ fontSize: 16 }}
            className="text-ink-muted"
          />
          {formatDay(start)}
        </span>
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <AccessTimeOutlinedIcon
            sx={{ fontSize: 16 }}
            className="text-ink-muted"
          />
          {formatTime(start)}
        </span>
      </div>

      <div className="mt-3 rounded-xl bg-surface-muted px-3 py-3">
        {cricket && showScore ? (
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-3">
              <p
                className={`min-w-0 flex-1 break-words text-[14px] font-semibold leading-snug ${
                  isWinner(event?.team1) ? "text-green-700" : "text-ink"
                }`}
              >
                {teamName(event?.team1)}
                {isWinner(event?.team1) ? (
                  <EmojiEventsIcon
                    titleAccess="Winner"
                    sx={{ fontSize: 16, ml: 0.5, verticalAlign: "-3px" }}
                    className="text-amber-500"
                  />
                ) : null}
              </p>
              <div className="shrink-0 text-right">
                <p
                  className={`font-display text-xl font-bold tabular-nums leading-none ${
                    isWinner(event?.team1) ? "text-green-700" : "text-primary"
                  }`}
                >
                  {t1Line?.display || scoreValue(event?.team1Score)}
                </p>
                {t1Line?.overs ? (
                  <p className="mt-0.5 text-[11px] text-ink-muted">
                    ({t1Line.overs} ov)
                  </p>
                ) : null}
              </div>
            </div>
            <div className="flex items-start justify-between gap-3">
              <p
                className={`min-w-0 flex-1 break-words text-[14px] font-semibold leading-snug ${
                  isWinner(event?.team2) ? "text-green-700" : "text-ink"
                }`}
              >
                {teamName(event?.team2)}
                {isWinner(event?.team2) ? (
                  <EmojiEventsIcon
                    titleAccess="Winner"
                    sx={{ fontSize: 16, ml: 0.5, verticalAlign: "-3px" }}
                    className="text-amber-500"
                  />
                ) : null}
              </p>
              <div className="shrink-0 text-right">
                <p
                  className={`font-display text-xl font-bold tabular-nums leading-none ${
                    isWinner(event?.team2) ? "text-green-700" : "text-primary"
                  }`}
                >
                  {t2Line?.display || scoreValue(event?.team2Score)}
                </p>
                {t2Line?.overs ? (
                  <p className="mt-0.5 text-[11px] text-ink-muted">
                    ({t2Line.overs} ov)
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="break-words text-[14px] font-semibold leading-snug text-ink">
                {teamName(event?.team1)}
                {isWinner(event?.team1) ? (
                  <EmojiEventsIcon
                    titleAccess="Winner"
                    sx={{ fontSize: 16, ml: 0.5, verticalAlign: "-3px" }}
                    className="text-amber-500"
                  />
                ) : null}
              </p>
            </div>
            {showScore ? (
              <p className="shrink-0 text-center font-display text-2xl font-bold tabular-nums text-primary">
                {scoreValue(event?.team1Score)}
                <span className="mx-1.5 text-base font-semibold text-ink-muted">
                  –
                </span>
                {scoreValue(event?.team2Score)}
              </p>
            ) : (
              <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-primary shadow-sm">
                VS
              </span>
            )}
            <div className="min-w-0 flex-1 text-right">
              <p className="break-words text-[14px] font-semibold leading-snug text-ink">
                {isWinner(event?.team2) ? (
                  <EmojiEventsIcon
                    titleAccess="Winner"
                    sx={{ fontSize: 16, mr: 0.5, verticalAlign: "-3px" }}
                    className="text-amber-500"
                  />
                ) : null}
                {teamName(event?.team2)}
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-ink-muted">
        <span className="inline-flex items-center gap-1">
          <SportsScoreOutlinedIcon sx={{ fontSize: 14 }} />
          {sportName || "—"}
        </span>
        <span className="inline-flex items-center gap-1">
          <PlaceOutlinedIcon sx={{ fontSize: 14 }} />
          {event?.eventGround || "—"}
        </span>
        <span>{toPascalCase(event?.eventType) || "—"}</span>
      </div>
    </button>
  );
};

export default function PublicEventsList() {
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [appliedQ, setAppliedQ] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setAppliedQ(q.trim()), 300);
    return () => clearTimeout(timer);
  }, [q]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await listPublicEvents({
        page: 1,
        limit: 100,
        status: status || undefined,
        q: appliedQ || undefined,
      });
      setRows(
        sortByStartDateTime(Array.isArray(data?.data) ? data.data : []),
      );
    } catch (err) {
      setError(err.response?.data?.message || "Could not load events.");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [status, appliedQ]);

  useEffect(() => {
    load();
  }, [load]);

  // Refresh live board periodically so scores stay current on the list too.
  useEffect(() => {
    if (status && status !== "live" && status !== "") return undefined;
    const timer = setInterval(() => {
      listPublicEvents({
        page: 1,
        limit: 100,
        status: status || undefined,
        q: appliedQ || undefined,
      })
        .then((data) => {
          setRows(
            sortByStartDateTime(Array.isArray(data?.data) ? data.data : []),
          );
        })
        .catch(() => {});
    }, 15000);
    return () => clearInterval(timer);
  }, [status, appliedQ]);

  return (
    <PublicShell>
      <div className="mb-5">
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink md:text-3xl">
          Events
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Tap a match to view the live score, teams, and players.
        </p>
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map((item) => {
            const active = status === item.id;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => setStatus(item.id)}
                className={`rounded-full px-3 py-1.5 text-[12.5px] font-semibold transition-colors ${
                  active
                    ? "bg-primary text-white"
                    : "border border-line bg-white text-ink-muted hover:border-primary/40 hover:text-primary"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search events or grounds"
          className="h-10 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-primary sm:max-w-xs"
        />
      </div>

      {error ? <p className="mb-3 text-sm text-error">{error}</p> : null}

      {loading && !rows.length ? (
        <p className="py-16 text-center text-sm text-ink-muted">
          Loading events…
        </p>
      ) : null}

      {!loading && !rows.length ? (
        <p className="py-16 text-center text-sm text-ink-muted">
          No events to show right now.
        </p>
      ) : null}

      <div className="grid gap-3 md:grid-cols-2">
        {rows.map((event) => (
          <PublicEventCard
            key={event.id}
            event={event}
            onOpen={() => navigate(`/events/${event.id}`)}
          />
        ))}
      </div>
    </PublicShell>
  );
}
