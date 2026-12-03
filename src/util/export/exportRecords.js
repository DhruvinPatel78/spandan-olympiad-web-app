import toPascalCase from "../toPascalCase";
import { getCouncilLabel, getRegionLabel } from "../locationOptions";
import { findPlayerIdByName } from "../teamCaptain";

/**
 * Single source of truth for the "details card" payload of every exportable module.
 * The detail modals (single record export) and the Export button (bulk export)
 * both use these builders, so the PDF/Excel content always matches.
 */

/* ----------------------------- shared helpers ----------------------------- */

export const teamLabel = (team) => {
  if (!team) return "—";
  if (typeof team === "object") return team.teamName || "—";
  return String(team);
};

export const sportLabel = (sport) => {
  if (!sport) return "—";
  if (typeof sport === "object") return sport.sportName || "—";
  return String(sport);
};

export const formatEventDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString();
};

export const eventStatusText = (event) => {
  if (event?.eventEnd) return "Ended";
  if (event?.eventStarted) return "Started";
  return "Scheduled";
};

const fullName = (person) =>
  `${person?.firstName || ""} ${person?.lastName || ""}`.trim();

const idOfRef = (value) =>
  typeof value === "string" ? value : value?.id || value?._id || "";

/* --------------------------------- players -------------------------------- */

export const buildPlayerRecord = (player) => {
  const name = fullName(player);
  return {
    recordType: "player",
    title: name || "Player details",
    subtitle: "",
    badge: toPascalCase(player?.gender),
    items: [
      { label: "Mobile", value: player?.mobile },
      { label: "Date of birth", value: player?.dateOfBirth },
      { label: "Family ID", value: player?.familyId },
      { label: "YSK No", value: player?.yskNo },
      { label: "T-shirt size", value: player?.tShirtSize },
      { label: "Gender", value: player?.gender },
      { label: "Region", value: getRegionLabel(player?.region) },
      { label: "Council", value: getCouncilLabel(player?.council) },
    ],
    // Aadhaar is intentionally never exported.
    images:
      player?.photo?.url || player?.photo?.awsId
        ? [
            {
              label: "Player Photo",
              url: player.photo.url,
              awsId: player.photo.awsId,
              placement: "header",
            },
          ]
        : [],
    meta: null,
    extraTables: [],
  };
};

/* ---------------------------------- teams --------------------------------- */

