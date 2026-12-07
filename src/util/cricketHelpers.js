export const isCricketSportName = (name = "") =>
  String(name || "")
    .trim()
    .toLowerCase()
    .includes("cricket");

export const isCricketSport = (event) => {
  const sport = event?.sport;
  const name =
    sport && typeof sport === "object" ? sport.sportName : sport || "";
  return isCricketSportName(name);
};

export const idOf = (value) => {
  if (!value) return "";
  if (typeof value === "object") return String(value.id || value._id || "");
  return String(value);
};

export const playerLabel = (player) => {
  if (!player || typeof player !== "object") return "—";
  const full = `${player.firstName || ""} ${player.lastName || ""}`.trim();
  return full || player.yskNo || "Player";
};

export const playerPhotoUrl = (player) => {
  if (!player || typeof player !== "object") return "";
  const photo = player.photo;
  if (!photo) return "";
  if (typeof photo === "string") return photo;
  return String(photo.url || "").trim();
};

export const playerInitial = (player) =>
  playerLabel(player).slice(0, 1).toUpperCase() || "?";

export const teamPlayers = (team) =>
  Array.isArray(team?.players)
    ? team.players.filter((p) => p && typeof p === "object")
    : [];

export const findPlayer = (teams, playerId) => {
  const id = idOf(playerId);
  if (!id) return null;
  for (const team of teams) {
    const hit = teamPlayers(team).find((p) => idOf(p) === id);
    if (hit) return hit;
  }
  return null;
};

export const formatOverBall = (legalBalls = 0) => {
  const balls = Math.max(0, Number(legalBalls) || 0);
  return `${Math.floor(balls / 6)}.${balls % 6}`;
};

export const inningsSummary = (innings) => {
  if (!innings) return "—";
  const runs = Number(innings.runs) || 0;
  const wickets = Number(innings.wickets) || 0;
  const overs = innings.overs || formatOverBall(innings.legalBalls);
  return `${runs}/${wickets} (${overs})`;
};

export const ballShort = (ball) => {
  if (!ball) return "·";
  if (ball.isWicket) return "W";
  if (ball.extraType === "wide") return `Wd${ball.extraRuns > 1 ? ball.extraRuns : ""}`;
  if (ball.extraType === "noball") return `Nb${ball.runsOffBat || ""}`;
  if (ball.extraType === "bye") return `B${ball.extraRuns || ""}`;
  if (ball.extraType === "legbye") return `Lb${ball.extraRuns || ""}`;
  return String(ball.runsOffBat ?? ball.totalRuns ?? 0);
};

export const WICKET_OPTIONS = [
  { value: "bowled", label: "Bowled" },
  { value: "caught", label: "Caught" },
  { value: "lbw", label: "LBW" },
  { value: "runout", label: "Run out" },
  { value: "stumped", label: "Stumped" },
  { value: "hitwicket", label: "Hit wicket" },
  { value: "retired", label: "Retired hurt" },
];

export const needsFielder = (wicketType) =>
  ["caught", "runout", "stumped"].includes(String(wicketType || ""));

/** Best innings scorecard for a team (their batting innings). */
export const teamInningsCard = (event, team) => {
  const cards = Array.isArray(event?.cricket?.scorecards)
    ? event.cricket.scorecards
    : [];
  const tid = idOf(team);
  if (!tid) return null;
  const matches = cards.filter((c) => idOf(c.battingTeam) === tid);
  return matches.length ? matches[matches.length - 1] : null;
};

/** Raw innings doc for a team (fallback when scorecards missing). */
export const teamInningsRaw = (event, team) => {
  const innings = Array.isArray(event?.cricket?.innings)
    ? event.cricket.innings
    : [];
  const tid = idOf(team);
  if (!tid) return null;
  const matches = innings.filter((inn) => idOf(inn.battingTeam) === tid);
  return matches.length ? matches[matches.length - 1] : null;
};

export const teamScoreLine = (event, team) => {
  const card = teamInningsCard(event, team);
  if (card) {
    return {
      runs: Number(card.runs) || 0,
      wickets: Number(card.wickets) || 0,
      overs: card.overs || formatOverBall(card.legalBalls),
      display: `${Number(card.runs) || 0}/${Number(card.wickets) || 0}`,
    };
  }
  const raw = teamInningsRaw(event, team);
  if (raw) {
    const runs = Number(raw.runs) || 0;
    const wickets = Number(raw.wickets) || 0;
    const overs = formatOverBall(raw.legalBalls);
    return {
      runs,
      wickets,
      overs,
      display: `${runs}/${wickets}`,
    };
  }
  const runs = Number(
    idOf(team) === idOf(event?.team1) ? event?.team1Score : event?.team2Score,
  );
  if (!Number.isFinite(runs)) return null;
  return { runs, wickets: null, overs: null, display: String(runs) };
};
