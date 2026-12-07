import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  IconButton,
  Menu,
  MenuItem,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import RemoveRoundedIcon from "@mui/icons-material/RemoveRounded";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import SportsScoreOutlinedIcon from "@mui/icons-material/SportsScoreOutlined";
import { PageShell } from "../../Component/layout";
import {
  Button,
  Card,
  ConfirmModal,
  CustomInput,
  EventWinnerModal,
  PageHeader,
} from "../../Component/UI";
import {
  endEventSet,
  ensureEventSets,
  getEvent,
  resetEventSets,
  startEventSet,
  updateEventScore,
} from "../../util/eventApi";
import { isCricketSport, teamScoreLine } from "../../util/cricketHelpers";
import toPascalCase from "../../util/toPascalCase";
import CricketScoreBoard from "./cricket/CricketScoreBoard";

const teamLabel = (team) => {
  if (!team) return "—";
  if (typeof team === "object") return team.teamName || "—";
  return String(team);
};

const toScore = (value) => {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.trunc(n) : 0;
};

const parseScoreInput = (value) => {
  if (value === "" || value == null) return null;
  const n = Number(value);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0) return NaN;
  return n;
};

const sportNameOf = (event) => {
  const sport = event?.sport;
  if (!sport) return "";
  if (typeof sport === "object") return String(sport.sportName || "");
  return String(sport);
};

const isKabaddiSport = (event) => {
  const name = sportNameOf(event).trim().toLowerCase();
  return (
    name.includes("kabaddi") ||
    name.includes("kabbadi") ||
    name.includes("kabadi")
  );
};

const isVolleyballSport = (event) => {
  const name = sportNameOf(event).trim().toLowerCase();
  return name.includes("volleyball") || name.includes("volley ball");
};

const formatWhen = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const time = date
    .toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
    .replace(/[\u00a0\u202f]/g, " ");
  return `${date.toLocaleDateString()}, ${time}`;
};

const ScoreHeader = ({
  status,
  title,
  event,
  menuItems = [],
  onClose,
}) => {
  const [menuAnchor, setMenuAnchor] = useState(null);
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-primary">
          {status}
        </p>
        <h1 className="mt-1 break-words font-display text-xl font-bold text-ink md:text-2xl">
          {title}
        </h1>
        <p className="mt-2 text-sm text-ink">
          <span className="font-semibold text-ink-muted">Team 1:</span>{" "}
          {teamLabel(event?.team1)}
        </p>
        <p className="text-sm text-ink">
          <span className="font-semibold text-ink-muted">Team 2:</span>{" "}
          {teamLabel(event?.team2)}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {menuItems.length ? (
          <>
            <IconButton
              aria-label="Score options"
              onClick={(e) => setMenuAnchor(e.currentTarget)}
              className="!text-primary"
            >
              <MoreVertIcon />
            </IconButton>
            <Menu
              anchorEl={menuAnchor}
              open={Boolean(menuAnchor)}
              onClose={() => setMenuAnchor(null)}
              anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
              transformOrigin={{ vertical: "top", horizontal: "right" }}
              sx={{
                mt: 1,
                "& .MuiPaper-root": {
                  borderRadius: "10px",
                  boxShadow: "0 8px 24px rgba(107, 26, 120, 0.12)",
                  minWidth: 200,
                  border: "1px solid #e8dde9",
                },
              }}
            >
              {menuItems.map((item) => (
                <MenuItem
                  key={item.label}
                  disabled={item.disabled}
                  onClick={() => {
                    setMenuAnchor(null);
                    item.onClick?.();
                  }}
                  sx={{ minHeight: 44, py: 1.25 }}
                >
                  <Typography className="!text-sm !font-semibold !text-primary">
                    {item.label}
                  </Typography>
                </MenuItem>
              ))}
            </Menu>
          </>
        ) : null}
        <IconButton
          aria-label="Close"
          onClick={onClose}
          className="!text-primary"
        >
          <CloseRoundedIcon />
        </IconButton>
      </div>
    </div>
  );
};

