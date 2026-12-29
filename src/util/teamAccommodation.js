const idOf = (value) =>
  value && typeof value === "object"
    ? String(value.id || value._id || "")
    : String(value || "");

const named = (value) => Boolean(String(value || "").trim());

const stayOf = (hasAccommodation, accommodation, accommodationNote) => {
  const needs = Boolean(hasAccommodation) || Boolean(idOf(accommodation));
  return {
    hasAccommodation: needs,
    accommodation: needs ? accommodation || null : null,
    accommodationNote: needs ? String(accommodationNote || "").trim() : "",
  };
};

const playerLabel = (player) =>
  [player?.firstName, player?.lastName]
    .map((part) => String(part || "").trim())
    .filter(Boolean)
    .join(" ") || "Player";

/** Players, manager, coach, and named caretakers with their own stays. */
export const listTeamStayPeople = (team) => {
  const people = [];
  const managerName = String(team?.managerName || team?.contactPersonName || "").trim();
  if (managerName) {
    people.push({
      key: "manager",
      kind: "manager",
      roleLabel: "Manager",
      name: managerName,
      number: String(team?.managerNumber || team?.contactPersonNumber || "").trim(),
      gender: team?.managerGender || "",
      ...stayOf(
        team?.managerHasAccommodation,
        team?.managerAccommodation,
        team?.managerAccommodationNote,
      ),
    });
  }
  if (named(team?.coachName)) {
    people.push({
      key: "coach",
      kind: "coach",
      roleLabel: "Coach",
      name: String(team.coachName).trim(),
      number: String(team?.coachNumber || "").trim(),
      gender: team?.coachGender || "",
      ...stayOf(
        team?.coachHasAccommodation,
        team?.coachAccommodation,
        team?.coachAccommodationNote,
      ),
    });
  }
  (Array.isArray(team?.caretakers) ? team.caretakers : []).forEach((caretaker, index) => {
    if (!named(caretaker?.name)) return;
    people.push({
      key: `caretaker-${index}`,
      kind: "caretaker",
      index,
      roleLabel: "Caretaker",
      name: String(caretaker.name).trim(),
      number: String(caretaker?.number || "").trim(),
      gender: caretaker?.gender || "",
      ...stayOf(
        caretaker?.hasAccommodation,
        caretaker?.accommodation,
        caretaker?.accommodationNote,
      ),
    });
  });

  const stays = new Map(
    (Array.isArray(team?.playerAccommodations) ? team.playerAccommodations : []).map(
      (entry) => [idOf(entry?.player), entry],
    ),
  );
  (Array.isArray(team?.players) ? team.players : []).forEach((player) => {
    const id = idOf(player);
    if (!id) return;
    const stay = stays.get(id) || {};
    const detail = player && typeof player === "object" ? player : null;
    people.push({
      key: `player-${id}`,
      kind: "player",
      playerId: id,
      roleLabel: "Player",
      name: detail ? playerLabel(detail) : "Player",
      number: detail?.mobile || "",
      gender: detail?.gender || "",
      ...stayOf(stay.hasAccommodation, stay.accommodation, stay.accommodationNote),
    });
  });
  return people;
};

/** Short listing label for a team's individual stays. */
export const teamAccommodationSummary = (team) => {
  const needing = listTeamStayPeople(team).filter((person) => person.hasAccommodation);
  if (!needing.length) {
    if (team?.hasAccommodation) {
      return {
        label: team?.accommodation?.name || "Yes",
        note: team?.accommodationNote || "",
      };
    }
    return { label: "", note: "" };
  }
  const names = [
    ...new Set(
      needing
        .map((person) =>
          person.accommodation && typeof person.accommodation === "object"
            ? person.accommodation.name
            : "",
        )
        .map((name) => String(name || "").trim())
        .filter(Boolean),
    ),
  ];
  return {
    label: names.length ? names.join(", ") : "Yes",
    note: `${needing.length} ${needing.length === 1 ? "person" : "people"}`,
  };
};
