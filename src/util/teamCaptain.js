export const playerFullName = (player) =>
  [player?.firstName, player?.middleName, player?.lastName]
    .map((part) => String(part || "").trim())
    .filter(Boolean)
    .join(" ");

export const playerDisplayName = (player) => {
  if (!player || typeof player !== "object") return String(player || "");
  return playerFullName(player) || player.yskNo || "Player";
};

const playerLegacyName = (player) =>
  `${player?.firstName || ""} ${player?.lastName || ""}`.trim().toLowerCase();

export const findPlayerIdByName = (players, name) => {
  const target = String(name || "")
    .trim()
    .toLowerCase();
  if (!target || !Array.isArray(players)) return "";
  const match = players.find(
    (player) =>
      playerDisplayName(player).toLowerCase() === target ||
      playerLegacyName(player) === target,
  );
  return match?.id ? String(match.id) : "";
};

/**
 * Orders a team's players so Captain comes first, Vice Captain second,
 * and remaining players follow in their existing order.
 */
export const sortTeamPlayersByRole = (
  players = [],
  { captainName = "", viceCaptainName = "", captainId = "", viceCaptainId = "" } = {},
) => {
  if (!Array.isArray(players) || !players.length) return [];
  const capId = String(captainId || findPlayerIdByName(players, captainName) || "");
  const vcId = String(
    viceCaptainId || findPlayerIdByName(players, viceCaptainName) || "",
  );
  const rankOf = (player) => {
    const id = String(player?.id || player?._id || "");
    if (capId && id === capId) return 0;
    if (vcId && id === vcId) return 1;
    return 2;
  };
  return players
    .map((player, index) => ({ player, index, rank: rankOf(player) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((entry) => entry.player);
};

export const validateCaptainSelection = ({
  captainId,
  viceCaptainId,
  viceCaptainEnabled,
  players,
}) => {
  if (!captainId) {
    return { valid: false, message: "Select a captain from the players." };
  }

  const playerIds = new Set(
    (players || []).map((player) => String(player.id)),
  );
  if (!playerIds.has(String(captainId))) {
    return {
      valid: false,
      message: "Captain must be one of the selected players.",
    };
  }

  if (!viceCaptainEnabled) {
    return { valid: true, message: "" };
  }

  if (!viceCaptainId) {
    return {
      valid: false,
      message: "Select a vice captain from the players.",
    };
  }

  if (!playerIds.has(String(viceCaptainId))) {
    return {
      valid: false,
      message: "Vice captain must be one of the selected players.",
    };
  }

  if (String(captainId) === String(viceCaptainId)) {
    return {
      valid: false,
      message: "Captain and vice captain must be different players.",
    };
  }

  return { valid: true, message: "" };
};
