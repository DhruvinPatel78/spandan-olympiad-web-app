import toPascalCase from "../toPascalCase";
import { getCouncilLabel, getRegionCode } from "../locationOptions";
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

const formatPlayerTeams = (teams) => {
  if (!Array.isArray(teams) || !teams.length) return "—";
  const labels = teams
    .map((team) =>
      typeof team === "string" ? team : String(team?.teamName || "").trim(),
    )
    .filter(Boolean);
  return labels.length ? labels.join(", ") : "—";
};

export const buildPlayerRecord = (player) => {
  const name = fullName(player);
  const teams = Array.isArray(player?.teams)
    ? player.teams
        .filter((team) => team && typeof team === "object")
        .map((team) => ({
          id: idOfRef(team),
          teamName: String(team?.teamName || "").trim(),
          teamType: String(team?.teamType || "").trim(),
          sportName: String(team?.sportName || team?.sport?.sportName || "").trim(),
          region: String(team?.region || "").trim(),
          photo: team?.photo || null,
        }))
    : [];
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
      { label: "Gender", value: toPascalCase(player?.gender) || "—" },
      { label: "Region", value: getRegionCode(player?.region) },
      { label: "Council", value: getCouncilLabel(player?.council) },
      {
        label: "Teams",
        value: formatPlayerTeams(player?.teams),
        fullWidth: true,
      },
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
    meta: { teams },
    extraTables: [],
  };
};

/* ---------------------------------- teams --------------------------------- */

const TEAM_PLAYER_COLUMNS = [
  { header: "#", key: "srNo", minWidth: 6 },
  { header: "Photo", key: "photo", type: "image", minWidth: 12 },
  { header: "Player Name", key: "name", minWidth: 20 },
  { header: "Role", key: "role", minWidth: 14 },
  { header: "Date of birth", key: "dateOfBirth", minWidth: 14 },
  { header: "Family ID", key: "familyId", minWidth: 12 },
  { header: "YSK No", key: "yskNo", minWidth: 14 },
  { header: "Mobile", key: "mobile", minWidth: 14 },
  { header: "Gender", key: "gender", minWidth: 10 },
  { header: "T-Shirt", key: "tShirtSize", minWidth: 10 },
];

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
      value: team?.hasAccommodation ? team?.accommodation?.name || "Yes" : "—",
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
    { label: "Region", value: getRegionCode(team?.region) },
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
        region: getRegionCode(team?.region),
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
          dateOfBirth: player.dateOfBirth || "",
          mobile: player.mobile || "",
          familyId: player.familyId || "",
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
            columns: TEAM_PLAYER_COLUMNS,
            rows: players.map((player, idx) => ({
              srNo: idx + 1,
              photo: player.photo || null,
              name: fullName(player) || "—",
              role: roleLabel(roleOf(player.id)),
              dateOfBirth: player.dateOfBirth || "—",
              familyId: player.familyId || "—",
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
            role:
              roleShort === "C"
                ? "Captain"
                : roleShort === "VC"
                  ? "Vice Captain"
                  : "Player",
            roleShort,
            dateOfBirth: p.dateOfBirth != null ? String(p.dateOfBirth) : "",
            mobile: p.mobile != null ? String(p.mobile) : "",
            familyId: p.familyId != null ? String(p.familyId) : "",
            yskNo: p.yskNo != null ? String(p.yskNo) : "",
            gender: toPascalCase(p.gender) || "",
            tShirtSize: p.tShirtSize != null ? String(p.tShirtSize) : "",
            photo: p.photo || null,
          };
        })
    : [];
  return {
    teamName: String(src.teamName || "—"),
    region: getRegionCode(src.region),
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

/**
 * Builds Excel player roster tables for Team 1 & Team 2 of a single Event.
 */
export const buildEventExtraTables = (event, team1Full, team2Full) => {
  const teams = [
    { slot: "Team 1", team: normalizeMatchTeam(team1Full, event?.team1) },
    { slot: "Team 2", team: normalizeMatchTeam(team2Full, event?.team2) },
  ];

  return teams.map(({ slot, team }) => {
    const teamTitle = team.teamName && team.teamName !== "—" ? team.teamName : slot;
    const players = Array.isArray(team.players) ? team.players : [];
    return {
      title: `${slot}: ${teamTitle} (${players.length})`,
      sheetName: teamTitle,
      subtitle: `${slot}: ${teamTitle} — Players Records - [Total - ${players.length}]`,
      columns: TEAM_PLAYER_COLUMNS,
      rows: players.map((player, idx) => ({
        srNo: idx + 1,
        photo: player.photo || null,
        name: player.name || "—",
        role: player.role || "Player",
        dateOfBirth: player.dateOfBirth || "—",
        familyId: player.familyId || "—",
        yskNo: player.yskNo || "—",
        mobile: player.mobile || "—",
        gender: player.gender || "—",
        tShirtSize: player.tShirtSize || "—",
      })),
    };
  });
};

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
  const team1Full = teamsById[team1Id] || null;
  const team2Full = teamsById[team2Id] || null;
  return {
    recordType: "event",
    title: event?.eventName || "Event details",
    subtitle: `${teamLabel(event?.team1)} vs ${teamLabel(event?.team2)}`,
    badge: eventStatusText(event),
    items: buildEventItems(event),
    images: [],
    meta: {
      matchData: buildEventMatchData(event, team1Full, team2Full),
    },
    extraTables: buildEventExtraTables(event, team1Full, team2Full),
  };
};

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const MONTH_NAMES_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const MONTH_NAMES_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const parseEventDateParts = (value) => {
  if (!value) {
    return {
      timestamp: Number.POSITIVE_INFINITY,
      dateKey: "9999-99-99",
      dateTabLabel: "Date TBA",
      dateHeaderLabel: "Date To Be Announced",
      timeLabel: "—",
    };
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return {
      timestamp: Number.POSITIVE_INFINITY,
      dateKey: "9999-99-99",
      dateTabLabel: "Date TBA",
      dateHeaderLabel: "Date To Be Announced",
      timeLabel: "—",
    };
  }
  const pad2 = (n) => String(n).padStart(2, "0");
  const yyyy = date.getFullYear();
  const mm = pad2(date.getMonth() + 1);
  const dd = pad2(date.getDate());
  const weekday = WEEKDAY_NAMES[date.getDay()];
  const monthShort = MONTH_NAMES_SHORT[date.getMonth()];
  const monthLong = MONTH_NAMES_LONG[date.getMonth()];
  const hours24 = date.getHours();
  const hours12 = hours24 % 12 || 12;
  const mins = pad2(date.getMinutes());
  const ampm = hours24 >= 12 ? "PM" : "AM";

  return {
    timestamp: date.getTime(),
    dateKey: `${yyyy}-${mm}-${dd}`,
    dateTabLabel: `${dd} ${monthShort} ${yyyy}`,
    dateHeaderLabel: `${weekday}, ${dd} ${monthLong} ${yyyy}`,
    timeLabel: `${pad2(hours12)}:${mins} ${ampm}`,
  };
};