const TeamScoreColumn = ({
  title,
  teamName,
  score,
  disabled,
  onMinus,
  onPlus,
}) => (
  <div className="flex min-w-0 flex-1 flex-col gap-2">
    <div className="text-center">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
        {title}
      </p>
      <p className="mt-0.5 break-words text-[13px] font-semibold leading-snug text-ink md:text-sm">
        {teamName}
      </p>
    </div>
    <div className="flex min-h-[88px] items-center justify-center rounded-xl border border-line bg-white shadow-card md:min-h-[104px]">
      <p className="font-display text-4xl font-bold tabular-nums tracking-tight text-ink md:text-5xl">
        {score}
      </p>
    </div>
    <div className="grid grid-cols-1 gap-1.5">
      <button
        type="button"
        disabled={disabled || score <= 0}
        onClick={onMinus}
        aria-label={`Decrease ${teamName} score`}
        className="inline-flex h-11 items-center justify-center rounded-xl bg-error text-white transition enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
      >
        <RemoveRoundedIcon sx={{ fontSize: 24 }} />
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={onPlus}
        aria-label={`Increase ${teamName} score`}
        className="inline-flex h-11 items-center justify-center rounded-xl bg-success text-white transition enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
      >
        <AddRoundedIcon sx={{ fontSize: 24 }} />
      </button>
    </div>
  </div>
);

const TapScoreBoard = ({
  event,
  heading,
  status,
  team1Score,
  team2Score,
  disabled,
  error,
  endLabel,
  startLabel,
  startDisabled = true,
  endDisabled = false,
  menuItems,
  onAdjust,
  onStart,
  onEnd,
  onClose,
}) => (
  <div className="mx-auto flex w-full max-w-3xl flex-col">
    <ScoreHeader
      status={status}
      title={heading}
      event={event}
      menuItems={menuItems}
      onClose={onClose}
    />

    <div className="mt-4 flex flex-col">
      <p className="mb-3 text-center text-base font-bold text-ink">Score</p>
      {error ? <p className="mb-2 text-center text-sm text-error">{error}</p> : null}
      <div className="grid grid-cols-2 gap-2.5 md:gap-4">
        <TeamScoreColumn
          title="Team 1"
          teamName={teamLabel(event?.team1)}
          score={team1Score}
          disabled={disabled}
          onMinus={() => onAdjust("team1", -1)}
          onPlus={() => onAdjust("team1", 1)}
        />
        <TeamScoreColumn
          title="Team 2"
          teamName={teamLabel(event?.team2)}
          score={team2Score}
          disabled={disabled}
          onMinus={() => onAdjust("team2", -1)}
          onPlus={() => onAdjust("team2", 1)}
        />
      </div>
    </div>

    <div className="sticky bottom-0 -mx-4 mt-4 border-t border-line bg-surface-muted/95 px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2.5 backdrop-blur md:-mx-6 md:px-6">
      {startLabel && !startDisabled ? (
        <button
          type="button"
          onClick={onStart}
          className="flex h-11 w-full items-center justify-center rounded-xl bg-success text-sm font-semibold text-white shadow-card transition enabled:active:scale-[0.99]"
        >
          {startLabel}
        </button>
      ) : (
        <button
          type="button"
          disabled={endDisabled || disabled}
          onClick={onEnd}
          className="flex h-11 w-full items-center justify-center rounded-xl bg-error text-sm font-semibold text-white shadow-card transition enabled:active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {endLabel}
        </button>
      )}
    </div>
  </div>
);

