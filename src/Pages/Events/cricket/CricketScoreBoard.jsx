import { useMemo, useState } from "react";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import { IconButton } from "@mui/material";
import { Button, CustomSelect, PlayerAvatar } from "../../../Component/UI";
import {
  cricketEndInnings,
  cricketOpenInnings,
  cricketRecordBall,
  cricketSetPlayers,
  cricketToss,
  cricketUndoBall,
} from "../../../util/eventApi";
import {
  WICKET_OPTIONS,
  ballShort,
  findPlayer,
  formatOverBall,
  idOf,
  inningsSummary,
  needsFielder,
  playerLabel,
  teamPlayers,
} from "../../../util/cricketHelpers";

const teamLabel = (team) => {
  if (!team) return "—";
  if (typeof team === "object") return team.teamName || "—";
  return String(team);
};

const playerOptions = (players, excludeIds = []) => {
  const exclude = new Set(
    excludeIds.map((id) => String(idOf(id) || "").trim()).filter(Boolean),
  );
  return players
    .map((p) => {
      const value = String(idOf(p) || "").trim();
      const label = playerLabel(p);
      if (!value) return null;
      // Never surface a bare id as the visible label.
      const safeLabel =
        label && label !== "—" && label !== value ? label : playerLabel(p);
      return { value, label: safeLabel || "Player" };
    })
    .filter(Boolean)
    .filter((opt) => !exclude.has(opt.value));
};

const PadButton = ({ children, onClick, disabled, tone = "default" }) => {
  const tones = {
    default: "border-line bg-white text-ink hover:border-primary/40",
    primary: "border-primary bg-primary text-white hover:bg-primary/90",
    accent: "border-amber-300 bg-amber-50 text-amber-900",
    danger: "border-red-200 bg-red-50 text-red-700",
    muted: "border-line bg-surface-muted text-ink-muted",
  };
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`h-11 rounded-xl border text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${tones[tone] || tones.default}`}
    >
      {children}
    </button>
  );
};

