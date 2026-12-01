export const playerDisplayName = (player) => {
  if (!player || typeof player !== "object") return String(player || "");
  return (
    `${player.firstName || ""} ${player.lastName || ""}`.trim() ||
    player.yskNo ||
    "Player"
  );
};

export const findPlayerIdByName = (players, name) => {
  const target = String(name || "")
    .trim()
    .toLowerCase();
  if (!target || !Array.isArray(players)) return "";
  const match = players.find(
    (player) => playerDisplayName(player).toLowerCase() === target,
  );
  return match?.id ? String(match.id) : "";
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