const VolleyballSetsOverview = ({
  event,
  live,
  error,
  onOpenSet,
  onMatchOver,
  onResetMatch,
  onClose,
}) => {
  const sets = Array.isArray(event?.sets) ? event.sets : [];
  const status = event?.eventEnd
    ? "Ended"
    : event?.eventStarted
      ? "Live"
      : "Not started";

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col">
      <ScoreHeader
        status={status}
        title={event?.eventName || "Volleyball"}
        event={event}
        menuItems={[
          {
            label: "Reset match scores",
            disabled: !live,
            onClick: onResetMatch,
          },
        ]}
        onClose={onClose}
      />

      <div className="mt-4 flex flex-col gap-2.5">
        {error ? <p className="text-sm text-error">{error}</p> : null}

        <p className="text-center text-sm font-semibold text-ink-muted">
          Sets won:{" "}
          <span className="tabular-nums text-primary">
            {toScore(event?.team1Score)} – {toScore(event?.team2Score)}
          </span>
        </p>

        {sets.map((set, index) => {
          const setStatus = set?.ended
            ? "Ended"
            : set?.started
              ? "In progress"
              : "Not started";
          const winnerId = set?.ended
            ? String(
                typeof set.winningTeam === "object"
                  ? set.winningTeam?.id || set.winningTeam?._id || ""
                  : set.winningTeam || "",
              )
            : "";
          const team1Id = String(
            typeof event?.team1 === "object"
              ? event.team1?.id || event.team1?._id || ""
              : event?.team1 || "",
          );
          const team2Id = String(
            typeof event?.team2 === "object"
              ? event.team2?.id || event.team2?._id || ""
              : event?.team2 || "",
          );
          const team1Won = Boolean(winnerId) && winnerId === team1Id;
          const team2Won = Boolean(winnerId) && winnerId === team2Id;
          // Legacy ended sets without winningTeam: green highlight by point lead.
          const team1Lead =
            set?.ended &&
            !winnerId &&
            toScore(set?.team1Score) > toScore(set?.team2Score);
          const team2Lead =
            set?.ended &&
            !winnerId &&
            toScore(set?.team2Score) > toScore(set?.team1Score);
          const team1Green = team1Won || team1Lead;
          const team2Green = team2Won || team2Lead;

          return (
            <button
              key={`set-${index}`}
              type="button"
              disabled={!live || Boolean(set?.ended)}
              onClick={() => onOpenSet(index)}
              className={`flex min-h-[64px] overflow-hidden rounded-xl border bg-white text-left shadow-card transition enabled:active:scale-[0.995] disabled:opacity-80 ${
                set?.ended
                  ? "border-line"
                  : "border-line hover:border-primary/40"
              }`}
            >
              <div className="flex w-12 shrink-0 flex-col items-center justify-center bg-ink px-1 text-center text-white md:w-14">
                <span className="text-[9px] font-semibold uppercase tracking-wider opacity-80">
                  Set
                </span>
                <span className="text-base font-bold">{index + 1}</span>
              </div>
              <div className="grid min-w-0 flex-1 grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-2">
                <div className="min-w-0 text-center">
                  <p
                    className={`truncate text-[11px] font-semibold ${
                      team1Green ? "text-green-700" : "text-ink-muted"
                    }`}
                  >
                    Team 1
                  </p>
                  <p
                    className={`font-display text-xl font-bold tabular-nums ${
                      team1Green ? "text-green-700" : "text-ink"
                    }`}
                  >
                    {toScore(set?.team1Score)}
                  </p>
                </div>
                <span className="text-[11px] font-bold tracking-wider text-primary">
                  VS
                </span>
                <div className="min-w-0 text-center">
                  <p
                    className={`truncate text-[11px] font-semibold ${
                      team2Green ? "text-green-700" : "text-ink-muted"
                    }`}
                  >
                    Team 2
                  </p>
                  <p
                    className={`font-display text-xl font-bold tabular-nums ${
                      team2Green ? "text-green-700" : "text-ink"
                    }`}
                  >
                    {toScore(set?.team2Score)}
                  </p>
                </div>
              </div>
              <div className="flex w-16 shrink-0 items-center justify-center border-l border-line px-1">
                <span
                  className={`text-center text-[9px] font-semibold uppercase leading-tight ${
                    set?.ended
                      ? "text-ink-muted"
                      : set?.started
                        ? "text-green-700"
                        : "text-primary"
                  }`}
                >
                  {setStatus}
                </span>
              </div>
            </button>
          );
        })}

        <p
          className={`mt-1 text-center text-sm font-semibold ${
            live ? "text-green-700" : "text-ink-muted"
          }`}
        >
          {event?.eventEnd
            ? "Match ended"
            : live
              ? "Match in progress…"
              : "Match not started"}
        </p>
      </div>

      <div className="sticky bottom-0 -mx-4 mt-4 border-t border-line bg-surface-muted/95 px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2.5 backdrop-blur md:-mx-6 md:px-6">
        <button
          type="button"
          disabled={!live}
          onClick={onMatchOver}
          className="flex h-11 w-full items-center justify-center rounded-xl bg-error text-sm font-semibold text-white shadow-card transition enabled:active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
        >
          End Match
        </button>
      </div>
    </div>
  );
};