export default function CricketScoreBoard({
  event,
  live,
  error,
  onEventUpdate,
  onEndMatch,
  onClose,
}) {
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState("");
  const [tossWinner, setTossWinner] = useState("");
  const [electedTo, setElectedTo] = useState("bat");
  const [strikerId, setStrikerId] = useState("");
  const [nonStrikerId, setNonStrikerId] = useState("");
  const [bowlerId, setBowlerId] = useState("");
  const [nextBatterId, setNextBatterId] = useState("");
  const [wicketOpen, setWicketOpen] = useState(false);
  const [wicketType, setWicketType] = useState("bowled");
  const [dismissedId, setDismissedId] = useState("");
  const [fielderId, setFielderId] = useState("");
  const [extraOpen, setExtraOpen] = useState(null); // wide | noball | bye | legbye
  const [extraRuns, setExtraRuns] = useState(1);
  const [nbBatRuns, setNbBatRuns] = useState(0);

  const cricket = event?.cricket || {};
  const innings = Array.isArray(cricket.innings) ? cricket.innings : [];
  const scorecards = Array.isArray(cricket.scorecards) ? cricket.scorecards : [];
  const idx = Number(cricket.currentInningsIndex);
  const current = idx >= 0 && idx < innings.length ? innings[idx] : null;
  const currentCard = idx >= 0 && idx < scorecards.length ? scorecards[idx] : null;
  const liveStrip = cricket.live;
  const hasToss = Boolean(event?.batFirst || event?.tossWinner);
  const inningsOpen = Boolean(current?.started && !current?.ended);

  const battingTeam =
    idOf(current?.battingTeam) === idOf(event?.team1)
      ? event?.team1
      : idOf(current?.battingTeam) === idOf(event?.team2)
        ? event?.team2
        : null;
  const bowlingTeam =
    idOf(current?.bowlingTeam) === idOf(event?.team1)
      ? event?.team1
      : idOf(current?.bowlingTeam) === idOf(event?.team2)
        ? event?.team2
        : null;

  const batters = teamPlayers(battingTeam);
  const bowlers = teamPlayers(bowlingTeam);
  const allPlayers = [...teamPlayers(event?.team1), ...teamPlayers(event?.team2)];

  const activeStriker = idOf(cricket.strikerId);
  const activeNonStriker = idOf(cricket.nonStrikerId);
  const activeBowler = idOf(cricket.bowlerId);
  const needBatter = Boolean(cricket.awaitingNewBatter) || !activeStriker || !activeNonStriker;
  const needBowler = Boolean(cricket.awaitingNewBowler) || !activeBowler;
  const canBowl =
    live &&
    inningsOpen &&
    !needBatter &&
    !needBowler &&
    activeStriker &&
    activeNonStriker &&
    activeBowler &&
    !busy;

  const batterStats = useMemo(() => {
    const rows = currentCard?.batting || [];
    const byId = Object.fromEntries(rows.map((r) => [idOf(r.playerId), r]));
    return {
      striker: byId[activeStriker] || { runs: 0, balls: 0 },
      nonStriker: byId[activeNonStriker] || { runs: 0, balls: 0 },
    };
  }, [currentCard, activeStriker, activeNonStriker]);

  const bowlerStats = useMemo(() => {
    const rows = currentCard?.bowling || [];
    return (
      rows.find((r) => idOf(r.playerId) === activeBowler) || {
        overs: "0.0",
        maidens: 0,
        runs: 0,
        wickets: 0,
      }
    );
  }, [currentCard, activeBowler]);

  const applyUpdate = (res) => {
    if (res?.data) onEventUpdate?.(res.data);
  };

  const run = async (fn) => {
    setBusy(true);
    setLocalError("");
    try {
      const res = await fn();
      applyUpdate(res);
      return res;
    } catch (err) {
      setLocalError(err.response?.data?.message || "Could not update cricket score.");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handleToss = async () => {
    if (!tossWinner || !electedTo) return;
    await run(() =>
      cricketToss(event.id, { tossWinner, electedTo }),
    );
  };

  const handleOpenInnings = async () => {
    await run(() => cricketOpenInnings(event.id));
    setStrikerId("");
    setNonStrikerId("");
    setBowlerId("");
    setNextBatterId("");
  };

  const handleSetOpeners = async () => {
    if (!strikerId || !nonStrikerId || !bowlerId) return;
    const res = await run(() =>
      cricketSetPlayers(event.id, {
        strikerId,
        nonStrikerId,
        bowlerId,
      }),
    );
    if (res?.data) {
      setStrikerId("");
      setNonStrikerId("");
      setBowlerId("");
      setNextBatterId("");
    }
  };

  const handleSetNextBatter = async () => {
    if (!nextBatterId) return;
    const payload = {};
    // After wicket, only one crease is empty — fill the empty slot.
    if (!activeStriker) {
      payload.strikerId = nextBatterId;
    } else if (!activeNonStriker) {
      payload.nonStrikerId = nextBatterId;
    } else {
      return;
    }
    const res = await run(() => cricketSetPlayers(event.id, payload));
    if (res?.data) setNextBatterId("");
  };

  const handleSetBowler = async () => {
    if (!bowlerId) return;
    await run(() => cricketSetPlayers(event.id, { bowlerId }));
    setBowlerId("");
  };

  const sendBall = async (payload) => {
    const res = await run(() => cricketRecordBall(event.id, payload));
    if (res?.inningsComplete) {
      // Soft hint — scorer can end innings
    }
  };

  const handleRuns = (runs) => sendBall({ runsOffBat: runs });

  const handleConfirmExtra = async () => {
    if (!extraOpen) return;
    const payload = {
      extraType: extraOpen,
      extraRuns: Math.max(1, Number(extraRuns) || 1),
      runsOffBat: extraOpen === "noball" ? Math.max(0, Number(nbBatRuns) || 0) : 0,
    };
    setExtraOpen(null);
    setExtraRuns(1);
    setNbBatRuns(0);
    await sendBall(payload);
  };

  const handleConfirmWicket = async () => {
    const dismissed =
      dismissedId ||
      activeStriker ||
      activeNonStriker;
    if (!wicketType || !dismissed) return;
    if (needsFielder(wicketType) && !fielderId) {
      setLocalError("Select a fielder for this dismissal.");
      return;
    }
    setWicketOpen(false);
    await sendBall({
      runsOffBat: 0,
      isWicket: true,
      wicketType,
      dismissedPlayer: dismissed,
      fielder: fielderId || null,
    });
    setDismissedId("");
    setFielderId("");
    setWicketType("bowled");
  };

  const displayError = localError || error;
  const battingTeamName = teamLabel(battingTeam) || "Batting";
  const scoreLine = current
    ? `${Number(current.runs) || 0}/${Number(current.wickets) || 0}`
    : "—";
  const oversLine = current
    ? formatOverBall(current.legalBalls)
    : "0.0";

  return (
    <div className="mx-auto w-full max-w-3xl space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-primary">
            {live ? "Live cricket" : event?.eventEnd ? "Ended" : "Not started"}
          </p>
          <h1 className="mt-1 break-words font-display text-xl font-bold text-ink">
            {event?.eventName || "Cricket"}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Max overs:{" "}
            <span className="font-semibold text-ink">{event?.maxOvers ?? "—"}</span>
          </p>
        </div>
        <IconButton aria-label="Close" onClick={onClose} className="!text-primary">
          <CloseRoundedIcon />
        </IconButton>
      </div>

      {displayError ? <p className="text-sm text-error">{displayError}</p> : null}

      {/* Toss */}
      {live && !hasToss ? (
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
          <p className="text-sm font-bold text-ink">Toss</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <CustomSelect
              label="Toss winner"
              value={tossWinner}
              onChange={(e) => setTossWinner(e.target.value)}
              options={[
                { value: idOf(event?.team1), label: teamLabel(event?.team1) },
                { value: idOf(event?.team2), label: teamLabel(event?.team2) },
              ]}
            />
            <CustomSelect
              label="Elected to"
              value={electedTo}
              onChange={(e) => setElectedTo(e.target.value)}
              options={[
                { value: "bat", label: "Bat" },
                { value: "bowl", label: "Bowl" },
              ]}
            />
          </div>
          <div className="mt-3 flex justify-end">
            <Button
              disabled={!tossWinner || busy}
              loading={busy}
              onClick={handleToss}
            >
              Save toss
            </Button>
          </div>
        </div>
      ) : null}

      {hasToss ? (
        <p className="text-sm text-ink-muted">
          Toss:{" "}
          <span className="font-semibold text-ink">
            {teamLabel(event?.tossWinner)}
          </span>{" "}
          elected to {event?.electedTo}. Bat first:{" "}
          <span className="font-semibold text-ink">
            {teamLabel(event?.batFirst)}
          </span>
        </p>
      ) : null}

      {/* Open innings */}
      {live && hasToss && !inningsOpen && innings.length < 2 ? (
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
          <p className="text-sm font-bold text-ink">
            {innings.length === 0 ? "Start first innings" : "Start second innings"}
          </p>
          {innings.length === 1 ? (
            <p className="mt-1 text-sm text-ink-muted">
              Target: {(Number(innings[0]?.runs) || 0) + 1}
            </p>
          ) : null}
          <div className="mt-3 flex justify-end">
            <Button disabled={busy} loading={busy} onClick={handleOpenInnings}>
              Open innings
            </Button>
          </div>
        </div>
      ) : null}

      {/* Live score header */}
      {current ? (
        <div className="rounded-2xl border border-line bg-gradient-to-b from-primary-soft/70 to-white p-4 shadow-sm">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                {inningsOpen ? `Innings ${idx + 1}` : `Innings ${idx + 1} · Ended`} ·{" "}
                {battingTeamName}
              </p>
              <p className="mt-1 font-display text-4xl font-bold tabular-nums text-primary">
                {scoreLine}
                <span className="ml-2 text-lg font-semibold text-ink-muted">
                  ({oversLine})
                </span>
              </p>
              {current.target != null ? (
                <p className="mt-1 text-sm text-ink-muted">
                  Target {current.target}
                  {inningsOpen
                    ? ` · Need ${Math.max(0, Number(current.target) - (Number(current.runs) || 0))} off ${Math.max(0, (Number(event.maxOvers) || 0) * 6 - (Number(current.legalBalls) || 0))} balls`
                    : ""}
                </p>
              ) : null}
            </div>
            <div className="text-right text-sm text-ink-muted">
              {scorecards.map((card, i) => (
                <p key={`inn-sum-${i}`}>
                  Inn {i + 1}: {inningsSummary(card)}
                </p>
              ))}
            </div>
          </div>

          {inningsOpen ? (
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-line/80 bg-white/80 px-3 py-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Striker *
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <PlayerAvatar
                    player={findPlayer([event?.team1, event?.team2], activeStriker)}
                    size={52}
                  />
                  <p className="min-w-0 font-semibold text-ink">
                    {playerLabel(
                      findPlayer([event?.team1, event?.team2], activeStriker),
                    )}
                    <span className="ml-2 tabular-nums text-primary">
                      {batterStats.striker.runs || 0}
                      <span className="text-ink-muted">
                        ({batterStats.striker.balls || 0})
                      </span>
                    </span>
                  </p>
                </div>
              </div>
              <div className="rounded-xl border border-line/80 bg-white/80 px-3 py-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Non-striker
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <PlayerAvatar
                    player={findPlayer(
                      [event?.team1, event?.team2],
                      activeNonStriker,
                    )}
                    size={52}
                  />
                  <p className="min-w-0 font-semibold text-ink">
                    {playerLabel(
                      findPlayer([event?.team1, event?.team2], activeNonStriker),
                    )}
                    <span className="ml-2 tabular-nums text-ink">
                      {batterStats.nonStriker.runs || 0}
                      <span className="text-ink-muted">
                        ({batterStats.nonStriker.balls || 0})
                      </span>
                    </span>
                  </p>
                </div>
              </div>
              <div className="rounded-xl border border-line/80 bg-white/80 px-3 py-2 sm:col-span-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Bowler
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <PlayerAvatar
                    player={findPlayer([event?.team1, event?.team2], activeBowler)}
                    size={52}
                  />
                  <p className="min-w-0 font-semibold text-ink">
                    {playerLabel(
                      findPlayer([event?.team1, event?.team2], activeBowler),
                    )}
                    <span className="ml-2 tabular-nums text-ink-muted">
                      {bowlerStats.overs}-{bowlerStats.maidens || 0}-
                      {bowlerStats.runs || 0}-{bowlerStats.wickets || 0}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {liveStrip?.thisOver?.length ? (
            <p className="mt-3 text-sm text-ink-muted">
              This over:{" "}
              <span className="font-semibold text-ink">
                {liveStrip.thisOver.map(ballShort).join(" · ")}
              </span>
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Initial openers */}
      {live && inningsOpen && !activeStriker && !activeNonStriker ? (
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
          <p className="text-sm font-bold text-ink">Opening players</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <CustomSelect
              label="Striker"
              value={strikerId}
              onChange={(e) => setStrikerId(e.target.value)}
              options={playerOptions(batters, [nonStrikerId])}
            />
            <CustomSelect
              label="Non-striker"
              value={nonStrikerId}
              onChange={(e) => setNonStrikerId(e.target.value)}
              options={playerOptions(batters, [strikerId])}
            />
            <CustomSelect
              label="Bowler"
              value={bowlerId}
              onChange={(e) => setBowlerId(e.target.value)}
              options={playerOptions(bowlers)}
            />
          </div>
          <div className="mt-3 flex justify-end">
            <Button
              disabled={!strikerId || !nonStrikerId || !bowlerId || busy}
              loading={busy}
              onClick={handleSetOpeners}
            >
              Start scoring
            </Button>
          </div>
        </div>
      ) : null}

      {/* Next batter after wicket */}
      {live &&
      inningsOpen &&
      (activeStriker || activeNonStriker) &&
      (!activeStriker || !activeNonStriker) ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
          <p className="text-sm font-bold text-ink">New batter required</p>
          <div className="mt-3 max-w-sm">
            <CustomSelect
              label="Next batter"
              value={nextBatterId}
              onChange={(e) => setNextBatterId(e.target.value)}
              options={playerOptions(batters, [
                activeStriker,
                activeNonStriker,
                // Already dismissed batters
                ...((currentCard?.batting || [])
                  .filter((row) => row.out)
                  .map((row) => row.playerId) || []),
              ])}
            />
          </div>
          <div className="mt-3 flex justify-end">
            <Button
              disabled={!nextBatterId || busy}
              loading={busy}
              onClick={handleSetNextBatter}
            >
              Confirm batter
            </Button>
          </div>
        </div>
      ) : null}

      {/* New bowler after over */}
      {live && inningsOpen && activeStriker && activeNonStriker && needBowler ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
          <p className="text-sm font-bold text-ink">New bowler (over complete)</p>
          <div className="mt-3 max-w-sm">
            <CustomSelect
              label="Bowler"
              value={bowlerId}
              onChange={(e) => setBowlerId(e.target.value)}
              options={playerOptions(bowlers, [idOf(cricket.lastBowlerId)])}
            />
          </div>
          <div className="mt-3 flex justify-end">
            <Button
              disabled={!bowlerId || busy}
              loading={busy}
              onClick={handleSetBowler}
            >
              Confirm bowler
            </Button>
          </div>
        </div>
      ) : null}

      {/* Ball pad */}
      {live && inningsOpen && canBowl ? (
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
          <p className="mb-3 text-sm font-bold text-ink">Ball pad</p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {[0, 1, 2, 3, 4, 6].map((n) => (
              <PadButton key={n} disabled={busy} onClick={() => handleRuns(n)}>
                {n}
              </PadButton>
            ))}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
            <PadButton
              tone="accent"
              disabled={busy}
              onClick={() => {
                setExtraOpen("wide");
                setExtraRuns(1);
              }}
            >
              Wide
            </PadButton>
            <PadButton
              tone="accent"
              disabled={busy}
              onClick={() => {
                setExtraOpen("noball");
                setExtraRuns(1);
                setNbBatRuns(0);
              }}
            >
              Nb
            </PadButton>
            <PadButton
              tone="accent"
              disabled={busy}
              onClick={() => {
                setExtraOpen("bye");
                setExtraRuns(1);
              }}
            >
              Bye
            </PadButton>
            <PadButton
              tone="accent"
              disabled={busy}
              onClick={() => {
                setExtraOpen("legbye");
                setExtraRuns(1);
              }}
            >
              Lb
            </PadButton>
            <PadButton
              tone="danger"
              disabled={busy}
              onClick={() => {
                setWicketOpen(true);
                setDismissedId(activeStriker);
                setWicketType("bowled");
                setFielderId("");
              }}
            >
              Out
            </PadButton>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              variant="secondary"
              disabled={busy || !(current?.balls?.length)}
              onClick={() => run(() => cricketUndoBall(event.id))}
            >
              Undo ball
            </Button>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => run(() => cricketEndInnings(event.id))}
            >
              End innings
            </Button>
          </div>
        </div>
      ) : null}

      {/* End match whenever first innings is done (walkover) or both complete */}
      {live &&
      !inningsOpen &&
      innings.length >= 1 &&
      innings.every((inn) => inn.ended) ? (
        <div className="flex justify-end">
          <Button variant="danger" onClick={onEndMatch}>
            End Match
          </Button>
        </div>
      ) : null}

      {/* Extra modal inline */}
      {extraOpen ? (
        <div className="rounded-2xl border border-line bg-white p-4 shadow-sm">
          <p className="text-sm font-bold capitalize text-ink">{extraOpen} runs</p>
          <div className="mt-3 grid max-w-md gap-3 sm:grid-cols-2">
            <label className="text-sm text-ink">
              Extra runs
              <input
                type="number"
                min={1}
                className="mt-1 h-11 w-full rounded-xl border border-line px-3"
                value={extraRuns}
                onChange={(e) => setExtraRuns(e.target.value)}
              />
            </label>
            {extraOpen === "noball" ? (
              <label className="text-sm text-ink">
                Runs off bat
                <input
                  type="number"
                  min={0}
                  className="mt-1 h-11 w-full rounded-xl border border-line px-3"
                  value={nbBatRuns}
                  onChange={(e) => setNbBatRuns(e.target.value)}
                />
              </label>
            ) : null}
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setExtraOpen(null)}>
              Cancel
            </Button>
            <Button disabled={busy} onClick={handleConfirmExtra}>
              Confirm
            </Button>
          </div>
        </div>
      ) : null}

      {/* Wicket panel */}
      {wicketOpen ? (
        <div className="rounded-2xl border border-red-200 bg-white p-4 shadow-sm">
          <p className="text-sm font-bold text-ink">Wicket</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <CustomSelect
              label="Type"
              value={wicketType}
              onChange={(e) => setWicketType(e.target.value)}
              options={WICKET_OPTIONS}
            />
            <CustomSelect
              label="Dismissed"
              value={dismissedId}
              onChange={(e) => setDismissedId(e.target.value)}
              options={[
                activeStriker
                  ? {
                      value: activeStriker,
                      label: `${playerLabel(findPlayer([event?.team1, event?.team2], activeStriker))} (striker)`,
                    }
                  : null,
                activeNonStriker
                  ? {
                      value: activeNonStriker,
                      label: `${playerLabel(findPlayer([event?.team1, event?.team2], activeNonStriker))} (non-striker)`,
                    }
                  : null,
              ].filter(Boolean)}
            />
            {needsFielder(wicketType) ? (
              <CustomSelect
                label="Fielder"
                value={fielderId}
                onChange={(e) => setFielderId(e.target.value)}
                options={playerOptions(bowlers)}
              />
            ) : null}
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setWicketOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" disabled={busy} onClick={handleConfirmWicket}>
              Confirm wicket
            </Button>
          </div>
        </div>
      ) : null}

      {/* Compact scorecard preview */}
      {scorecards.length ? (
        <div className="space-y-3">
          {scorecards.map((card, i) => (
            <div
              key={`card-${i}`}
              className="rounded-2xl border border-line bg-white p-4 shadow-sm"
            >
              <p className="text-sm font-bold text-ink">
                Innings {i + 1}: {inningsSummary(card)}
              </p>
              <div className="mt-2 overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead>
                    <tr className="text-[11px] uppercase tracking-wider text-ink-muted">
                      <th className="py-1 pr-3 font-semibold">Batter</th>
                      <th className="py-1 px-2 font-semibold">R</th>
                      <th className="py-1 px-2 font-semibold">B</th>
                      <th className="py-1 px-2 font-semibold">4s</th>
                      <th className="py-1 px-2 font-semibold">6s</th>
                      <th className="py-1 pl-2 font-semibold">SR</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(card.batting || []).map((row) => (
                      <tr key={row.playerId} className="border-t border-line/60">
                        <td className="py-1.5 pr-3 font-medium text-ink">
                          {playerLabel(
                            findPlayer([event?.team1, event?.team2], row.playerId) ||
                              allPlayers.find((p) => idOf(p) === idOf(row.playerId)),
                          )}
                          {row.out ? (
                            <span className="ml-1 text-xs text-ink-muted">
                              ({row.wicketType || "out"})
                            </span>
                          ) : (
                            <span className="ml-1 text-xs text-green-700">not out</span>
                          )}
                        </td>
                        <td className="px-2 tabular-nums">{row.runs}</td>
                        <td className="px-2 tabular-nums">{row.balls}</td>
                        <td className="px-2 tabular-nums">{row.fours}</td>
                        <td className="px-2 tabular-nums">{row.sixes}</td>
                        <td className="pl-2 tabular-nums">{row.strikeRate}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-3 overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead>
                    <tr className="text-[11px] uppercase tracking-wider text-ink-muted">
                      <th className="py-1 pr-3 font-semibold">Bowler</th>
                      <th className="py-1 px-2 font-semibold">O</th>
                      <th className="py-1 px-2 font-semibold">M</th>
                      <th className="py-1 px-2 font-semibold">R</th>
                      <th className="py-1 px-2 font-semibold">W</th>
                      <th className="py-1 pl-2 font-semibold">Econ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(card.bowling || []).map((row) => (
                      <tr key={row.playerId} className="border-t border-line/60">
                        <td className="py-1.5 pr-3 font-medium text-ink">
                          {playerLabel(
                            findPlayer([event?.team1, event?.team2], row.playerId),
                          )}
                        </td>
                        <td className="px-2 tabular-nums">{row.overs}</td>
                        <td className="px-2 tabular-nums">{row.maidens}</td>
                        <td className="px-2 tabular-nums">{row.runs}</td>
                        <td className="px-2 tabular-nums">{row.wickets}</td>
                        <td className="pl-2 tabular-nums">{row.economy}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-xs text-ink-muted">
                Extras:{" "}
                {(card.extras?.wides || 0) +
                  (card.extras?.noballs || 0) +
                  (card.extras?.byes || 0) +
                  (card.extras?.legbyes || 0) +
                  (card.extras?.penalty || 0)}{" "}
                (wd {card.extras?.wides || 0}, nb {card.extras?.noballs || 0}, b{" "}
                {card.extras?.byes || 0}, lb {card.extras?.legbyes || 0})
              </p>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