/**
 * Columns for Event bulk Excel & list exports
 * (excludes Status, Team 1 checked in, Team 2 checked in, Event started, Event ended).
 */
export const EVENT_EXPORT_COLUMNS = [
  { header: "#", key: "srNo", minWidth: 6, pdfWidth: 8 },
  { header: "Event Name", key: "eventName", minWidth: 20 },
  { header: "Summary", key: "summary", minWidth: 26 },
  { header: "Start", key: "start", minWidth: 20 },
  { header: "Event type", key: "eventType", minWidth: 12 },
  { header: "Sport", key: "sport", minWidth: 14 },
  { header: "Ground", key: "ground", minWidth: 16 },
  { header: "Team 1", key: "team1", minWidth: 18 },
  { header: "Team 2", key: "team2", minWidth: 18 },
  { header: "Winning team", key: "winningTeam", minWidth: 18 },
];

const buildEventListRow = (event, index) => {
  const team1Name = teamLabel(event?.team1);
  const team2Name = teamLabel(event?.team2);
  const dateParts = parseEventDateParts(event?.eventStartDateTime);
  return {
    srNo: index + 1,
    eventName: cellText(event?.eventName),
    summary: `${team1Name} vs ${team2Name}`,
    start: formatEventDateTime(event?.eventStartDateTime),
    time: dateParts.timeLabel,
    eventType: toPascalCase(event?.eventType) || "—",
    sport: sportLabel(event?.sport),
    ground: cellText(event?.eventGround),
    team1: team1Name,
    team2: team2Name,
    winningTeam: teamLabel(event?.winningTeam),
    // Only set for ended events that have a recorded winner (used by the PDF fixture cards).
    winnerName:
      event?.eventEnd && event?.winningTeam ? teamLabel(event.winningTeam) : "",
  };
};