const GenericScoreForm = ({
  event,
  team1Score,
  team2Score,
  setTeam1Score,
  setTeam2Score,
  canSave,
  submitting,
  error,
  onSave,
  onBack,
}) => {
  const sportName = sportNameOf(event);
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Card>
        <p className="text-[15px] font-semibold text-ink">{event.eventName}</p>
        <p className="mt-1 text-sm text-ink-muted">
          {[formatWhen(event.eventStartDateTime), sportName, event.eventGround]
            .filter(Boolean)
            .join(" · ") || "—"}
        </p>
        <p className="mt-2 text-sm text-ink">
          <span className="font-semibold">{teamLabel(event.team1)}</span>
          <span className="mx-2 text-ink-muted">vs</span>
          <span className="font-semibold">{teamLabel(event.team2)}</span>
        </p>
        <p className="mt-1 text-[12.5px] text-ink-muted">
          Type: {toPascalCase(event.eventType) || "—"}
          {event.eventEnd
            ? " · Ended"
            : event.eventStarted
              ? " · Live"
              : " · Not started"}
        </p>
      </Card>

      <Card>
        {error ? <p className="mb-3 text-sm text-error">{error}</p> : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <CustomInput
            label={teamLabel(event.team1)}
            name="team1Score"
            type="number"
            value={team1Score}
            onChange={(e) => setTeam1Score(e.target.value)}
            min={0}
            disabled={!canSave && !submitting}
          />
          <CustomInput
            label={teamLabel(event.team2)}
            name="team2Score"
            type="number"
            value={team2Score}
            onChange={(e) => setTeam2Score(e.target.value)}
            min={0}
            disabled={!canSave && !submitting}
          />
        </div>
        <div className="mt-2 flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onBack} disabled={submitting}>
            Cancel
          </Button>
          <Button
            onClick={onSave}
            disabled={!canSave}
            icon={<SportsScoreOutlinedIcon fontSize="small" />}
          >
            {submitting ? "Saving…" : "Save score"}
          </Button>
        </div>
      </Card>
    </div>
  );
};

