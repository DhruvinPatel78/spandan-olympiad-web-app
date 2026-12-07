import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import ArrowBackIosNewRoundedIcon from "@mui/icons-material/ArrowBackIosNewRounded";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import AccessTimeOutlinedIcon from "@mui/icons-material/AccessTimeOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import SportsScoreOutlinedIcon from "@mui/icons-material/SportsScoreOutlined";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import PublicShell from "../../Component/layout/PublicShell";
import {
  ManOfTheMatchCard,
  PhotoPreviewModal,
  PlayerAvatar,
} from "../../Component/UI";
import { getPublicEvent } from "../../util/publicEventApi";
import { getRegionCode } from "../../util/locationOptions";
import toPascalCase from "../../util/toPascalCase";
import { findPlayerIdByName } from "../../util/teamCaptain";
import {
  isCricketSport,
  playerInitial,
  playerPhotoUrl,
  teamScoreLine,
} from "../../util/cricketHelpers";
import PublicCricketScorecard from "./cricket/PublicCricketScorecard";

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

const playerName = (player) => {
  if (!player || typeof player !== "object") return "—";
  const full = `${player.firstName || ""} ${player.lastName || ""}`.trim();
  return full || player.yskNo || "Player";
};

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
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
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

const sportNameOf = (event) => {
  const sport = event?.sport;
  if (!sport) return "";
  if (typeof sport === "object") return String(sport.sportName || "");
  return String(sport);
};

const isVolleyballSport = (event) => {
  const name = sportNameOf(event).trim().toLowerCase();
  return name.includes("volleyball") || name.includes("volley ball");
};