export const buildTeamRecord = (team) => {
  const players = Array.isArray(team?.players)
    ? team.players.filter((player) => player && typeof player === "object")
    : [];
  const captainId = findPlayerIdByName(players, team?.captain);
  const viceCaptainId = findPlayerIdByName(players, team?.viceCaptain);

  const roleOf = (playerId) => {
    if (captainId && String(playerId) === String(captainId)) return "captain";
    if (viceCaptainId && String(playerId) === String(viceCaptainId)) {
      return "viceCaptain";
    }
    return null;
  };

  const items = [
    { label: "Team type", value: toPascalCase(team?.teamType) || "—" },
    { label: "Sport", value: team?.sport?.sportName || "—" },
    { label: "Sponsor", value: team?.sponsor },
    {
      label: "Accommodation",
      value: team?.hasAccommodation ? team?.accommodation?.name || "Yes" : "No",
    },
    ...(team?.hasAccommodation && team?.accommodation?.address
      ? [
          {
            label: "Accommodation address",
            value: team.accommodation.address,
            fullWidth: true,
          },
        ]
      : []),
    ...(team?.hasAccommodation && team?.accommodationNote
      ? [
          {
            label: "Accommodation note",
            value: team.accommodationNote,
            fullWidth: true,
          },
        ]
      : []),
    { label: "Region", value: getRegionLabel(team?.region) },
    { label: "Council", value: getCouncilLabel(team?.council) },
    { label: "Captain", value: team?.captain },
    { label: "Vice captain", value: team?.viceCaptain },
    { label: "Contact person", value: team?.contactPersonName },
    { label: "Contact number", value: team?.contactPersonNumber },
    { label: "Total players", value: String(players.length) },
  ];

  const roleLabel = (role) =>
    role === "captain" ? "Captain" : role === "viceCaptain" ? "Vice Captain" : "Player";

  return {
    recordType: "team",
    title: team?.teamName || "Team details",
    subtitle: "",
    badge: "",
    items,
    images:
      team?.photo?.url || team?.photo?.awsId
        ? [
            {
              label: "Team Photo",
              url: team.photo.url,
              awsId: team.photo.awsId,
              placement: "header",
            },
          ]
        : [],
    meta: {
      team: {
        teamName: team?.teamName,
        teamType: toPascalCase(team?.teamType),
        sportName: team?.sport?.sportName || "",
        sponsor: team?.sponsor || "",
        region: getRegionLabel(team?.region),
        council: getCouncilLabel(team?.council),
        captain: team?.captain || "",
        viceCaptain: team?.viceCaptain || "",
        contactPersonName: team?.contactPersonName || "",
        contactPersonNumber: team?.contactPersonNumber || "",
        photo: team?.photo || null,
      },
      players: players.map((player) => {
        const role = roleOf(player.id);
        return {
          id: player.id,
          name: fullName(player) || "—",
          role:
            role === "captain"
              ? "CAPTAIN"
              : role === "viceCaptain"
                ? "VICE CAPTAIN"
                : "PLAYER",
          roleShort: role === "captain" ? "C" : role === "viceCaptain" ? "VC" : "",
          mobile: player.mobile || "",
          yskNo: player.yskNo || "",
          tShirtSize: player.tShirtSize || "",
          gender: toPascalCase(player.gender) || "",
          photo: player.photo || null,
        };
      }),
    },
    extraTables: players.length
      ? [
          {
            title: `Team Players (${players.length})`,
            sheetName: "Players",
            columns: [
              { header: "#", key: "srNo", minWidth: 6 },
              { header: "Photo", key: "photo", type: "image", minWidth: 12 },
              { header: "Player Name", key: "name", minWidth: 20 },
              { header: "Role", key: "role", minWidth: 14 },
              { header: "YSK No", key: "yskNo", minWidth: 14 },
              { header: "Mobile", key: "mobile", minWidth: 14 },
              { header: "Gender", key: "gender", minWidth: 10 },
              { header: "T-Shirt", key: "tShirtSize", minWidth: 10 },
            ],
            rows: players.map((player, idx) => ({
              srNo: idx + 1,
              photo: player.photo || null,
              name: fullName(player) || "—",
              role: roleLabel(roleOf(player.id)),
              yskNo: player.yskNo || "—",
              mobile: player.mobile || "—",
              gender: toPascalCase(player.gender) || "—",
              tShirtSize: player.tShirtSize || "—",
            })),
          },
        ]
      : [],
  };
};

/* ---------------------------------- events -------------------------------- */

const normalizeMatchTeam = (full, fallback) => {
  const src =
    (full && typeof full === "object" ? full : null) ||
    (fallback && typeof fallback === "object" ? fallback : {});
  const capId = String(src.captainId || src.captain || "").trim().toLowerCase();
  const vcId = String(src.viceCaptainId || src.viceCaptain || "").trim().toLowerCase();
  const players = Array.isArray(src.players)
    ? src.players
        .filter((p) => p && typeof p === "object")
        .map((p) => {
          const name = fullName(p) || "—";
          const pId = String(p.id || p._id || "").trim().toLowerCase();
          const pNameLower = name.toLowerCase();
          let roleShort = "";
          if ((pId && pId === capId) || (capId && pNameLower === capId)) {
            roleShort = "C";
          } else if ((pId && pId === vcId) || (vcId && pNameLower === vcId)) {
            roleShort = "VC";
          }
          return {
            id: p.id || p._id,
            name,
            roleShort,
            mobile: p.mobile != null ? String(p.mobile) : "",
            yskNo: p.yskNo != null ? String(p.yskNo) : "",
            tShirtSize: p.tShirtSize != null ? String(p.tShirtSize) : "",
            photo: p.photo || null,
          };
        })
    : [];
  return {
    teamName: String(src.teamName || "—"),
    region: getRegionLabel(src.region),
    council: getCouncilLabel(src.council),
    captain: src.captain != null ? String(src.captain) : "",
    viceCaptain: src.viceCaptain != null ? String(src.viceCaptain) : "",
    contactPersonName:
      src.contactPersonName != null ? String(src.contactPersonName) : "",
    contactPersonNumber:
      src.contactPersonNumber != null ? String(src.contactPersonNumber) : "",
    photo: src.photo || null,
    players,
  };
};