const EventScorePage = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [team1Score, setTeam1Score] = useState(0);
  const [team2Score, setTeam2Score] = useState(0);
  const [formTeam1, setFormTeam1] = useState("0");
  const [formTeam2, setFormTeam2] = useState("0");
  const [activeSetIndex, setActiveSetIndex] = useState(null);
  const [confirmEndGame, setConfirmEndGame] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmResetMatch, setConfirmResetMatch] = useState(false);
  const [pickWinner, setPickWinner] = useState(false);
  const [pickSetWinner, setPickSetWinner] = useState(false);
  const scoreRef = useRef({ team1: 0, team2: 0 });
  const lastSavedRef = useRef({ team1: 0, team2: 0 });
  const requestSeq = useRef(0);

  const applyEvent = (data) => {
    setEvent(data);
    return data;
  };

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        let data = await getEvent(id);
        if (cancelled) return;
        if (
          isVolleyballSport(data) &&
          data?.eventStarted &&
          !data?.eventEnd &&
          (!Array.isArray(data.sets) || data.sets.length !== 3)
        ) {
          const ensured = await ensureEventSets(id);
          data = ensured?.data || data;
        }
        if (cancelled) return;
        applyEvent(data);
        const s1 = toScore(data?.team1Score);
        const s2 = toScore(data?.team2Score);
        setTeam1Score(s1);
        setTeam2Score(s2);
        setFormTeam1(String(s1));
        setFormTeam2(String(s2));
        scoreRef.current = { team1: s1, team2: s2 };
        lastSavedRef.current = { team1: s1, team2: s2 };
        if (!data?.eventStarted || data?.eventEnd) {
          setError(
            data?.eventEnd
              ? "This event has ended. Scores are locked."
              : "Start the event before updating the score.",
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || "Could not load event.");
          setEvent(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const live = Boolean(event?.eventStarted && !event?.eventEnd);
  const kabaddi = isKabaddiSport(event);
  const volleyball = isVolleyballSport(event);
  const cricket = isCricketSport(event);

  const loadSetScores = (data, setIndex) => {
    const set = Array.isArray(data?.sets) ? data.sets[setIndex] : null;
    const s1 = toScore(set?.team1Score);
    const s2 = toScore(set?.team2Score);
    setTeam1Score(s1);
    setTeam2Score(s2);
    scoreRef.current = { team1: s1, team2: s2 };
    lastSavedRef.current = { team1: s1, team2: s2 };
  };

  const persistScore = async (
    next1,
    next2,
    { markBusy = false, setIndex } = {},
  ) => {
    if (!event?.id) return false;
    const seq = ++requestSeq.current;
    if (markBusy) setBusy(true);
    setError("");
    try {
      const res = await updateEventScore(event.id, {
        team1Score: next1,
        team2Score: next2,
        setIndex,
      });
      if (seq !== requestSeq.current) return true;
      const updated = res?.data;
      if (updated) {
        applyEvent(updated);
        if (setIndex === undefined || setIndex === null) {
          const s1 = toScore(updated.team1Score);
          const s2 = toScore(updated.team2Score);
          setTeam1Score(s1);
          setTeam2Score(s2);
          scoreRef.current = { team1: s1, team2: s2 };
          lastSavedRef.current = { team1: s1, team2: s2 };
        } else {
          loadSetScores(updated, setIndex);
        }
      } else {
        lastSavedRef.current = { team1: next1, team2: next2 };
      }
      return true;
    } catch (err) {
      if (seq !== requestSeq.current) return false;
      setTeam1Score(lastSavedRef.current.team1);
      setTeam2Score(lastSavedRef.current.team2);
      scoreRef.current = { ...lastSavedRef.current };
      setError(err.response?.data?.message || "Could not update score.");
      return false;
    } finally {
      if (markBusy && seq === requestSeq.current) setBusy(false);
    }
  };

  const handleAdjust = (side, delta) => {
    if (!live) return;
    if (volleyball && activeSetIndex !== null) {
      const set = event?.sets?.[activeSetIndex];
      if (!set?.started || set?.ended) return;
    }
    const current1 = scoreRef.current.team1;
    const current2 = scoreRef.current.team2;
    const next1 = side === "team1" ? Math.max(0, current1 + delta) : current1;
    const next2 = side === "team2" ? Math.max(0, current2 + delta) : current2;
    if (next1 === current1 && next2 === current2) return;
    scoreRef.current = { team1: next1, team2: next2 };
    setTeam1Score(next1);
    setTeam2Score(next2);
    persistScore(next1, next2, {
      setIndex: volleyball ? activeSetIndex : undefined,
    });
  };

  const handleOpenSet = async (index) => {
    if (!live || !event?.id) return;
    setError("");
    setBusy(true);
    try {
      let data = event;
      if (!Array.isArray(event.sets) || event.sets.length !== 3) {
        const ensured = await ensureEventSets(event.id);
        data = ensured?.data || event;
        applyEvent(data);
      }
      const set = data?.sets?.[index];
      if (set?.ended) {
        setError("This set has already ended.");
        return;
      }
      loadSetScores(data, index);
      setActiveSetIndex(index);
    } catch (err) {
      setError(err.response?.data?.message || "Could not open set.");
    } finally {
      setBusy(false);
    }
  };

  const handleStartSet = async () => {
    if (activeSetIndex === null || !event?.id || !live) return;
    setBusy(true);
    setError("");
    try {
      const res = await startEventSet(event.id, activeSetIndex);
      const data = res?.data || event;
      applyEvent(data);
      loadSetScores(data, activeSetIndex);
    } catch (err) {
      setError(err.response?.data?.message || "Could not start set.");
    } finally {
      setBusy(false);
    }
  };

  const handleSelectSetWinner = async (winnerId) => {
    if (activeSetIndex === null || !event?.id) return;
    const res = await endEventSet(event.id, activeSetIndex, winnerId);
    applyEvent(res?.data || event);
    setActiveSetIndex(null);
  };

  const handleResetSetConfirm = async () => {
    setConfirmReset(false);
    scoreRef.current = { team1: 0, team2: 0 };
    setTeam1Score(0);
    setTeam2Score(0);
    await persistScore(0, 0, {
      markBusy: true,
      setIndex: volleyball ? activeSetIndex : undefined,
    });
  };

  const handleResetMatchConfirm = async () => {
    if (!event?.id) return;
    setConfirmResetMatch(false);
    setBusy(true);
    setError("");
    try {
      const res = await resetEventSets(event.id);
      applyEvent(res?.data || event);
      setActiveSetIndex(null);
    } catch (err) {
      setError(err.response?.data?.message || "Could not reset match scores.");
    } finally {
      setBusy(false);
    }
  };

  const handleFormSave = async () => {
    if (!event?.id || !live) return;
    const s1 = parseScoreInput(formTeam1);
    const s2 = parseScoreInput(formTeam2);
    if (s1 === null || s2 === null) {
      setError("Enter both scores.");
      return;
    }
    if (Number.isNaN(s1) || Number.isNaN(s2)) {
      setError("Scores must be whole numbers 0 or greater.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await updateEventScore(event.id, { team1Score: s1, team2Score: s2 });
      navigate("/events");
    } catch (err) {
      setError(err.response?.data?.message || "Could not update score.");
    } finally {
      setBusy(false);
    }
  };

  const matchStatus = event?.eventEnd
    ? "Ended"
    : event?.eventStarted
      ? "Live"
      : "Not started";

  const winnerEvent = (() => {
    if (!event) return event;
    if (volleyball || cricket) {
      // Prefer persisted match totals (sets won / innings runs), not tap-board state.
      const t1 = cricket
        ? teamScoreLine(event, event.team1)?.runs
        : event.team1Score;
      const t2 = cricket
        ? teamScoreLine(event, event.team2)?.runs
        : event.team2Score;
      return {
        ...event,
        team1Score: toScore(t1 ?? event.team1Score),
        team2Score: toScore(t2 ?? event.team2Score),
      };
    }
    return { ...event, team1Score, team2Score };
  })();

  return (
    <PageShell dense={kabaddi || volleyball || cricket}>
      {!kabaddi && !volleyball && !cricket ? (
        <PageHeader
          title="Update score"
          description={event?.eventName || "Live match score"}
          actions={
            <Button
              variant="secondary"
              icon={<ArrowBackIcon fontSize="small" />}
              onClick={() => navigate("/events")}
            >
              Back to events
            </Button>
          }
        />
      ) : null}

      {loading ? (
        <p className="text-sm text-ink-muted">Loading event…</p>
      ) : null}

      {!loading && !event ? (
        <Card>
          <p className="text-sm text-error">{error || "Event not found."}</p>
        </Card>
      ) : null}

      {event && kabaddi ? (
        <TapScoreBoard
          event={event}
          heading={event.eventName || "Kabaddi"}
          status={matchStatus}
          team1Score={team1Score}
          team2Score={team2Score}
          disabled={!live}
          error={error}
          endLabel="End Game"
          endDisabled={!live}
          menuItems={[
            {
              label: "Reset game score",
              disabled: !live,
              onClick: () => setConfirmReset(true),
            },
          ]}
          onAdjust={handleAdjust}
          onEnd={() => setConfirmEndGame(true)}
          onClose={() => navigate("/events")}
        />
      ) : null}

      {event && volleyball && activeSetIndex === null ? (
        <VolleyballSetsOverview
          event={event}
          live={live}
          error={error}
          onOpenSet={handleOpenSet}
          onMatchOver={() => setConfirmEndGame(true)}
          onResetMatch={() => setConfirmResetMatch(true)}
          onClose={() => navigate("/events")}
        />
      ) : null}

      {event && volleyball && activeSetIndex !== null ? (
        <TapScoreBoard
          event={event}
          heading={`Set ${activeSetIndex + 1}`}
          status={
            event?.sets?.[activeSetIndex]?.ended
              ? "Set ended"
              : event?.sets?.[activeSetIndex]?.started
                ? "Set in progress"
                : "Set not started"
          }
          team1Score={team1Score}
          team2Score={team2Score}
          disabled={
            !live ||
            !event?.sets?.[activeSetIndex]?.started ||
            Boolean(event?.sets?.[activeSetIndex]?.ended)
          }
          error={error}
          startLabel="Start Set"
          endLabel="End Set"
          startDisabled={
            !live ||
            busy ||
            Boolean(event?.sets?.[activeSetIndex]?.started) ||
            Boolean(event?.sets?.[activeSetIndex]?.ended)
          }
          endDisabled={
            !live ||
            busy ||
            !event?.sets?.[activeSetIndex]?.started ||
            Boolean(event?.sets?.[activeSetIndex]?.ended)
          }
          menuItems={[
            {
              label: "Reset set score",
              disabled:
                !live ||
                !event?.sets?.[activeSetIndex]?.started ||
                Boolean(event?.sets?.[activeSetIndex]?.ended),
              onClick: () => setConfirmReset(true),
            },
            {
              label: "Back to sets",
              onClick: () => setActiveSetIndex(null),
            },
          ]}
          onAdjust={handleAdjust}
          onStart={handleStartSet}
          onEnd={() => setPickSetWinner(true)}
          onClose={() => setActiveSetIndex(null)}
        />
      ) : null}

      {event && cricket ? (
        <CricketScoreBoard
          event={event}
          live={live}
          error={error}
          onEventUpdate={(updated) => {
            applyEvent(updated);
          }}
          onEndMatch={() => setConfirmEndGame(true)}
          onClose={() => navigate("/events")}
        />
      ) : null}

      {event && !kabaddi && !volleyball && !cricket ? (
        <GenericScoreForm
          event={event}
          team1Score={formTeam1}
          team2Score={formTeam2}
          setTeam1Score={setFormTeam1}
          setTeam2Score={setFormTeam2}
          canSave={live && !busy}
          submitting={busy}
          error={error}
          onSave={handleFormSave}
          onBack={() => navigate("/events")}
        />
      ) : null}

      <ConfirmModal
        open={confirmEndGame}
        title={volleyball || cricket ? "End match?" : "End game?"}
        description={
          cricket
            ? `End "${event?.eventName || "this match"}"? Next you will choose the winning team and Man of the Match.`
            : kabaddi || volleyball
              ? `End "${event?.eventName || "this match"}"? Next you will choose the winning team (Man of the Match is optional).`
              : `End "${event?.eventName || "this match"}"? Next you will choose the winning team.`
        }
        confirmText={volleyball || cricket ? "Yes, end match" : "Yes, end game"}
        confirmVariant="danger"
        onClose={() => setConfirmEndGame(false)}
        onConfirm={() => {
          setConfirmEndGame(false);
          setPickWinner(true);
        }}
      />

      <ConfirmModal
        open={confirmReset}
        title={volleyball ? "Reset set score?" : "Reset game score?"}
        description={
          volleyball
            ? "This will set both team scores for this set back to 0."
            : "This will set both team scores back to 0. You can keep scoring after that."
        }
        confirmText="Reset score"
        confirmVariant="danger"
        onClose={() => setConfirmReset(false)}
        onConfirm={handleResetSetConfirm}
      />

      <ConfirmModal
        open={confirmResetMatch}
        title="Reset match scores?"
        description="This will clear all set scores and sets won. You can start scoring again from Set 1."
        confirmText="Reset match"
        confirmVariant="danger"
        onClose={() => setConfirmResetMatch(false)}
        onConfirm={handleResetMatchConfirm}
      />

      <EventWinnerModal
        open={pickWinner}
        event={winnerEvent}
        scoreLabel={
          volleyball ? "Sets won" : cricket ? "Runs" : "Score"
        }
        showManOfTheMatch={kabaddi || volleyball || cricket}
        requireManOfTheMatch={cricket}
        onClose={() => setPickWinner(false)}
        onSuccess={() => navigate("/events")}
      />

      <EventWinnerModal
        open={pickSetWinner}
        event={{
          id: event?.id,
          eventName: event?.eventName,
          team1: event?.team1,
          team2: event?.team2,
          team1Score,
          team2Score,
        }}
        title={`Set ${(activeSetIndex ?? 0) + 1} winner`}
        subtitle={
          <>
            Set score:{" "}
            <span className="font-semibold text-ink">
              {team1Score} – {team2Score}
            </span>
          </>
        }
        confirmText="End set"
        onClose={() => setPickSetWinner(false)}
        onSelectWinner={handleSelectSetWinner}
      />
    </PageShell>
  );
};

export default EventScorePage;