/**
 * Divides events chronologically by Date, and within each Date divides by Sport
 * (sorted alphabetically by sport name, "Other" last), preserving chronological
 * time ordering within each sport.
 */
export const buildEventScheduleSections = (events = []) => {
  const enriched = events.map((event) => {
    const parts = parseEventDateParts(event?.eventStartDateTime);
    const rawSport = String(event?.sport?.sportName || "").trim();
    const sportName = rawSport || "Other";
    return { event, parts, sportName };
  });

  enriched.sort((a, b) => {
    if (a.parts.timestamp !== b.parts.timestamp) {
      return a.parts.timestamp - b.parts.timestamp;
    }
    return String(a.event?.eventName || "").localeCompare(
      String(b.event?.eventName || ""),
    );
  });

  const dateMap = new Map();
  enriched.forEach((entry) => {
    const { parts, sportName, event } = entry;
    if (!dateMap.has(parts.dateKey)) {
      dateMap.set(parts.dateKey, {
        dateKey: parts.dateKey,
        dateTabLabel: parts.dateTabLabel,
        dateHeaderLabel: parts.dateHeaderLabel,
        sportsMap: new Map(),
      });
    }
    const dateBucket = dateMap.get(parts.dateKey);
    const sportKey = sportName.toLowerCase();
    if (!dateBucket.sportsMap.has(sportKey)) {
      dateBucket.sportsMap.set(sportKey, { sportName, events: [] });
    }
    dateBucket.sportsMap.get(sportKey).events.push(event);
  });

  return Array.from(dateMap.values())
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey))
    .map(({ dateKey, dateTabLabel, dateHeaderLabel, sportsMap }) => {
      const sports = Array.from(sportsMap.values())
        .sort((a, b) => {
          const aOther = a.sportName.toLowerCase() === "other";
          const bOther = b.sportName.toLowerCase() === "other";
          if (aOther !== bOther) return aOther ? 1 : -1;
          return a.sportName.localeCompare(b.sportName);
        })
        .map(({ sportName, events: sportEvents }) => ({
          sportName,
          events: sportEvents,
          rows: sportEvents.map(buildEventListRow),
        }));

      const totalEvents = sports.reduce((sum, s) => sum + s.rows.length, 0);
      return {
        dateKey,
        dateTabLabel,
        dateHeaderLabel,
        totalEvents,
        sports,
      };
    });
};

/**
 * Builds the Events Excel workbook divided by Date (one tab per Date), and
 * within each Date tab divided into Sport sections.
 */
export const buildEventSheets = (events = []) => {
  const dateSections = buildEventScheduleSections(events);
  return dateSections.map(({ dateTabLabel, totalEvents, sports }) => {
    const rows = [];
    sports.forEach(({ sportName, rows: sportRows }) => {
      rows.push({
        __sectionTitle: `${sportName.toUpperCase()}  —  ${sportRows.length} ${
          sportRows.length === 1 ? "Event" : "Events"
        }`,
      });
      sportRows.forEach((row) => rows.push(row));
    });

    return {
      name: dateTabLabel,
      title: `Events & Fixtures Report - ${dateTabLabel}`,
      subtitle: `${dateTabLabel} Events Records - [Total - ${totalEvents}]`,
      columns: EVENT_EXPORT_COLUMNS,
      rows,
      totalCount: totalEvents,
      centerCols: [0, 4],
    };
  });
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
  { header: "Teams", key: "teamCount", minWidth: 8, pdfWidth: 14 },
];

export const buildAccommodationRow = (accommodation, index, teamCount = 0) => ({
  srNo: index + 1,
  name: accommodation?.name || "—",
  address: accommodation?.address || "—",
  contactPersonName: accommodation?.contactPersonName || "—",
  contactPersonNumber: accommodation?.contactPersonNumber || "—",
  teamCount: String(teamCount),
});

/** Columns of the "teams staying at this accommodation" tables. */
export const ACCOMMODATION_TEAM_COLUMNS = [
  { header: "#", key: "srNo", minWidth: 6, pdfWidth: 8 },
  { header: "Team Name", key: "teamName", minWidth: 22 },
  { header: "Sport", key: "sport", minWidth: 13 },
  { header: "Region", key: "region", minWidth: 10, pdfWidth: 14 },
  { header: "Contact person", key: "contactPersonName", minWidth: 18 },
  { header: "Contact number", key: "contactPersonNumber", minWidth: 15 },
  { header: "Players", key: "totalPlayers", minWidth: 9, pdfWidth: 14 },
  { header: "Accommodation note", key: "accommodationNote", minWidth: 30 },
];