const TeamRoster = ({ team, winner = false }) => {
  const [previewImage, setPreviewImage] = useState(null);
  const players = Array.isArray(team?.players)
    ? team.players.filter((p) => p && typeof p === "object")
    : [];
  const captainId = findPlayerIdByName(players, team?.captain);
  const viceCaptainId = findPlayerIdByName(players, team?.viceCaptain);

  const roleOf = (player) => {
    const id = String(player?.id || player?._id || "");
    if (captainId && id === String(captainId)) return "C";
    if (viceCaptainId && id === String(viceCaptainId)) return "VC";
    return "";
  };

  const openPlayerPhoto = (player) => {
    const url = playerPhotoUrl(player);
    if (!url) return;
    setPreviewImage({
      url,
      awsId: player?.photo?.awsId || "",
      alt: playerName(player) || "Player photo",
      fileName: `${playerName(player) || "player"}-photo`,
    });
  };

  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-line bg-white shadow-card">
      <div className="flex items-center gap-3 border-b border-line bg-surface-muted px-4 py-3">
        {team?.photo?.url ? (
          <img
            src={team.photo.url}
            alt=""
            className="h-11 w-11 rounded-full object-cover ring-2 ring-white"
          />
        ) : (
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary">
            {(teamName(team) || "?").slice(0, 1).toUpperCase()}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[16px] font-semibold text-ink">
            {teamName(team)}
            {winner ? (
              <EmojiEventsIcon
                titleAccess="Winner"
                sx={{ fontSize: 18, ml: 0.75, verticalAlign: "-3px" }}
                className="text-amber-500"
              />
            ) : null}
          </h2>
          <p className="text-[12px] text-ink-muted">
            {getRegionCode(team?.region) || "—"} · {players.length}{" "}
            {players.length === 1 ? "player" : "players"}
          </p>
        </div>
      </div>

      {!players.length ? (
        <p className="px-4 py-6 text-sm text-ink-muted">No players listed.</p>
      ) : (
        <>
          {/* Mobile: 2-column photo-led cards */}
          <div className="grid grid-cols-2 gap-3 p-3 sm:hidden">
            {players.map((player) => {
              const role = roleOf(player);
              const name =
                toPascalCase(playerName(player)) || playerName(player);
              const url = playerPhotoUrl(player);
              return (
                <div
                  key={player.id || player._id}
                  className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm"
                >
                  <div className="relative aspect-[4/5] bg-gradient-to-b from-primary-soft/60 to-surface-muted">
                    {url ? (
                      <button
                        type="button"
                        onClick={() => openPlayerPhoto(player)}
                        className="absolute inset-0 cursor-zoom-in"
                        aria-label={`View photo of ${name}`}
                      >
                        <img
                          src={url}
                          alt={name}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-3xl font-bold text-primary/50">
                        {playerInitial(player)}
                      </div>
                    )}
                    {role ? (
                      <span className="absolute left-2 top-2 rounded-md bg-primary px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-white shadow-sm">
                        {role}
                      </span>
                    ) : null}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 to-transparent px-2.5 pb-2.5 pt-8">
                      <p className="break-words text-left text-[13px] font-semibold leading-snug text-white">
                        {name}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Tablet / desktop: list */}
          <ul className="hidden divide-y divide-line sm:block">
            {players.map((player) => {
              const role = roleOf(player);
              return (
                <li
                  key={player.id || player._id}
                  className="flex items-center gap-3 px-4 py-2.5"
                >
                  <PlayerAvatar player={player} size={56} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold text-ink">
                      {toPascalCase(playerName(player)) || playerName(player)}
                      {role ? (
                        <span className="ml-1.5 rounded bg-primary-soft px-1.5 py-0.5 text-[10px] font-bold text-primary">
                          {role}
                        </span>
                      ) : null}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <PhotoPreviewModal
        image={previewImage}
        onClose={() => setPreviewImage(null)}
        showDownload={false}
      />
    </section>
  );
};

export default function PublicEventDetails() {
  const { id } = useParams();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!id) return;
      if (!silent) {
        setLoading(true);
        setError("");
      }
      try {
        const data = await getPublicEvent(id);
        setEvent(data);
      } catch (err) {
        if (!silent) {
          setError(err.response?.data?.message || "Could not load event.");
          setEvent(null);
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [id],
  );

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!event?.eventStarted || event?.eventEnd) return undefined;
    const timer = setInterval(() => load({ silent: true }), 5000);
    return () => clearInterval(timer);
  }, [event?.eventStarted, event?.eventEnd, load]);

  const status = eventStatus(event);
  const start = parseDate(event?.eventStartDateTime);
  const sportName = sportNameOf(event);
  const winnerId = event?.eventEnd ? teamId(event?.winningTeam) : "";
  const showScore = Boolean(event?.eventStarted || event?.eventEnd);
  const volleyball = isVolleyballSport(event);
  const cricket = isCricketSport(event);
  const cricketT1 = cricket ? teamScoreLine(event, event?.team1) : null;
  const cricketT2 = cricket ? teamScoreLine(event, event?.team2) : null;
  const sets = Array.isArray(event?.sets) ? event.sets : [];
  const showSets = volleyball && sets.some((set) => set?.started || set?.ended);
  const t1Id = teamId(event?.team1);
  const t2Id = teamId(event?.team2);
  const setRows = showSets
    ? sets.map((set, index) => {
        const s1 = Number(set?.team1Score) || 0;
        const s2 = Number(set?.team2Score) || 0;
        const winnerSetId = set?.ended ? teamId(set.winningTeam) : "";
        const team1Won =
          set?.ended &&
          ((winnerSetId && winnerSetId === t1Id) ||
            (!winnerSetId && s1 > s2));
        const team2Won =
          set?.ended &&
          ((winnerSetId && winnerSetId === t2Id) ||
            (!winnerSetId && s2 > s1));
        const live = Boolean(set?.started && !set?.ended);
        return {
          index,
          s1,
          s2,
          team1Won,
          team2Won,
          live,
          ended: Boolean(set?.ended),
          statusLabel: set?.ended
            ? "Ended"
            : set?.started
              ? "Live"
              : "Upcoming",
          statusShort: set?.ended ? "Ended" : set?.started ? "Live" : "—",
        };
      })
    : [];

  return (
    <PublicShell>
      <Link
        to="/"
        className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-primary"
      >
        <ArrowBackIosNewRoundedIcon sx={{ fontSize: 14 }} />
        All events
      </Link>

      {loading && !event ? (
        <p className="py-16 text-center text-sm text-ink-muted">
          Loading match…
        </p>
      ) : null}

      {error ? <p className="py-8 text-center text-sm text-error">{error}</p> : null}

      {event ? (
        <div className="space-y-5">
          <div>
            <div className="flex flex-wrap items-start gap-2">
              <h1 className="min-w-0 flex-1 font-display text-2xl font-bold tracking-tight text-ink md:text-3xl">
                {event.eventName || "Event"}
              </h1>
              <span
                className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold ${STATUS_STYLES[status]}`}
              >
                {status}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-muted">
              <span className="inline-flex items-center gap-1">
                <CalendarMonthOutlinedIcon sx={{ fontSize: 15 }} />
                {formatDay(start)}
              </span>
              <span className="inline-flex items-center gap-1 font-medium text-ink">
                <AccessTimeOutlinedIcon sx={{ fontSize: 15 }} />
                {formatTime(start)}
              </span>
              <span className="inline-flex items-center gap-1">
                <SportsScoreOutlinedIcon sx={{ fontSize: 15 }} />
                {sportName || "—"}
              </span>
              <span className="inline-flex items-center gap-1">
                <PlaceOutlinedIcon sx={{ fontSize: 15 }} />
                {event.eventGround || "—"}
              </span>
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-line bg-white shadow-card">
            <div className="bg-gradient-to-b from-primary-soft/80 to-white px-4 py-5 md:px-8 md:py-8">
              {/* Mobile: each team paired with its score */}
              <div className="sm:hidden">
                <div className="mb-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] font-semibold uppercase tracking-wider">
                  {status === "Live" ? (
                    <span className="text-green-700">Live · updates every 5s</span>
                  ) : null}
                  {status === "Ended" ? (
                    <span className="text-ink-muted">Final</span>
                  ) : null}
                  {status === "Upcoming" ? (
                    <span className="text-primary">Upcoming</span>
                  ) : null}
                  {showScore && volleyball ? (
                    <>
                      <span className="text-ink-muted/50">·</span>
                      <span className="text-ink-muted">Sets won</span>
                    </>
                  ) : null}
                  {showScore && cricket ? (
                    <>
                      <span className="text-ink-muted/50">·</span>
                      <span className="text-ink-muted">
                        {event.maxOvers ? `${event.maxOvers} overs` : "Cricket"}
                      </span>
                    </>
                  ) : null}
                </div>

                <div className="space-y-3">
                  {[
                    {
                      team: event.team1,
                      score: event.team1Score,
                      line: cricketT1,
                      won: Boolean(winnerId) && teamId(event.team1) === winnerId,
                    },
                    {
                      team: event.team2,
                      score: event.team2Score,
                      line: cricketT2,
                      won: Boolean(winnerId) && teamId(event.team2) === winnerId,
                    },
                  ].map((row) => (
                    <div
                      key={`mobile-match-${teamId(row.team) || teamName(row.team)}`}
                      className="flex items-center gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p
                          className={`break-words text-[15px] font-bold leading-snug ${
                            row.won ? "text-green-700" : "text-ink"
                          }`}
                        >
                          {teamName(row.team)}
                        </p>
                        {row.won ? (
                          <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600">
                            <EmojiEventsIcon sx={{ fontSize: 13 }} /> Winner
                          </p>
                        ) : null}
                      </div>
                      {showScore ? (
                        <div className="shrink-0 text-right">
                          <p
                            className={`font-display text-3xl font-bold tabular-nums leading-none ${
                              row.won ? "text-green-700" : "text-primary"
                            }`}
                          >
                            {cricket && row.line
                              ? row.line.display
                              : scoreValue(row.score)}
                          </p>
                          {cricket && row.line?.overs ? (
                            <p className="mt-1 text-[11px] text-ink-muted">
                              ({row.line.overs} ov)
                            </p>
                          ) : null}
                        </div>
                      ) : (
                        <span className="shrink-0 text-xs font-bold tracking-widest text-ink-muted">
                          VS
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Tablet / desktop: classic 3-column scoreboard */}
              <div className="hidden grid-cols-[1fr_auto_1fr] items-center gap-3 sm:grid md:gap-6">
                <div className="min-w-0 text-center">
                  <p className="break-words text-[15px] font-bold leading-snug text-ink md:text-lg">
                    {teamName(event.team1)}
                  </p>
                  {winnerId && teamId(event.team1) === winnerId ? (
                    <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600">
                      <EmojiEventsIcon sx={{ fontSize: 14 }} /> Winner
                    </p>
                  ) : null}
                </div>

                <div className="text-center">
                  {showScore ? (
                    <>
                      {cricket ? (
                        <div className="space-y-1">
                          <p className="font-display text-3xl font-bold tabular-nums tracking-tight md:text-4xl">
                            <span
                              className={
                                winnerId && teamId(event.team1) === winnerId
                                  ? "text-green-700"
                                  : "text-primary"
                              }
                            >
                              {cricketT1?.display ||
                                scoreValue(event.team1Score)}
                            </span>
                            <span className="mx-2 text-xl text-ink-muted">–</span>
                            <span
                              className={
                                winnerId && teamId(event.team2) === winnerId
                                  ? "text-green-700"
                                  : "text-primary"
                              }
                            >
                              {cricketT2?.display ||
                                scoreValue(event.team2Score)}
                            </span>
                          </p>
                          <p className="text-[11px] text-ink-muted">
                            {(cricketT1?.overs || "—") +
                              " ov  ·  " +
                              (cricketT2?.overs || "—") +
                              " ov"}
                          </p>
                        </div>
                      ) : (
                        <p className="font-display text-4xl font-bold tabular-nums tracking-tight text-primary md:text-5xl">
                          <span
                            className={
                              winnerId && teamId(event.team1) === winnerId
                                ? "text-green-700"
                                : undefined
                            }
                          >
                            {scoreValue(event.team1Score)}
                          </span>
                          <span className="mx-2 text-2xl text-ink-muted md:text-3xl">
                            –
                          </span>
                          <span
                            className={
                              winnerId && teamId(event.team2) === winnerId
                                ? "text-green-700"
                                : undefined
                            }
                          >
                            {scoreValue(event.team2Score)}
                          </span>
                        </p>
                      )}
                      {volleyball ? (
                        <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                          Sets won
                        </p>
                      ) : null}
                      {cricket && event.maxOvers ? (
                        <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                          {event.maxOvers} overs
                        </p>
                      ) : null}
                    </>
                  ) : (
                    <p className="rounded-full bg-white px-4 py-2 text-sm font-bold tracking-[0.2em] text-primary shadow-sm">
                      VS
                    </p>
                  )}
                  {status === "Live" ? (
                    <p className="mt-2 text-[11px] font-semibold uppercase tracking-wider text-green-700">
                      Live · updates every 5s
                    </p>
                  ) : null}
                  {status === "Ended" ? (
                    <p className="mt-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      Final
                    </p>
                  ) : null}
                </div>

                <div className="min-w-0 text-center">
                  <p className="break-words text-[15px] font-bold leading-snug text-ink md:text-lg">
                    {teamName(event.team2)}
                  </p>
                  {winnerId && teamId(event.team2) === winnerId ? (
                    <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600">
                      <EmojiEventsIcon sx={{ fontSize: 14 }} /> Winner
                    </p>
                  ) : null}
                </div>
              </div>

              {showSets ? (
                <div className="mt-5 border-t border-primary/10 pt-4">
                  <p className="mb-2.5 text-center text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Set scores
                  </p>

                  {/* Mobile: stacked rows so long team names wrap cleanly */}
                  <div className="space-y-2 sm:hidden">
                    {setRows.map((row) => (
                      <div
                        key={`public-set-m-${row.index}`}
                        className="rounded-2xl border border-line bg-white px-3 py-2.5"
                      >
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                            Set {row.index + 1}
                          </p>
                          <p
                            className={`text-[10px] font-semibold uppercase tracking-wide ${
                              row.live ? "text-green-700" : "text-ink-muted"
                            }`}
                          >
                            {row.statusShort}
                          </p>
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-3">
                            <p
                              className={`min-w-0 flex-1 break-words text-[13px] font-semibold leading-snug ${
                                row.team1Won ? "text-green-700" : "text-ink"
                              }`}
                            >
                              {teamName(event.team1)}
                            </p>
                            <p
                              className={`shrink-0 font-display text-lg font-bold tabular-nums leading-none ${
                                row.team1Won ? "text-green-700" : "text-ink"
                              }`}
                            >
                              {scoreValue(row.s1)}
                            </p>
                          </div>
                          <div className="flex items-start justify-between gap-3">
                            <p
                              className={`min-w-0 flex-1 break-words text-[13px] font-semibold leading-snug ${
                                row.team2Won ? "text-green-700" : "text-ink"
                              }`}
                            >
                              {teamName(event.team2)}
                            </p>
                            <p
                              className={`shrink-0 font-display text-lg font-bold tabular-nums leading-none ${
                                row.team2Won ? "text-green-700" : "text-ink"
                              }`}
                            >
                              {scoreValue(row.s2)}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop / tablet: set cards */}
                  <div className="hidden gap-2 sm:grid sm:grid-cols-3">
                    {setRows.map((row) => (
                      <div
                        key={`public-set-${row.index}`}
                        className="rounded-xl border border-line bg-white px-3 py-2.5 text-center shadow-sm"
                      >
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                          Set {row.index + 1}
                          <span className="ml-1 font-medium normal-case tracking-normal text-ink-muted/80">
                            · {row.statusLabel}
                          </span>
                        </p>
                        <div className="mt-1.5 grid grid-cols-[1fr_auto_1fr] items-end gap-1">
                          <div className="min-w-0 text-center">
                            <p
                              className={`truncate text-[10px] font-semibold ${
                                row.team1Won
                                  ? "text-green-700"
                                  : "text-ink-muted"
                              }`}
                            >
                              {teamName(event.team1)}
                            </p>
                            <p
                              className={`font-display text-xl font-bold tabular-nums ${
                                row.team1Won ? "text-green-700" : "text-ink"
                              }`}
                            >
                              {scoreValue(row.s1)}
                            </p>
                          </div>
                          <span className="pb-1 text-[10px] font-bold text-ink-muted">
                            –
                          </span>
                          <div className="min-w-0 text-center">
                            <p
                              className={`truncate text-[10px] font-semibold ${
                                row.team2Won
                                  ? "text-green-700"
                                  : "text-ink-muted"
                              }`}
                            >
                              {teamName(event.team2)}
                            </p>
                            <p
                              className={`font-display text-xl font-bold tabular-nums ${
                                row.team2Won ? "text-green-700" : "text-ink"
                              }`}
                            >
                              {scoreValue(row.s2)}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {cricket ? <PublicCricketScorecard event={event} /> : null}

              {!cricket &&
              event?.manOfTheMatch &&
              typeof event.manOfTheMatch === "object" ? (
                <div className="mt-5 border-t border-primary/10 pt-4">
                  <ManOfTheMatchCard player={event.manOfTheMatch} />
                </div>
              ) : null}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <TeamRoster
              team={event.team1}
              winner={Boolean(winnerId) && teamId(event.team1) === winnerId}
            />
            <TeamRoster
              team={event.team2}
              winner={Boolean(winnerId) && teamId(event.team2) === winnerId}
            />
          </div>
        </div>
      ) : null}
    </PublicShell>
  );
}