/** Match data used by the match-day poster (needs both teams with their players). */
export const buildEventMatchData = (event, team1Full, team2Full) => ({
  eventName: event?.eventName || "",
  eventType: toPascalCase(event?.eventType) || "",
  sportName: sportLabel(event?.sport),
  ground: event?.eventGround || "—",
  startDateTime: formatEventDateTime(event?.eventStartDateTime),
  isTeam1CheckedIn: Boolean(event?.isTeam1CheckedIn),
  isTeam2CheckedIn: Boolean(event?.isTeam2CheckedIn),
  eventStarted: Boolean(event?.eventStarted),
  eventEnd: Boolean(event?.eventEnd),
  winningTeam: teamLabel(event?.winningTeam),
  team1: normalizeMatchTeam(team1Full, event?.team1),
  team2: normalizeMatchTeam(team2Full, event?.team2),
});

export const getEventTeamIds = (event) => ({
  team1Id: String(idOfRef(event?.team1) || ""),
  team2Id: String(idOfRef(event?.team2) || ""),
});

export const buildEventItems = (event) => [
  { label: "Start", value: formatEventDateTime(event?.eventStartDateTime) },
  { label: "Event type", value: toPascalCase(event?.eventType) || "—" },
  { label: "Sport", value: sportLabel(event?.sport) },
  { label: "Ground", value: event?.eventGround },
  { label: "Team 1", value: teamLabel(event?.team1) },
  { label: "Team 2", value: teamLabel(event?.team2) },
  { label: "Team 1 checked in", value: event?.isTeam1CheckedIn ? "Yes" : "No" },
  { label: "Team 2 checked in", value: event?.isTeam2CheckedIn ? "Yes" : "No" },
  { label: "Event started", value: event?.eventStarted ? "Yes" : "No" },
  { label: "Event ended", value: event?.eventEnd ? "Yes" : "No" },
  { label: "Winning team", value: teamLabel(event?.winningTeam), fullWidth: true },
];

/**
 * @param {object} event list/detail event row
 * @param {object} [teamsById] map of full teams (with players) keyed by team id
 */
export const buildEventRecord = (event, teamsById = {}) => {
  const { team1Id, team2Id } = getEventTeamIds(event);
  return {
    recordType: "event",
    title: event?.eventName || "Event details",
    subtitle: `${teamLabel(event?.team1)} vs ${teamLabel(event?.team2)}`,
    badge: eventStatusText(event),
    items: buildEventItems(event),
    images: [],
    meta: {
      matchData: buildEventMatchData(
        event,
        teamsById[team1Id] || null,
        teamsById[team2Id] || null,
      ),
    },
    extraTables: [],
  };
};

/* ----------------------- tabular modules (users, etc.) --------------------- */

const formatDateOnly = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString();
};

export const USER_EXPORT_COLUMNS = [
  { header: "#", key: "srNo", minWidth: 6, pdfWidth: 12 },
  { header: "Name", key: "name", minWidth: 22 },
  { header: "Username", key: "userName", minWidth: 18 },
  { header: "Mobile", key: "mobile", minWidth: 15 },
  { header: "City", key: "city", minWidth: 14 },
  { header: "User Type", key: "userType", minWidth: 12 },
  { header: "Status", key: "status", minWidth: 11 },
  { header: "Allowed", key: "allowed", minWidth: 10 },
  { header: "Created", key: "createdAt", minWidth: 20 },
];

/** Passwords/tokens are never part of a user row (the API strips them as well). */
export const buildUserRow = (user, index) => ({
  srNo: index + 1,
  name:
    `${user?.firstName || user?.name || ""} ${user?.lastName || ""}`.trim() || "—",
  userName: user?.userName || "—",
  mobile: user?.mobile || "—",
  city: user?.city || "—",
  userType: toPascalCase(user?.userType || user?.role) || "—",
  status: user?.active === false ? "Inactive" : "Active",
  allowed: user?.allowed === false ? "No" : "Yes",
  createdAt: formatDateOnly(user?.createdAt),
});

