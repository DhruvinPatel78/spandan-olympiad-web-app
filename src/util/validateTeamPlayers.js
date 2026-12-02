const normalize = (value) => String(value || "").trim().toLowerCase();

/**
 * Ensures selected players share one region/council and match the team.
 * @returns {{ valid: boolean, message: string }}
 */
export function validateTeamPlayers(players, region, council) {
  if (!Array.isArray(players) || players.length === 0) {
    return { valid: false, message: "Add at least one player." };
  }

  const teamRegion = normalize(region);
  const teamCouncil = normalize(council);

  if (!teamRegion || !teamCouncil) {
    return {
      valid: false,
      message: "Enter team region and council.",
    };
  }

  const regions = new Set();
  const councils = new Set();

  for (const player of players) {
    const playerRegion = String(player?.region || "").trim();
    const playerCouncil = String(player?.council || "").trim();

    if (!playerRegion || !playerCouncil) {
      return {
        valid: false,
        message: "Every selected player must have a region and council.",
      };
    }

    regions.add(normalize(playerRegion));
    councils.add(normalize(playerCouncil));
  }

  if (regions.size > 1 || councils.size > 1) {
    return {
      valid: false,
      message: "All selected players must share the same region and council.",
    };
  }

  const [playerRegion] = regions;
  const [playerCouncil] = councils;

  if (playerRegion !== teamRegion || playerCouncil !== teamCouncil) {
    return {
      valid: false,
      message:
        "Selected players' region and council must match the team region and council.",
    };
  }

  return { valid: true, message: "" };
}