const buildAccommodationTeamRow = (team, index) => ({
  srNo: index + 1,
  teamName: cellText(team?.teamName),
  sport: cellText(team?.sport?.sportName),
  region: cellText(getRegionCode(team?.region)),
  contactPersonName: cellText(team?.contactPersonName),
  contactPersonNumber: cellText(team?.contactPersonNumber),
  totalPlayers: String(Array.isArray(team?.players) ? team.players.length : 0),
  accommodationNote: cellText(team?.accommodationNote),
});

/**
 * Accommodations report data: the accommodations list (with a team count) plus,
 * per accommodation that has teams, those teams with their accommodation note.
 */
export const buildAccommodationReport = (accommodations = [], teams = []) => {
  const byAccommodation = new Map();
  teams.forEach((team) => {
    if (!team?.hasAccommodation) return;
    const id = String(idOfRef(team.accommodation) || "");
    if (!id) return;
    if (!byAccommodation.has(id)) byAccommodation.set(id, []);
    byAccommodation.get(id).push(team);
  });

  const sections = [];
  const listRows = accommodations.map((accommodation, index) => {
    const accommodationTeams = [
      ...(byAccommodation.get(String(idOfRef(accommodation) || "")) || []),
    ].sort((a, b) => String(a?.teamName || "").localeCompare(String(b?.teamName || "")));
    if (accommodationTeams.length) {
      sections.push({
        name: accommodation?.name || "—",
        address: accommodation?.address || "",
        teams: accommodationTeams,
        rows: accommodationTeams.map(buildAccommodationTeamRow),
      });
    }
    return buildAccommodationRow(accommodation, index, accommodationTeams.length);
  });

  const totalTeams = sections.reduce((sum, section) => sum + section.rows.length, 0);
  return { listRows, sections, totalTeams };
};

/** Excel: sheet 1 = accommodations list, then one sheet per accommodation with its teams. */
export const buildAccommodationSheets = (report) => {
  const sheets = [
    {
      name: "Accommodations",
      title: "Accommodations Report",
      subtitle: `Accommodations Records - [Total - ${report.listRows.length}]`,
      columns: ACCOMMODATION_EXPORT_COLUMNS,
      rows: report.listRows,
      centerCols: [0, 5],
    },
  ];

  report.sections.forEach((section) => {
    const count = section.rows.length;
    sheets.push({
      name: section.name,
      title: section.name,
      subtitle: `${section.name}${section.address ? ` — ${section.address}` : ""} - [Total - ${count} ${
        count === 1 ? "Team" : "Teams"
      }]`,
      columns: ACCOMMODATION_TEAM_COLUMNS,
      rows: section.rows,
      centerCols: [0, 6],
    });
  });

  return sheets;
};

export const TEAM_EXPORT_COLUMNS = [
  { header: "#", key: "srNo", minWidth: 6, pdfWidth: 7 },
  { header: "Photo", key: "__photo", type: "image", minWidth: 11, pdfWidth: 14 },
  { header: "Team Name", key: "teamName", minWidth: 20 },
  { header: "Team type", key: "teamType", minWidth: 11 },
  { header: "Sport", key: "sport", minWidth: 13 },
  { header: "Region", key: "region", minWidth: 10, pdfWidth: 11 },
  { header: "Sponsor / Council / Captain / VC", key: "teamMeta", minWidth: 28 },
  { header: "Contact person", key: "contactPersonName", minWidth: 16 },
  { header: "Contact number", key: "contactPersonNumber", minWidth: 14 },
  { header: "Total players", key: "totalPlayers", minWidth: 12, pdfWidth: 11 },
  { header: "Accommodation", key: "accommodation", minWidth: 15 },
  { header: "Accommodation note", key: "accommodationNote", minWidth: 18 },
];

/**
 * Groups teams by sport (sorted alphabetically by sport name, "Other" last)
 * while preserving team ordering within each sport.
 */