export const ACCOMMODATION_EXPORT_COLUMNS = [
  { header: "#", key: "srNo", minWidth: 6, pdfWidth: 12 },
  { header: "Name", key: "name", minWidth: 24 },
  { header: "Address", key: "address", minWidth: 40 },
  { header: "Contact Person", key: "contactPersonName", minWidth: 20 },
  { header: "Contact Number", key: "contactPersonNumber", minWidth: 16 },
];

export const buildAccommodationRow = (accommodation, index) => ({
  srNo: index + 1,
  name: accommodation?.name || "—",
  address: accommodation?.address || "—",
  contactPersonName: accommodation?.contactPersonName || "—",
  contactPersonNumber: accommodation?.contactPersonNumber || "—",
});

/* ------------------------- records -> Excel sheets ------------------------- */

const cellText = (value) => {
  const text = String(value ?? "").trim();
  return text || "—";
};

/**
 * Turns card records into styled-sheet definitions: one row per record
 * (columns come from the details-card fields), plus an optional child sheet
 * (e.g. every team's players).
 */
export const recordsToSheets = ({
  records = [],
  sheetName,
  title,
  nameHeader,
  totalLabel,
  childSheetName,
  // Header for the card badge column; `null` omits it (e.g. players, where the
  // badge only repeats the Gender column).
  badgeHeader = "Status",
}) => {
  const itemLabels = [];
  records.forEach((record) => {
    (record.items || []).forEach((item) => {
      if (!itemLabels.includes(item.label)) itemLabels.push(item.label);
    });
  });
  const hasSubtitle = records.some((record) => record.subtitle);
  const hasBadge = badgeHeader !== null && records.some((record) => record.badge);

  const columns = [
    { header: "#", key: "srNo", minWidth: 6, pdfWidth: 10 },
    { header: nameHeader, key: "__name", minWidth: 24 },
    ...(hasSubtitle ? [{ header: "Summary", key: "__subtitle", minWidth: 28 }] : []),
    ...(hasBadge ? [{ header: badgeHeader, key: "__badge", minWidth: 12 }] : []),
    ...itemLabels.map((label, idx) => ({
      header: label,
      key: `item_${idx}`,
      minWidth: 14,
    })),
  ];

  const rows = records.map((record, index) => {
    const row = {
      srNo: index + 1,
      __name: cellText(record.title),
      __subtitle: cellText(record.subtitle),
      __badge: cellText(record.badge),
    };
    itemLabels.forEach((label, idx) => {
      const item = (record.items || []).find((entry) => entry.label === label);
      row[`item_${idx}`] = cellText(item?.value);
    });
    return row;
  });

  const sheets = [
    {
      name: sheetName,
      title,
      columns,
      rows,
      totalLabel,
      centerCols: [0],
    },
  ];

  if (childSheetName) {
    const childTables = records
      .map((record) =>
        (record.extraTables || []).find((table) => table.sheetName === childSheetName),
      )
      .filter(Boolean);
    const template = childTables[0];
    if (template) {
      const childColumns = [
        { header: "#", key: "__srNo", minWidth: 6 },
        { header: nameHeader, key: "__parent", minWidth: 24 },
        ...template.columns.filter(
          (col) => col.type !== "image" && col.key !== "srNo",
        ),
      ];
      const childRows = [];
      records.forEach((record) => {
        const table = (record.extraTables || []).find(
          (entry) => entry.sheetName === childSheetName,
        );
        (table?.rows || []).forEach((row) => {
          childRows.push({
            ...row,
            __srNo: childRows.length + 1,
            __parent: cellText(record.title),
          });
        });
      });
      sheets.push({
        name: childSheetName,
        title: `${title} — ${childSheetName}`,
        columns: childColumns,
        rows: childRows,
        centerCols: [0],
      });
    }
  }

  return sheets;
};