export const groupTeamsBySport = (teams = []) => {
  const map = new Map();
  teams.forEach((team) => {
    const rawSport = String(team?.sport?.sportName || "").trim();
    const sportName = rawSport || "Other";
    const key = sportName.toLowerCase();
    if (!map.has(key)) {
      map.set(key, { sportName, teams: [] });
    }
    map.get(key).teams.push(team);
  });

  return Array.from(map.values()).sort((a, b) => {
    const aOther = a.sportName.toLowerCase() === "other";
    const bOther = b.sportName.toLowerCase() === "other";
    if (aOther !== bOther) return aOther ? 1 : -1;
    return a.sportName.localeCompare(b.sportName);
  });
};

const buildTeamListRow = (team, index) => {
  const players = Array.isArray(team?.players)
    ? team.players.filter((player) => player && typeof player === "object")
    : [];
  const mergedDetails = [
    `Sponsor: ${cellText(team?.sponsor)}`,
    `Council: ${cellText(getCouncilLabel(team?.council))}`,
    `Captain: ${cellText(team?.captain)}`,
    `Vice captain: ${cellText(team?.viceCaptain)}`,
  ].join("\n");

  return {
    srNo: index + 1,
    __photo:
      team?.photo?.url || team?.photo?.awsId
        ? { url: team.photo.url || "", awsId: team.photo.awsId || "" }
        : null,
    teamName: cellText(team?.teamName),
    teamType: toPascalCase(team?.teamType) || "—",
    sport: cellText(team?.sport?.sportName),
    region: cellText(getRegionCode(team?.region)),
    teamMeta: mergedDetails,
    contactPersonName: cellText(team?.contactPersonName),
    contactPersonNumber: cellText(team?.contactPersonNumber),
    totalPlayers: String(players.length),
    accommodation: team?.hasAccommodation
      ? cellText(team?.accommodation?.name || "Yes")
      : "—",
    accommodationNote: team?.hasAccommodation
      ? cellText(team?.accommodationNote)
      : "—",
  };
};

/**
 * Builds sport-grouped Teams data used by both PDF (per-sport Teams table followed
 * by each particular team's Players poster) and Excel (per-sport Teams + Players tabs).
 */
export const buildTeamSportSections = (teams = []) =>
  groupTeamsBySport(teams).map(({ sportName, teams: sportTeams }) => ({
    sportName,
    teams: sportTeams,
    records: sportTeams.map(buildTeamRecord),
    rows: sportTeams.map(buildTeamListRow),
  }));

/**
 * Builds the Teams Excel workbook sheets divided by sport:
 * for each sport, first `<Sport> - Teams` list, then one sheet tab per team
 * listing that team's players (matching the PDF structure).
 */
export const buildTeamSheets = (teams = []) => {
  const sections = buildTeamSportSections(teams);
  const sheets = [];

  sections.forEach(({ sportName, records, rows }) => {
    sheets.push({
      name: `${sportName} - Teams`,
      title: `${sportName} Teams Report`,
      subtitle: `${sportName} Teams Records - [Total - ${rows.length}]`,
      columns: TEAM_EXPORT_COLUMNS,
      rows,
      centerCols: [0, 9],
    });

    records.forEach((record) => {
      const table = (record.extraTables || []).find(
        (entry) => entry.sheetName === "Players",
      );
      const teamName = cellText(record.title);
      const teamMeta = record.meta?.team || {};
      const playerRows = table?.rows || [];
      const metaParts = [
        sportName,
        teamMeta.region,
        teamMeta.council,
        teamMeta.captain ? `Captain: ${teamMeta.captain}` : "",
      ].filter(Boolean);

      sheets.push({
        name: teamName === "—" ? "Team Players" : teamName,
        title: `${teamName} Players`,
        subtitle: `${metaParts.join(" • ")} — Players [Total - ${playerRows.length}]`,
        columns: table?.columns || TEAM_PLAYER_COLUMNS,
        rows: playerRows,
        centerCols: [0],
      });
    });
  });

  return sheets;
};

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
  childSheetName,
  includePhoto = false,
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
    { header: "#", key: "srNo", minWidth: 6, pdfWidth: 7 },
    ...(includePhoto
      ? [{ header: "Photo", key: "__photo", type: "image", minWidth: 11, pdfWidth: 18 }]
      : []),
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
    const headerImage = includePhoto
      ? (record.images || []).find((img) => img.placement === "header") ||
        record.images?.[0] ||
        null
      : null;
    const row = {
      srNo: index + 1,
      ...(includePhoto
        ? {
            __photo: headerImage
              ? { url: headerImage.url || "", awsId: headerImage.awsId || "" }
              : null,
          }
        : {}),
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
        ...template.columns.filter((col) => col.key !== "srNo"),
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
