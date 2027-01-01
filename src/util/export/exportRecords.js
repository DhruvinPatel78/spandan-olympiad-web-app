import { formatDisplayDate } from "../formatDate";
import toPascalCase from "../toPascalCase";
import {
  getCouncilLabel,
  getRegionCode,
  getRegionLabel,
  getRegionShortName,
} from "../locationOptions";
import { findPlayerIdByName } from "../teamCaptain";
import { teamAccommodationSummary } from "../teamAccommodation";
import {
  formatTravelTime,
  toDateInputValue,
  toTimeInputValue,
} from "../travelUtils";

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

/** Formats t-shirt size + count for tables/PDFs, e.g. `XL - (2)`. */
export const formatTShirtLabel = (size, count) => {
  const label = String(size || "").trim();
  if (!label) return "—";
  const qty = Math.max(1, Math.floor(Number(count) || 1));
  return `${label} - (${qty})`;
};

/** Completed years from a date of birth to today; "" when the date is missing or invalid. */
export const ageInYears = (dateOfBirth) => {
  if (!dateOfBirth) return "";
  const iso = String(dateOfBirth).match(/^(\d{4})-(\d{2})-(\d{2})/);
  const dob = iso
    ? new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]))
    : new Date(dateOfBirth);
  if (Number.isNaN(dob.getTime())) return "";
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const beforeBirthday =
    today.getMonth() < dob.getMonth() ||
    (today.getMonth() === dob.getMonth() && today.getDate() < dob.getDate());
  if (beforeBirthday) age -= 1;
  return age >= 0 ? age : "";
};

/** Excel cells: size and quantity in their own columns. */
const tShirtExcelCells = (size, count) => {
  const label = String(size || "").trim();
  if (!label) return { tShirtSize: "—", tShirtQuantity: "—" };
  const qty = Math.max(1, Math.floor(Number(count) || 1));
  return { tShirtSize: label, tShirtQuantity: String(qty) };
};

/** Detail items may list extra Excel-only columns (PDF/UI keep `label`/`value`). */
export const excelItemParts = (item) =>
  Array.isArray(item?.excel) && item.excel.length ? item.excel : [item];

const fullName = (person) =>
  [person?.firstName, person?.middleName, person?.lastName]
    .map((part) => String(part || "").trim())
    .filter(Boolean)
    .join(" ");

/** Player cards in PDFs show first + last name only. */
const cardName = (person) =>
  [person?.firstName, person?.lastName]
    .map((part) => String(part || "").trim())
    .filter(Boolean)
    .join(" ");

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
  const shirt = tShirtExcelCells(player?.tShirtSize, player?.tShirtQuantity);
  return {
    recordType: "player",
    title: name || "Player details",
    subtitle: "",
    badge: toPascalCase(player?.gender),
    items: [
      { label: "Middle name", value: player?.middleName || "—" },
      { label: "Mobile", value: player?.mobile },
      { label: "Date of birth", value: formatDisplayDate(player?.dateOfBirth) },
      { label: "Family ID", value: player?.familyId },
      { label: "YSK No", value: player?.yskNo },
      {
        label: "T-shirt",
        value: formatTShirtLabel(player?.tShirtSize, player?.tShirtQuantity),
        excel: [
          { label: "T-shirt size", value: shirt.tShirtSize },
          { label: "T-shirt Quantity", value: shirt.tShirtQuantity },
        ],
      },
      { label: "Gender", value: toPascalCase(player?.gender) || "—" },
      { label: "Region", value: getRegionCode(player?.region) },
      { label: "Council", value: getCouncilLabel(player?.council) },
      { label: "Remarks", value: player?.remarks || "—", fullWidth: true },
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
  { header: "T-shirt size", key: "tShirtSize", minWidth: 12 },
  { header: "T-shirt Quantity", key: "tShirtQuantity", minWidth: 16 },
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
  const leaderCardName = (playerId, fallback) => {
    const player = playerId
      ? players.find((item) => String(item.id) === String(playerId))
      : null;
    return (player && cardName(player)) || fallback || "";
  };

  const items = [
    { label: "Team type", value: toPascalCase(team?.teamType) || "—" },
    { label: "Sport", value: team?.sport?.sportName || "—" },
    { label: "Sponsor", value: team?.sponsor },
    {
      label: "Accommodation",
      value: teamAccommodationSummary(team).label || "—",
    },
    { label: "Region", value: getRegionCode(team?.region) },
    { label: "Council", value: getCouncilLabel(team?.council) },
    { label: "Captain", value: team?.captain },
    { label: "Vice captain", value: team?.viceCaptain },
    { label: "Manager", value: team?.managerName || team?.contactPersonName },
    {
      label: "Manager number",
      value: team?.managerNumber || team?.contactPersonNumber,
    },
    {
      label: "Manager T-shirt size",
      value: team?.managerTShirtSize || "—",
    },
    {
      label: "Manager T-shirt Quantity",
      value: team?.managerTShirtSize
        ? String(Math.max(1, Math.floor(Number(team?.managerTShirtQuantity) || 1)))
        : "—",
    },
    { label: "Coach", value: team?.coachName || "—" },
    { label: "Coach number", value: team?.coachNumber || "—" },
    {
      label: "Coach T-shirt size",
      value: team?.coachName ? team?.coachTShirtSize || "M" : "—",
    },
    {
      label: "Coach T-shirt Quantity",
      value: team?.coachName
        ? String(Math.max(1, Math.floor(Number(team?.coachTShirtQuantity) || 1)))
        : "—",
    },
    { label: "Sports Convenor", value: convenorNames(team) },
    { label: "Sports Convenor number", value: convenorNumbers(team) },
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
        captain: leaderCardName(captainId, team?.captain),
        viceCaptain: leaderCardName(viceCaptainId, team?.viceCaptain),
        contactPersonName: team?.managerName || team?.contactPersonName || "",
        contactPersonNumber:
          team?.managerNumber || team?.contactPersonNumber || "",
        managerName: team?.managerName || team?.contactPersonName || "",
        managerNumber: team?.managerNumber || team?.contactPersonNumber || "",
        managerTShirtSize: team?.managerTShirtSize || "",
        managerTShirtQuantity: team?.managerTShirtQuantity,
        coachName: team?.coachName || "",
        coachNumber: team?.coachNumber || "",
        coachTShirtSize: team?.coachTShirtSize || "",
        coachTShirtQuantity: team?.coachTShirtQuantity,
        sportsConvenorName: convenorNames(team),
        sportsConvenorNumber: convenorNumbers(team),
        photo: team?.photo || null,
      },
      players: players.map((player) => {
        const role = roleOf(player.id);
        return {
          id: player.id,
          name: cardName(player) || "—",
          role:
            role === "captain"
              ? "CAPTAIN"
              : role === "viceCaptain"
                ? "VICE CAPTAIN"
                : "PLAYER",
          roleShort: role === "captain" ? "C" : role === "viceCaptain" ? "VC" : "",
          dateOfBirth: formatDisplayDate(player.dateOfBirth),
          age: ageInYears(player.dateOfBirth),
          mobile: player.mobile || "",
          familyId: player.familyId || "",
          yskNo: player.yskNo || "",
          tShirtSize: formatTShirtLabel(player.tShirtSize, player.tShirtQuantity),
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
              dateOfBirth: formatDisplayDate(player.dateOfBirth) || "—",
              familyId: player.familyId || "—",
              yskNo: player.yskNo || "—",
              mobile: player.mobile || "—",
              gender: toPascalCase(player.gender) || "—",
              ...tShirtExcelCells(player.tShirtSize, player.tShirtQuantity),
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
            dateOfBirth: formatDisplayDate(p.dateOfBirth),
            mobile: p.mobile != null ? String(p.mobile) : "",
            familyId: p.familyId != null ? String(p.familyId) : "",
            yskNo: p.yskNo != null ? String(p.yskNo) : "",
            gender: toPascalCase(p.gender) || "",
            tShirtSize: String(p.tShirtSize || "").trim(),
            tShirtQuantity: p.tShirtQuantity,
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
    contactPersonName: String(
      src.managerName || src.contactPersonName || "",
    ),
    contactPersonNumber: String(
      src.managerNumber || src.contactPersonNumber || "",
    ),
    managerName: String(src.managerName || src.contactPersonName || ""),
    managerNumber: String(src.managerNumber || src.contactPersonNumber || ""),
    managerTShirtSize:
      src.managerTShirtSize != null ? String(src.managerTShirtSize) : "",
    managerTShirtQuantity: src.managerTShirtQuantity,
    coachName: src.coachName != null ? String(src.coachName) : "",
    coachNumber: src.coachNumber != null ? String(src.coachNumber) : "",
    coachTShirtSize:
      src.coachTShirtSize != null ? String(src.coachTShirtSize) : "",
    coachTShirtQuantity: src.coachTShirtQuantity,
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
        ...tShirtExcelCells(player.tShirtSize, player.tShirtQuantity),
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

export const SPORTS_CONVENOR_EXPORT_COLUMNS = [
  { header: "#", key: "srNo", minWidth: 6, pdfWidth: 10 },
  { header: "Region", key: "region", minWidth: 28 },
  { header: "Name", key: "name", minWidth: 22 },
  { header: "Contact Number", key: "contactNumber", minWidth: 16 },
  { header: "Designation", key: "designation", minWidth: 16 },
  { header: "Family ID", key: "familyId", minWidth: 14 },
  { header: "YSK No", key: "yskNo", minWidth: 12 },
  { header: "T-shirt size", key: "tShirtSize", minWidth: 12 },
  { header: "T-shirt quantity", key: "tShirtQuantity", minWidth: 14 },
  { header: "Accommodation", key: "accommodation", minWidth: 18 },
];

export const buildSportsConvenorRow = (row, index) => ({
  srNo: index + 1,
  region: getRegionLabel(row?.region) || row?.region || "—",
  name: row?.name || "—",
  contactNumber: row?.contactNumber || "—",
  designation: row?.designation || "—",
  familyId: row?.familyId || "—",
  yskNo: row?.yskNo || "—",
  tShirtSize: row?.tShirtSize || "—",
  tShirtQuantity:
    Number(row?.tShirtQuantity) >= 1 ? Number(row.tShirtQuantity) : "—",
  accommodation: row?.hasAccommodation
    ? [row?.accommodation?.name || "Yes", row?.accommodationNote]
        .filter(Boolean)
        .join(" · ")
    : "—",
});

export const OTHER_MEMBER_EXPORT_COLUMNS = [
  { header: "#", key: "srNo", minWidth: 6, pdfWidth: 8 },
  { header: "Name", key: "name", minWidth: 22, pdfWidth: 28 },
  { header: "Role", key: "role", minWidth: 12, pdfWidth: 16 },
  { header: "Mobile", key: "mobile", minWidth: 14, pdfWidth: 18 },
  { header: "Gender", key: "gender", minWidth: 10, pdfWidth: 14 },
  { header: "T-shirt", key: "tShirt", minWidth: 12, pdfWidth: 14 },
  { header: "Team", key: "teamName", minWidth: 20, pdfWidth: 26 },
  { header: "Region", key: "region", minWidth: 10, pdfWidth: 14 },
  { header: "Council", key: "council", minWidth: 14, pdfWidth: 18 },
  { header: "Accommodation", key: "accommodation", minWidth: 18, pdfWidth: 24 },
];

export const buildOtherMemberRow = (row, index) => ({
  srNo: index + 1,
  name: row?.name || "—",
  role: row?.role || "—",
  mobile: row?.mobile || "—",
  gender: toPascalCase(row?.gender) || "—",
  tShirt: formatTShirtLabel(row?.tShirtSize, row?.tShirtQuantity),
  teamName: row?.teamName || "—",
  region: getRegionCode(row?.region) || row?.region || "—",
  council: getCouncilLabel(row?.council) || row?.council || "—",
  accommodation: row?.accommodation
    ? [row.accommodation, row.accommodationNote].filter(Boolean).join(" · ")
    : "—",
});

const formatTshirtEntries = (list) => {
  const entries = (Array.isArray(list) ? list : [])
    .map((item) => formatTShirtLabel(item?.tShirtSize, item?.tShirtQuantity))
    .filter((label) => label && label !== "—");
  return entries.length ? entries.join(", ") : "—";
};

const sumTshirtEntries = (list) =>
  (Array.isArray(list) ? list : []).reduce((sum, item) => {
    if (!String(item?.tShirtSize || "").trim()) return sum;
    return sum + Math.max(1, Math.floor(Number(item?.tShirtQuantity) || 1));
  }, 0);

export const TSHIRT_EXPORT_COLUMNS = [
  { header: "Sr No.", key: "srNo", minWidth: 6, pdfWidthPct: 5 },
  { header: "Region", key: "region", minWidth: 28, pdfWidthPct: 25 },
  { header: "Sponsor TShirt", key: "sponsorTshirts", minWidth: 28, pdfWidthPct: 21 },
  { header: "Sponsor Qty", key: "sponsorQty", minWidth: 12, pdfWidthPct: 9 },
  { header: "Extra TShirt", key: "extraTshirts", minWidth: 28, pdfWidthPct: 19 },
  { header: "Extra Qty", key: "extraQty", minWidth: 12, pdfWidthPct: 8 },
  { header: "Remarks", key: "remarks", minWidth: 18, pdfWidthPct: 13, blank: true },
];

export const buildTshirtRow = (row, index) => ({
  srNo: index + 1,
  region: getRegionLabel(row?.region) || row?.region || "—",
  sponsorTshirts: formatTshirtEntries(row?.sponsorTshirts),
  sponsorQty: sumTshirtEntries(row?.sponsorTshirts) || "—",
  extraTshirts: formatTshirtEntries(row?.extraTshirts),
  extraQty: sumTshirtEntries(row?.extraTshirts) || "—",
  remarks: String(row?.remarks || "").trim(),
});

/** Flatten sponsor + extra entries into size/qty rows for region summary. */
export const expandTshirtRecordsToSizeRows = (records = []) => {
  const rows = [];
  (Array.isArray(records) ? records : []).forEach((record) => {
    const region = getRegionLabel(record?.region) || record?.region || "—";
    const pushEntries = (list) => {
      (Array.isArray(list) ? list : []).forEach((item) => {
        const size = String(item?.tShirtSize || "").trim();
        if (!size) return;
        rows.push({
          region,
          tShirtSize: size,
          tShirtQuantity: Math.max(
            1,
            Math.floor(Number(item?.tShirtQuantity) || 1),
          ),
        });
      });
    };
    pushEntries(record?.sponsorTshirts);
    pushEntries(record?.extraTshirts);
  });
  return rows;
};

export const buildTshirtSheets = (records = []) => {
  const detailRows = (Array.isArray(records) ? records : []).map((row, index) =>
    buildTshirtRow(row, index),
  );
  const detailSheet = {
    name: "Tshirts",
    title: "Tshirts Report",
    columns: TSHIRT_EXPORT_COLUMNS,
    rows: detailRows,
    pillText: `${detailRows.length} ${
      detailRows.length === 1 ? "record" : "records"
    }`,
  };
  const summary = buildRegionSizeSummarySheet(
    expandTshirtRecordsToSizeRows(records),
    { title: "TSHIRT SUMMARY BY REGION" },
  );
  if (summary.rows.length) return [summary, detailSheet];
  return [detailSheet];
};

/** Roster t-shirt report: one row per player / manager / coach / caretaker. */
/** Per-team page columns (region + team name live in the page title). */
export const TEAM_TSHIRT_EXPORT_COLUMNS = [
  { header: "Sr No.", key: "srNo", minWidth: 8, pdfWidthPct: 8 },
  { header: "Name", key: "name", minWidth: 28, pdfWidthPct: 36 },
  { header: "Role", key: "role", minWidth: 12, pdfWidthPct: 12 },
  { header: "T-shirt size", key: "tShirtSize", minWidth: 12, pdfWidthPct: 12 },
  { header: "Quantity", key: "tShirtQuantity", minWidth: 10, pdfWidthPct: 9 },
  {
    header: "Remarks",
    key: "remarks",
    minWidth: 14,
    pdfWidthPct: 23,
    blank: true,
  },
];

export const TEAM_DATA_EXPORT_COLUMNS = [
  { header: "Sr No.", key: "srNo", minWidth: 8, pdfWidthPct: 8 },
  { header: "Name", key: "name", minWidth: 28, pdfWidthPct: 40 },
  { header: "Role", key: "role", minWidth: 12, pdfWidthPct: 14, halign: "center" },
  { header: "Gender", key: "gender", minWidth: 12, pdfWidthPct: 12, halign: "center" },
  {
    header: "Remarks",
    key: "remarks",
    minWidth: 14,
    pdfWidthPct: 26,
    blank: true,
  },
];

const pushTeamTshirtPerson = (
  rows,
  { region, teamName, role, name, gender, size, quantity },
) => {
  const personName = String(name || "").trim();
  if (!personName) return;
  const tShirtSize = String(size || "").trim();
  rows.push({
    region,
    teamName,
    role,
    name: personName,
    gender: toPascalCase(gender) || "—",
    tShirtSize: tShirtSize || "—",
    tShirtQuantity: tShirtSize
      ? Math.max(1, Math.floor(Number(quantity) || 1))
      : "—",
  });
};

export const expandTeamsToTshirtRows = (teams = []) => {
  const rows = [];
  (Array.isArray(teams) ? teams : []).forEach((team) => {
    const region = getRegionLabel(team?.region) || team?.region || "—";
    const teamName = String(team?.teamName || "").trim() || "—";

    pushTeamTshirtPerson(rows, {
      region,
      teamName,
      role: "Manager",
      name: team?.managerName || team?.contactPersonName,
      gender: team?.managerGender,
      size: team?.managerTShirtSize,
      quantity: team?.managerTShirtQuantity,
    });

    pushTeamTshirtPerson(rows, {
      region,
      teamName,
      role: "Coach",
      name: team?.coachName,
      gender: team?.coachGender,
      size: team?.coachName ? team?.coachTShirtSize || "M" : "",
      quantity: team?.coachTShirtQuantity,
    });

    (Array.isArray(team?.caretakers) ? team.caretakers : []).forEach(
      (caretaker, index, list) => {
        pushTeamTshirtPerson(rows, {
          region,
          teamName,
          role: list.length > 1 ? `Caretaker ${index + 1}` : "Caretaker",
          name: caretaker?.name,
          gender: caretaker?.gender,
          size: caretaker?.tShirtSize,
          quantity: caretaker?.tShirtQuantity,
        });
      },
    );

    (Array.isArray(team?.players) ? team.players : []).forEach((player) => {
      if (!player || typeof player !== "object") return;
      pushTeamTshirtPerson(rows, {
        region,
        teamName,
        role: "Player",
        name: fullName(player),
        gender: player?.gender,
        size: player?.tShirtSize,
        quantity: player?.tShirtQuantity,
      });
    });
  });
  return rows;
};

export const buildTeamTshirtRow = (row, index) => ({
  srNo: index + 1,
  name: row?.name || "—",
  role: row?.role || "—",
  gender: row?.gender || "—",
  tShirtSize: row?.tShirtSize || "—",
  tShirtQuantity: row?.tShirtQuantity ?? "—",
  remarks: "",
});

const uniqueExcelSheetName = (base, used) => {
  const clean =
    String(base || "Team")
      .replace(/[\\/?*[\]:]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 31) || "Team";
  if (!used.has(clean.toLowerCase())) {
    used.add(clean.toLowerCase());
    return clean;
  }
  for (let i = 2; i < 1000; i += 1) {
    const suffix = ` ${i}`;
    const next = `${clean.slice(0, Math.max(1, 31 - suffix.length))}${suffix}`;
    if (!used.has(next.toLowerCase())) {
      used.add(next.toLowerCase());
      return next;
    }
  }
  return clean;
};

const TSHIRT_SIZE_ORDER = [
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
  "3XL",
  "4XL",
  "5XL",
  "6XL",
  "34",
  "36",
  "38",
  "40",
  "42",
  "44",
  "46",
];

const sortTshirtSizes = (sizes = []) => {
  const rank = new Map(TSHIRT_SIZE_ORDER.map((size, index) => [size, index]));
  return [...sizes].sort((a, b) => {
    const aRank = rank.has(a) ? rank.get(a) : 1000;
    const bRank = rank.has(b) ? rank.get(b) : 1000;
    if (aRank !== bRank) return aRank - bRank;
    return String(a).localeCompare(String(b));
  });
};

/** Region × size pivot + final Total row.
 * Size columns are only sizes that appear with quantity > 0 in the data.
 * Expects rows shaped like `{ region, tShirtSize, tShirtQuantity }`.
 */
export const buildRegionSizeSummarySheet = (
  sizeRows = [],
  { title = "TSHIRT SUMMARY BY REGION" } = {},
) => {
  const byRegion = new Map();
  const sizeTotals = new Map();

  (Array.isArray(sizeRows) ? sizeRows : []).forEach((row) => {
    const size = String(row?.tShirtSize || "")
      .trim()
      .toUpperCase();
    if (!size || size === "—") return;
    const qty = Math.max(0, Math.floor(Number(row?.tShirtQuantity) || 0));
    if (qty < 1) return;
    const region = String(row?.region || "").trim() || "—";
    if (!byRegion.has(region)) byRegion.set(region, new Map());
    const regionSizes = byRegion.get(region);
    regionSizes.set(size, (regionSizes.get(size) || 0) + qty);
    sizeTotals.set(size, (sizeTotals.get(size) || 0) + qty);
  });

  // Only sizes that were actually used (qty > 0 somewhere).
  const sizes = sortTshirtSizes(
    [...sizeTotals.entries()]
      .filter(([, qty]) => qty > 0)
      .map(([size]) => size),
  );

  const regionNames = [...byRegion.keys()].sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: "base" }),
  );

  const maxRegionChars = Math.max(
    "Region".length,
    "Total".length,
    ...regionNames.map((name) => String(name).length),
    6,
  );
  const regionExcelWidth = Math.max(12, maxRegionChars + 2);

  if (!sizes.length) {
    return {
      name: "Summary",
      title,
      pillText: "No tshirt sizes",
      columns: [
        {
          header: "Region",
          key: "region",
          minWidth: regionExcelWidth,
          fitContent: true,
        },
        { header: "Total", key: "total", minWidth: 10, pdfWidth: 14 },
      ],
      rows: [],
    };
  }

  // Region width is measured from text at PDF render time (longest name + 10px).
  // Size columns share whatever space remains.
  const columns = [
    {
      header: "Region",
      key: "region",
      minWidth: regionExcelWidth,
      fitContent: true,
    },
    ...sizes.map((size) => ({
      header: size,
      key: `size_${size}`,
      minWidth: 8,
      fitContent: true,
      halign: "center",
    })),
    {
      header: "Total",
      key: "total",
      minWidth: 10,
      fitContent: true,
      halign: "center",
        pdfWidth: 14
    },
      { header: "Remarks", key: "remarks", minWidth: 18, pdfWidth: 24, blank: true, fitContent: true },
  ];

  const rows = regionNames.map((region) => {
    const regionSizes = byRegion.get(region) || new Map();
    const row = { region };
    let total = 0;
    sizes.forEach((size) => {
      const qty = regionSizes.get(size) || 0;
      row[`size_${size}`] = qty || "—";
      total += qty;
    });
    row.total = total || "—";
    return row;
  });

  const totalRow = { region: "Total" };
  let grandTotal = 0;
  sizes.forEach((size) => {
    const qty = sizeTotals.get(size) || 0;
    totalRow[`size_${size}`] = qty || "—";
    grandTotal += qty;
  });
  totalRow.total = grandTotal || "—";
  if (rows.length || grandTotal) rows.push(totalRow);

  return {
    name: "Summary",
    title,
    pillText: `${regionNames.length} ${
      regionNames.length === 1 ? "region" : "regions"
    } • ${grandTotal} tshirts`,
    columns,
    rows,
    fillPage: true,
  };
};

export const buildTeamTshirtSummarySheet = (personRows = []) =>
  buildRegionSizeSummarySheet(personRows, {
    title: "TEAM TSHIRT SUMMARY BY REGION",
  });

const appendTeamDetailSheets = (
  sheets,
  teams = [],
  { columns = TEAM_TSHIRT_EXPORT_COLUMNS } = {},
) => {
  const byRegion = new Map();
  teams.forEach((team) => {
    const region = getRegionLabel(team?.region) || team?.region || "—";
    if (!byRegion.has(region)) byRegion.set(region, []);
    byRegion.get(region).push(team);
  });

  const regionNames = [...byRegion.keys()].sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: "base" }),
  );
  const usedSheetNames = new Set(
    sheets.map((sheet) => String(sheet.name || "").toLowerCase()),
  );

  regionNames.forEach((region) => {
    const regionTeams = [...(byRegion.get(region) || [])].sort((a, b) =>
      String(a?.teamName || "").localeCompare(String(b?.teamName || ""), undefined, {
        sensitivity: "base",
      }),
    );
    const teamCount = regionTeams.length;
    regionTeams.forEach((team, index) => {
      const teamName = String(team?.teamName || "").trim() || "Team";
      const personRows = expandTeamsToTshirtRows([team]).map((row, rowIndex) =>
        buildTeamTshirtRow(row, rowIndex),
      );
      if (!personRows.length) return;
      const regionCode = getRegionCode(team?.region) || region;
      sheets.push({
        name: uniqueExcelSheetName(`${regionCode} ${teamName}`, usedSheetNames),
        title: teamName,
        pillText: `${region} • Team ${index + 1} of ${teamCount} • ${
          personRows.length
        } ${personRows.length === 1 ? "record" : "records"}`,
        columns,
        rows: personRows,
        fitOnePage: true,
        orientation: "portrait",
      });
    });
  });

  return sheets;
};

/** Summary first, then one page/sheet per team, grouped by region. */
export const buildTeamTshirtSheets = (teams = []) => {
  const list = Array.isArray(teams) ? teams : [];
  const allPersonRows = expandTeamsToTshirtRows(list);
  const sheets = [];

  const summary = buildTeamTshirtSummarySheet(allPersonRows);
  if (summary.rows.length) {
    sheets.push({ ...summary, orientation: "landscape" });
  }

  return appendTeamDetailSheets(sheets, list);
};

const PREFERRED_SPORT_ORDER = ["cricket", "volleyball", "kabaddi"];

const sortSportNames = (names = []) =>
  [...names].sort((a, b) => {
    const aIdx = PREFERRED_SPORT_ORDER.indexOf(a.toLowerCase());
    const bIdx = PREFERRED_SPORT_ORDER.indexOf(b.toLowerCase());
    if (aIdx !== -1 || bIdx !== -1) {
      if (aIdx === -1) return 1;
      if (bIdx === -1) return -1;
      return aIdx - bIdx;
    }
    return a.localeCompare(b, undefined, { sensitivity: "base" });
  });

const buildRegionSportSummarySheet = (
  teams = [],
  { sheetName, title, unitSingular, unitPlural, countForTeam },
) => {
  const byRegion = new Map();
  const sportTotals = new Map();

  (Array.isArray(teams) ? teams : []).forEach((team) => {
    const count = Number(countForTeam(team)) || 0;
    const region = getRegionLabel(team?.region) || team?.region || "—";
    const sportName = String(team?.sport?.sportName || "").trim() || "Other";
    if (!byRegion.has(region)) byRegion.set(region, new Map());
    const regionSports = byRegion.get(region);
    regionSports.set(sportName, (regionSports.get(sportName) || 0) + count);
    sportTotals.set(sportName, (sportTotals.get(sportName) || 0) + count);
  });

  const sports = sortSportNames([...sportTotals.keys()]);
  const regionNames = [...byRegion.keys()].sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: "base" }),
  );
  const maxRegionChars = Math.max(
    "Region".length,
    "Total".length,
    ...regionNames.map((name) => String(name).length),
    6,
  );
  const regionExcelWidth = Math.max(12, maxRegionChars + 2);

  const columns = [
    {
      header: "Region",
      key: "region",
      minWidth: regionExcelWidth,
      fitContent: true,
    },
    ...sports.map((sport) => ({
      header: `${sport} Team`,
      key: `sport_${sport}`,
      minWidth: Math.max(12, `${sport} Team`.length + 2),
      fitContent: true,
      halign: "center",
    })),
    {
      header: "Total",
      key: "total",
      minWidth: 10,
      fitContent: true,
      halign: "center",
    },
  ];

  const rows = regionNames.map((region) => {
    const regionSports = byRegion.get(region) || new Map();
    const row = { region };
    let total = 0;
    sports.forEach((sport) => {
      const count = regionSports.get(sport) || 0;
      row[`sport_${sport}`] = count || "—";
      total += count;
    });
    row.total = total || "—";
    return row;
  });

  const totalRow = { region: "Total" };
  let grandTotal = 0;
  sports.forEach((sport) => {
    const count = sportTotals.get(sport) || 0;
    totalRow[`sport_${sport}`] = count || "—";
    grandTotal += count;
  });
  totalRow.total = grandTotal || "—";
  if (rows.length || grandTotal) rows.push(totalRow);

  return {
    name: sheetName,
    title,
    pillText: `${regionNames.length} ${
      regionNames.length === 1 ? "region" : "regions"
    } • ${grandTotal} ${grandTotal === 1 ? unitSingular : unitPlural}`,
    columns,
    rows,
    fillPage: true,
    orientation: "landscape",
  };
};

const buildPlayerSportSummarySheet = (teams = []) => {
  const byRegion = new Map();
  const sportTotals = new Map();

  (Array.isArray(teams) ? teams : []).forEach((team) => {
    const people = expandTeamsToTshirtRows([team]);
    const playersCount = people.filter((p) => p.role === "Player").length;
    const othersCount = people.length - playersCount;
    const region = getRegionLabel(team?.region) || team?.region || "—";
    const sportName = String(team?.sport?.sportName || "").trim() || "Other";

    if (!byRegion.has(region)) byRegion.set(region, new Map());
    const regionSports = byRegion.get(region);
    const prev = regionSports.get(sportName) || { players: 0, others: 0 };
    regionSports.set(sportName, {
      players: prev.players + playersCount,
      others: prev.others + othersCount,
    });

    const totalPrev = sportTotals.get(sportName) || { players: 0, others: 0 };
    sportTotals.set(sportName, {
      players: totalPrev.players + playersCount,
      others: totalPrev.others + othersCount,
    });
  });

  const sports = sortSportNames([...sportTotals.keys()]);
  const regionNames = [...byRegion.keys()].sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: "base" }),
  );
  const maxRegionChars = Math.max(
    "Region".length,
    "Total".length,
    ...regionNames.map((name) => String(name).length),
    6,
  );
  const regionExcelWidth = Math.max(12, maxRegionChars + 2);

  const columns = [
    {
      header: "Region",
      key: "region",
      minWidth: regionExcelWidth,
      fitContent: true,
    },
    ...sports.flatMap((sport) => [
      {
        header: "Players",
        group: `${sport} Team`,
        key: `sport_${sport}_players`,
        minWidth: 10,
        fitContent: true,
        halign: "center",
      },
      {
        header: "Others",
        group: `${sport} Team`,
        key: `sport_${sport}_others`,
        minWidth: 10,
        fitContent: true,
        halign: "center",
      },
    ]),
    {
      header: "Players",
      group: "Total",
      key: "total_players",
      minWidth: 10,
      fitContent: true,
      halign: "center",
    },
    {
      header: "Others",
      group: "Total",
      key: "total_others",
      minWidth: 10,
      fitContent: true,
      halign: "center",
    },
    {
      header: "Total",
      group: "Total",
      key: "total_all",
      minWidth: 10,
      fitContent: true,
      halign: "center",
    },
  ];

  const rows = regionNames.map((region) => {
    const regionSports = byRegion.get(region) || new Map();
    const row = { region };
    let totalPlayers = 0;
    let totalOthers = 0;
    sports.forEach((sport) => {
      const counts = regionSports.get(sport) || { players: 0, others: 0 };
      row[`sport_${sport}_players`] = counts.players || "—";
      row[`sport_${sport}_others`] = counts.others || "—";
      totalPlayers += counts.players;
      totalOthers += counts.others;
    });
    row.total_players = totalPlayers || "—";
    row.total_others = totalOthers || "—";
    row.total_all = totalPlayers + totalOthers || "—";
    return row;
  });

  const totalRow = { region: "Total" };
  let grandPlayers = 0;
  let grandOthers = 0;
  sports.forEach((sport) => {
    const counts = sportTotals.get(sport) || { players: 0, others: 0 };
    totalRow[`sport_${sport}_players`] = counts.players || "—";
    totalRow[`sport_${sport}_others`] = counts.others || "—";
    grandPlayers += counts.players;
    grandOthers += counts.others;
  });
  const grandTotal = grandPlayers + grandOthers;
  totalRow.total_players = grandPlayers || "—";
  totalRow.total_others = grandOthers || "—";
  totalRow.total_all = grandTotal || "—";
  if (rows.length || grandTotal) rows.push(totalRow);

  return {
    name: "Player Summary",
    title: "PLAYER SUMMARY BY REGION",
    pillText: `${regionNames.length} ${
      regionNames.length === 1 ? "region" : "regions"
    } • ${grandTotal} ${grandTotal === 1 ? "member" : "members"}`,
    columns,
    rows,
    fillPage: true,
    orientation: "landscape",
  };
};

/**
 * Team Data export:
 * 1) Sport-wise Teams Summary by Region
 * 2) Sport-wise Players & Others (Coach + Manager + Caretaker) Summary by Region
 * 3) Same per-team detail pages/sheets as Team Tshirts
 */
export const buildTeamDataSheets = (teams = []) => {
  const list = Array.isArray(teams) ? teams : [];
  const sheets = [];

  const teamSummary = buildRegionSportSummarySheet(list, {
    sheetName: "Team Summary",
    title: "TEAM SUMMARY BY REGION",
    unitSingular: "team",
    unitPlural: "teams",
    countForTeam: () => 1,
  });
  if (teamSummary.rows.length) sheets.push(teamSummary);

  const playerSummary = buildPlayerSportSummarySheet(list);
  if (playerSummary.rows.length) sheets.push(playerSummary);

  return appendTeamDetailSheets(sheets, list, {
    columns: TEAM_DATA_EXPORT_COLUMNS,
  });
};

export const USER_EXPORT_COLUMNS = [
  { header: "#", key: "srNo", minWidth: 6, pdfWidth: 12 },
  { header: "Name", key: "name", minWidth: 22 },
  { header: "Username", key: "userName", minWidth: 18 },
  { header: "Mobile", key: "mobile", minWidth: 15 },
  { header: "City", key: "city", minWidth: 14 },
  { header: "User Type", key: "userType", minWidth: 12 },
  { header: "Status", key: "status", minWidth: 11 },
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
});

/** Visitors list export — matches the Visitors page columns. */
export const VISITOR_EXPORT_COLUMNS = [
  { header: "#", key: "srNo", minWidth: 6, pdfWidth: 10 },
  { header: "Register Id", key: "registerId", minWidth: 12, pdfWidth: 16 },
  { header: "Member Name", key: "memberName", minWidth: 22 },
  { header: "Member Type", key: "memberType", minWidth: 14, pdfWidth: 16 },
  { header: "Family Id", key: "familyId", minWidth: 12, pdfWidth: 14 },
  { header: "Region", key: "region", minWidth: 16 },
  { header: "City", key: "city", minWidth: 12 },
  { header: "Mobile", key: "mobileNo", minWidth: 12, pdfWidth: 14 },
  { header: "Designation", key: "membersDesignation", minWidth: 14 },
  { header: "Accommodation", key: "accommodation", minWidth: 18 },
  { header: "Picked Up", key: "pickedUp", minWidth: 12, pdfWidth: 14 },
  { header: "Arrival Mode of Travel", key: "modeOfTravel", minWidth: 18 },
  { header: "Arrival date", key: "dateOfArrival", minWidth: 14 },
  { header: "Arrival time", key: "timeOfArrival", minWidth: 12 },
  { header: "Arrival station", key: "arrivalStation", minWidth: 16 },
  { header: "Arrival details", key: "arrivalDetails", minWidth: 20 },
  { header: "Departure mode of travel", key: "departureTravelMode", minWidth: 18 },
  { header: "Departure date", key: "dateOfDeparture", minWidth: 14 },
  { header: "Departure time", key: "timeOfDeparture", minWidth: 14 },
  { header: "Departure station", key: "departureStation", minWidth: 16 },
  { header: "Departure details", key: "departureDetails", minWidth: 20 },
];

const formatTravelExportDate = (value) => {
  const text = String(value || "").trim();
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!iso) return text || "—";
  return `${iso[3]}-${iso[2]}-${iso[1]}`;
};

const TRAVEL_CONTACT_COLUMNS = [
  { header: "Contact Person 1", key: "contactPerson1", minWidth: 22 },
  { header: "Contact Person 2", key: "contactPerson2", minWidth: 22 },
];

const formatTravelContact = (name, number) => {
  const contactName = String(name || "").trim();
  const contactNumber = String(number || "").trim();
  if (!contactName && !contactNumber) return "—";
  return contactNumber
    ? `${contactName || "—"}\n${contactNumber}`
    : contactName;
};

/** Travel list export — Arrival or Departure tab columns. */
export const travelExportColumns = (tab = "arrival") =>
  String(tab).toLowerCase() === "departure"
    ? [
        { header: "#", key: "srNo", minWidth: 6, pdfWidth: 10 },
        { header: "Region", key: "region", minWidth: 22 },
        { header: "Mode of Travel", key: "modeOfTravel", minWidth: 18 },
        { header: "Departure Date", key: "date", minWidth: 14, pdfWidth: 24 },
        { header: "Departure Time", key: "time", minWidth: 12, pdfWidth: 22 },
        { header: "Departure Station", key: "station", minWidth: 16 },
        { header: "No. of Members", key: "memberCount", minWidth: 12 },
        ...TRAVEL_CONTACT_COLUMNS,
        { header: "Picked Up", key: "pickedUp", minWidth: 12, pdfWidth: 14 },
        { header: "Remarks", key: "remarks", minWidth: 18 },
      ]
    : [
        { header: "#", key: "srNo", minWidth: 6, pdfWidth: 10 },
        { header: "Region", key: "region", minWidth: 22 },
        { header: "Mode of Travel", key: "modeOfTravel", minWidth: 18 },
        { header: "Arrival Date", key: "date", minWidth: 14, pdfWidth: 24 },
        { header: "Arrival Time", key: "time", minWidth: 12, pdfWidth: 22 },
        { header: "Arrival Station", key: "station", minWidth: 16 },
        { header: "No. of Members", key: "memberCount", minWidth: 12 },
        ...TRAVEL_CONTACT_COLUMNS,
        { header: "Picked Up", key: "pickedUp", minWidth: 12, pdfWidth: 14 },
        { header: "Remarks", key: "remarks", minWidth: 18 },
      ];

export const TRAVEL_EXPORT_COLUMNS = travelExportColumns("arrival");

export const buildTravelRow = (row, index) => ({
  srNo: index + 1,
  region: getRegionLabel(row?.region) || row?.region || "—",
  pickedUp: row?.pickedUp ? "Yes" : "No",
  modeOfTravel: row?.modeOfTravel || "—",
  date: formatTravelExportDate(row?.date),
  time: formatTravelTime(row?.time) || "—",
  station: row?.station || "—",
  memberCount:
    row?.memberCount === 0 || row?.memberCount ? row.memberCount : "—",
  contactPerson1: formatTravelContact(
    row?.contactPersonName,
    row?.contactPersonNumber,
  ),
  contactPerson2: formatTravelContact(
    row?.contactPerson2Name,
    row?.contactPerson2Number,
  ),
  remarks: row?.remarks || "—",
});



const formatTravelDetails = ({ when, mode, station, details }) => {
  const parts = [when, mode, station, String(details || "").trim()].filter(
    Boolean,
  );
  return parts.length ? parts.join("\n") : "—";
};

const visitorArrivalSeconds = (value) => {
  const match = String(value || "")
    .trim()
    .match(/^\d{1,2}:\d{2}:(\d{2})/);
  return match ? match[1] : "00";
};

const visitorArrivalSortKey = (visitor) => {
  const date = toDateInputValue(visitor?.dateOfArrival);
  if (!date) return "";
  const time = toTimeInputValue(visitor?.timeOfArrival) || "00:00";
  return `${date}T${time}:${visitorArrivalSeconds(visitor?.timeOfArrival)}`;
};

const visitorDepartureSortKey = (visitor) => {
  const date = toDateInputValue(visitor?.dateOfDeparture);
  if (!date) return "";
  const time = toTimeInputValue(visitor?.timeOfDeparture) || "00:00";
  return `${date}T${time}:${visitorArrivalSeconds(visitor?.timeOfDeparture)}`;
};

const compareRegisterId = (a, b) =>
  String(a?.registerId || "").localeCompare(String(b?.registerId || ""), undefined, {
    numeric: true,
    sensitivity: "base",
  });

/** Visitor exports always follow arrival date, then arrival time, ascending. */
export const sortVisitorsByArrivalAsc = (visitors = []) =>
  [...visitors].sort((a, b) => {
    const keyA = visitorArrivalSortKey(a);
    const keyB = visitorArrivalSortKey(b);
    if (!keyA && !keyB) return compareRegisterId(a, b);
    if (!keyA) return 1;
    if (!keyB) return -1;
    return keyA.localeCompare(keyB) || compareRegisterId(a, b);
  });

export const sortVisitorsByDepartureAsc = (visitors = []) =>
  [...visitors].sort((a, b) => {
    const keyA = visitorDepartureSortKey(a);
    const keyB = visitorDepartureSortKey(b);
    if (!keyA && !keyB) return compareRegisterId(a, b);
    if (!keyA) return 1;
    if (!keyB) return -1;
    return keyA.localeCompare(keyB) || compareRegisterId(a, b);
  });

const visitorTravelTab = (tab = "") => {
  const value = String(tab || "").toLowerCase();
  return value === "arrival" || value === "departure" ? value : "";
};

export const visitorExportColumns = (tab = "") => {
  const travelTab = visitorTravelTab(tab);
  if (!travelTab) return VISITOR_EXPORT_COLUMNS;
  const hidden =
    travelTab === "departure"
      ? new Set([
          "modeOfTravel",
          "dateOfArrival",
          "timeOfArrival",
          "arrivalStation",
          "arrivalDetails",
        ])
      : new Set([
          "departureTravelMode",
          "dateOfDeparture",
          "timeOfDeparture",
          "departureStation",
          "departureDetails",
        ]);
  return VISITOR_EXPORT_COLUMNS.filter((column) => !hidden.has(column.key));
};

export const visitorPdfColumns = (tab = "") => {
  const travelTab = visitorTravelTab(tab);
  if (!travelTab) return VISITOR_PDF_COLUMNS;
  return VISITOR_PDF_COLUMNS.filter((column) =>
    travelTab === "departure"
      ? column.key !== "arrival"
      : column.key !== "departure",
  );
};

export const buildVisitorRow = (visitor, index) => ({
  srNo: index + 1,
  registerId: visitor?.registerId || "—",
  memberName: visitor?.memberName || "—",
  memberType: visitor?.memberType || "—",
  familyId: visitor?.familyId || "—",
  region: getRegionLabel(visitor?.regionName) || "—",
  regionShort: getRegionShortName(visitor?.regionName) || "—",
  city: visitor?.city || "—",
  mobileNo: visitor?.mobileNo || "—",
  membersDesignation: visitor?.membersDesignation || "—",
  accommodation: visitor?.hasAccommodation
    ? [visitor?.accommodation?.name || "Yes", visitor?.accommodationNote]
        .filter(Boolean)
        .join(" — ") || "Yes"
    : "No",
  pickedUp: visitor?.arrivalPickedUp ? "Yes" : "No",
  modeOfTravel: visitor?.modeOfTravel || "—",
  dateOfArrival: visitor?.dateOfArrival || "—",
  timeOfArrival: visitor?.timeOfArrival || "—",
  arrivalStation: visitor?.arrivalStation || "—",
  arrivalDetails: visitor?.arrivalDetails || "—",
  departureTravelMode: visitor?.departureTravelMode || "—",
  dateOfDeparture: visitor?.dateOfDeparture || "—",
  timeOfDeparture: visitor?.timeOfDeparture || "—",
  departureStation: visitor?.departureStation || "—",
  departureDetails: visitor?.departureDetails || "—",
  arrival: formatTravelDetails({
    when: [visitor?.dateOfArrival, visitor?.timeOfArrival]
      .filter(Boolean)
      .join(" "),
    mode: visitor?.modeOfTravel,
    station: visitor?.arrivalStation,
    details: visitor?.arrivalDetails,
  }),
  departure: formatTravelDetails({
    when: [visitor?.dateOfDeparture, visitor?.timeOfDeparture]
      .filter(Boolean)
      .join(" "),
    mode: visitor?.departureTravelMode,
    station: visitor?.departureStation,
    details: visitor?.departureDetails,
  }),
});

/** Visitor PDF only: no Member Type column. Widths fill landscape A4. */
export const VISITOR_PDF_COLUMNS = [
  { header: "#", key: "srNo", minWidth: 6, pdfWidth: 10 },
  { header: "Register Id", key: "registerId", minWidth: 12, pdfWidth: 18 },
  { header: "Member Name", key: "memberName", minWidth: 28, pdfWidth: 40 },
  { header: "Family Id", key: "familyId", minWidth: 12, pdfWidth: 18 },
  { header: "Region", key: "regionShort", minWidth: 8, pdfWidth: 14 },
  { header: "City", key: "city", minWidth: 12, pdfWidth: 22 },
  { header: "Mobile", key: "mobileNo", minWidth: 12, pdfWidth: 22 },
  { header: "Designation", key: "membersDesignation", minWidth: 14, pdfWidth: 24 },
  { header: "Accommodation", key: "accommodation", minWidth: 16, pdfWidth: 24 },
  { header: "Arrival", key: "arrival", minWidth: 18, pdfWidth: 34 },
  { header: "Departure", key: "departure", minWidth: 18, pdfWidth: 34 },
  { header: "Remarks", key: "remarks", minWidth: 18, pdfWidth: 20 },
];

const VISITOR_PDF_TITLES = [
  ["SAMAJ", "ABKKP SAMAJ"],
  ["MAHILASANGH", "ABKKP MAHILASANGH"],
  ["YUVASANGH", "ABKKP YUVASANGH"],
];

/** One PDF section per member type, each starting on its own page. */
export const buildVisitorPdfSheets = (visitors = [], tab = "") => {
  const travelTab = visitorTravelTab(tab);
  const sortVisitors =
    travelTab === "departure"
      ? sortVisitorsByDepartureAsc
      : sortVisitorsByArrivalAsc;
  const columns = visitorPdfColumns(travelTab);
  return VISITOR_PDF_TITLES.map(([type, title]) => {
    const group = sortVisitors(
      visitors.filter(
        (visitor) => String(visitor?.memberType || "").trim().toUpperCase() === type,
      ),
    );
    return {
      name: title,
      title,
      columns,
      rows: group.map((visitor, index) => buildVisitorRow(visitor, index)),
    };
  }).filter((sheet) => sheet.rows.length);
};

export const PAID_VISITOR_EXPORT_COLUMNS = [
  { header: "#", key: "srNo", minWidth: 6, pdfWidth: 10 },
  { header: "Register Id", key: "registerId", minWidth: 12 },
  { header: "Family Id", key: "familyId", minWidth: 12 },
  { header: "Name", key: "memberName", minWidth: 24 },
  { header: "Region", key: "region", minWidth: 18 },
  { header: "City", key: "city", minWidth: 12 },
  { header: "Mobile", key: "mobileNo", minWidth: 12 },
  { header: "Date of Arrival", key: "dateOfArrival", minWidth: 14 },
  { header: "Time of Arrival", key: "timeOfArrival", minWidth: 12 },
  { header: "Arrival Mode of Travel", key: "modeOfTravel", minWidth: 18 },
  { header: "Arrival station", key: "arrivalStation", minWidth: 16 },
  { header: "Date of Departure", key: "dateOfDeparture", minWidth: 14 },
  { header: "Time of Departure", key: "timeOfDeparture", minWidth: 12 },
  { header: "Departure Mode of Travel", key: "departureTravelMode", minWidth: 18 },
  { header: "Departure station", key: "departureStation", minWidth: 16 },
  { header: "Accommodation", key: "accommodation", minWidth: 14 },
  { header: "Remarks", key: "remarks", minWidth: 18 },
];

export const PAID_VISITOR_PDF_COLUMNS = [
  { header: "#", key: "srNo", minWidth: 6, pdfWidth: 10 },
  { header: "Register Id", key: "registerId", minWidth: 12, pdfWidth: 18 },
  { header: "Name", key: "memberName", minWidth: 28, pdfWidth: 40 },
  { header: "Family Id", key: "familyId", minWidth: 12, pdfWidth: 18 },
  { header: "Region", key: "regionShort", minWidth: 8, pdfWidth: 14 },
  { header: "City", key: "city", minWidth: 12, pdfWidth: 22 },
  { header: "Mobile", key: "mobileNo", minWidth: 12, pdfWidth: 22 },
  { header: "Accommodation", key: "accommodation", minWidth: 14, pdfWidth: 22 },
  { header: "Arrival", key: "arrival", minWidth: 18, pdfWidth: 34 },
  { header: "Departure", key: "departure", minWidth: 18, pdfWidth: 34 },
  { header: "Remarks", key: "remarks", minWidth: 18, pdfWidth: 20 },
];

export const buildPaidVisitorRow = (visitor, index) => ({
  srNo: index + 1,
  registerId: visitor?.registerId || "—",
  familyId: visitor?.familyId || "—",
  memberName: visitor?.memberName || "—",
  region: getRegionLabel(visitor?.regionName) || visitor?.regionName || "—",
  regionShort: getRegionShortName(visitor?.regionName) || "—",
  city: visitor?.city || "—",
  mobileNo: visitor?.mobileNo || "—",
  dateOfArrival: visitor?.dateOfArrival || "—",
  timeOfArrival: visitor?.timeOfArrival || "—",
  modeOfTravel: visitor?.modeOfTravel || "—",
  arrivalStation: visitor?.arrivalStation || "—",
  dateOfDeparture: visitor?.dateOfDeparture || "—",
  timeOfDeparture: visitor?.timeOfDeparture || "—",
  departureTravelMode: visitor?.departureTravelMode || "—",
  departureStation: visitor?.departureStation || "—",
  accommodation: visitor?.hasAccommodation
    ? [visitor?.accommodation?.name || "Yes", visitor?.accommodationNote]
        .filter(Boolean)
        .join(" — ")
    : "No",
  remarks: visitor?.remarks || "—",
  arrival: formatTravelDetails({
    when: [visitor?.dateOfArrival, visitor?.timeOfArrival]
      .filter(Boolean)
      .join(" "),
    mode: visitor?.modeOfTravel,
    station: visitor?.arrivalStation,
  }),
  departure: formatTravelDetails({
    when: [visitor?.dateOfDeparture, visitor?.timeOfDeparture]
      .filter(Boolean)
      .join(" "),
    mode: visitor?.departureTravelMode,
    station: visitor?.departureStation,
  }),
});

/** Meeting list export — same columns as the Meeting page (no check-in flag column). */
export const MEETING_EXPORT_COLUMNS = [
  { header: "#", key: "srNo", minWidth: 6, pdfWidth: 12 },
  { header: "Region", key: "region", minWidth: 18 },
  { header: "Member Name", key: "memberName", minWidth: 24 },
  { header: "Designation", key: "membersDesignation", minWidth: 18 },
  { header: "Mobile", key: "mobileNo", minWidth: 15 },
  { header: "City", key: "city", minWidth: 14 },
];

export const buildMeetingRow = (visitor, index) => ({
  srNo: index + 1,
  region: getRegionLabel(visitor?.regionName) || "—",
  memberName: visitor?.memberName || "—",
  membersDesignation: visitor?.membersDesignation || "—",
  mobileNo: visitor?.mobileNo || "—",
  city: visitor?.city || "—",
});

const meetingLocationIdOf = (visitor) => {
  const value = visitor?.meetingLocation;
  if (!value) return "";
  if (typeof value === "object") return String(value.id || value._id || "");
  return String(value);
};

const pushMeetingSection = (sheets, { locationName, kind, visitors }) => {
  if (!visitors.length) return;
  const label = kind === "checked" ? "Checked In" : "Not Checked In";
  const titleBase = String(locationName || "Meeting").trim() || "Meeting";
  const suffix = ` - ${label}`;
  const shortName = `${titleBase.slice(0, Math.max(1, 31 - suffix.length)).trim()}${suffix}`;
  sheets.push({
    name: shortName,
    // Centered PDF title uses the location name; status stays in sheet name/title.
    locationName: titleBase,
    title: `${titleBase} — ${label}`,
    subtitle: `${titleBase} — ${label} [Total - ${visitors.length}]`,
    statusLabel: label,
    columns: MEETING_EXPORT_COLUMNS,
    rows: visitors.map((row, index) => buildMeetingRow(row, index)),
    centerCols: [0],
  });
};

/**
 * Location-based meeting export — includes Checked In visitors per location
 * as well as Not Checked In (open) visitors visible on the Meeting list.
 */
export const buildMeetingSheets = (visitors = [], locations = []) => {
  const checkedByLocation = new Map();
  const notCheckedIn = [];

  for (const visitor of visitors) {
    if (!visitor?.checkedIn) {
      notCheckedIn.push(visitor);
      continue;
    }
    const locationId = meetingLocationIdOf(visitor) || "__unknown__";
    if (!checkedByLocation.has(locationId)) {
      checkedByLocation.set(locationId, []);
    }
    checkedByLocation.get(locationId).push(visitor);
  }

  const knownLocations = (Array.isArray(locations) ? locations : [])
    .map((loc) => ({
      id: String(loc?.id || loc?._id || ""),
      name: String(loc?.name || "").trim() || "Meeting",
    }))
    .filter((loc) => loc.id);

  const locationList =
    knownLocations.length > 0
      ? knownLocations
      : [...checkedByLocation.keys()]
          .filter((id) => id !== "__unknown__")
          .map((id) => {
            const sample = checkedByLocation.get(id)?.[0];
            const name =
              sample?.meetingLocation?.name ||
              `Meeting ${id.slice(-4)}`;
            return { id, name };
          });

  const sheets = [];
  for (const location of locationList) {
    pushMeetingSection(sheets, {
      locationName: location.name,
      kind: "checked",
      visitors: checkedByLocation.get(location.id) || [],
    });
  }

  // Checked-in visitors with a missing/unknown location.
  const unknownChecked = checkedByLocation.get("__unknown__") || [];
  if (unknownChecked.length) {
    pushMeetingSection(sheets, {
      locationName: "Unknown location",
      kind: "checked",
      visitors: unknownChecked,
    });
  }

  if (notCheckedIn.length) {
    pushMeetingSection(sheets, {
      locationName:
        locationList.length === 1 ? locationList[0].name : "Open Karykartas",
      kind: "unchecked",
      visitors: notCheckedIn,
    });
  }

  return sheets;
};

export const ACCOMMODATION_EXPORT_COLUMNS = [
  { header: "#", key: "srNo", minWidth: 6, pdfWidth: 8 },
  { header: "Name", key: "name", minWidth: 24, pdfWidth: 28 },
  { header: "Address", key: "address", minWidth: 40, pdfWidth: 20 },
  { header: "Contact Person", key: "contactPersonName", minWidth: 20, pdfWidth: 26 },
  { header: "Contact Number", key: "contactPersonNumber", minWidth: 16, pdfWidth: 26 },
  { header: "Players", key: "playerCount", minWidth: 9, pdfWidth: 15 },
  { header: "Members", key: "memberCount", minWidth: 10, pdfWidth: 17 },
  { header: "Karykartas", key: "visitorCount", minWidth: 12, pdfWidth: 22 },
  { header: "Remarks", key: "remarks", minWidth: 18, pdfWidth: 18, blank: true },
];

export const buildAccommodationRow = (
  accommodation,
  index,
  playerCount = 0,
  visitorCount = 0,
  memberCount = Number(accommodation?.memberCount) || 0,
  convenorCount = Number(accommodation?.convenorCount ?? accommodation?.otherCount) || 0,
) => ({
  srNo: index + 1,
  name: accommodation?.name || "—",
  address: accommodation?.address || "—",
  contactPersonName: accommodation?.contactPersonName || "—",
  contactPersonNumber: accommodation?.contactPersonNumber || "—",
  playerCount: String(playerCount),
  memberCount: String(memberCount),
  convenorCount: String(convenorCount),
  teamCount: String(Number(playerCount) + Number(memberCount)),
  otherCount: String(convenorCount),
  visitorCount: String(visitorCount),
  remarks: "",
});

/** Columns of the team people staying at this accommodation. */
export const ACCOMMODATION_TEAM_COLUMNS = [
  { header: "Region", key: "region", minWidth: 10, pdfWidth: 16 },
  { header: "Room", key: "accommodationNote", minWidth: 12, fitContent: true },
  { header: "Member Name", key: "name", minWidth: 22, pdfWidth: 34 },
  { header: "Team Name", key: "teamName", minWidth: 22, pdfWidth: 48 },
  { header: "Gender", key: "gender", minWidth: 9, pdfWidth: 17 },
  { header: "Mobile No", key: "number", minWidth: 14, pdfWidth: 24 },
  { header: "Remarks", key: "remarks", minWidth: 18, pdfWidth: 19, blank: true },
];

/** Columns of the "visitors staying at this accommodation" tables. */
export const ACCOMMODATION_VISITOR_COLUMNS = [
  { header: "#", key: "srNo", minWidth: 6, pdfWidth: 8 },
  { header: "Register Id", key: "registerId", minWidth: 12, pdfWidth: 16 },
  { header: "Member Name", key: "memberName", minWidth: 22, pdfWidth: 26 },
  { header: "Region", key: "region", minWidth: 10, pdfWidth: 14 },
  { header: "City", key: "city", minWidth: 12, pdfWidth: 16 },
  { header: "Mobile", key: "mobileNo", minWidth: 12, pdfWidth: 20 },
  { header: "Designation", key: "membersDesignation", minWidth: 14, pdfWidth: 18 },
  { header: "Arrival", key: "arrival", minWidth: 16, pdfWidth: 20 },
  { header: "Departure", key: "departure", minWidth: 16, pdfWidth: 20 },
  { header: "Room", key: "accommodationNote", minWidth: 12, fitContent: true },
  { header: "Remarks", key: "remarks", minWidth: 18, pdfWidth: 18, blank: true },
];

/** Columns of the members staying at this accommodation. */
export const ACCOMMODATION_OTHER_COLUMNS = [
  { header: "#", key: "srNo", minWidth: 6, pdfWidth: 8 },
  { header: "Region", key: "region", minWidth: 10, pdfWidth: 18 },
  { header: "Name", key: "name", minWidth: 22, pdfWidth: 36 },
  { header: "Designation", key: "designation", minWidth: 18, pdfWidth: 28 },
  { header: "Contact Number", key: "contactNumber", minWidth: 14, pdfWidth: 32 },
  { header: "Room", key: "accommodationNote", minWidth: 12, fitContent: true },
  { header: "Remarks", key: "remarks", minWidth: 18, pdfWidth: 20, blank: true },
];

/** Room occupancy counts shown after the accommodation summary. */
export const ACCOMMODATION_ROOM_SUMMARY_COLUMNS = [
  { header: "#", key: "srNo", minWidth: 6, pdfWidth: 8 },
  { header: "Room", key: "accommodationNote", minWidth: 12, fitContent: true },
  { header: "Players", key: "playerCount", minWidth: 9, pdfWidth: 18 },
  { header: "Members", key: "memberCount", minWidth: 10, pdfWidth: 22 },
  { header: "Karykartas", key: "visitorCount", minWidth: 12, pdfWidth: 24 },
  { header: "Remarks", key: "remarks", minWidth: 18, pdfWidth: 18, blank: true },
];

/** Combined people staying at one accommodation, sorted by room. */
export const ACCOMMODATION_ROOM_COLUMNS = [
  { header: "#", key: "srNo", minWidth: 6, pdfWidth: 8 },
  { header: "Region", key: "region", minWidth: 10, pdfWidth: 14 },
  { header: "Room", key: "accommodationNote", minWidth: 12, fitContent: true },
  { header: "Name", key: "name", minWidth: 22, pdfWidth: 36 },
  { header: "Team Name", key: "teamName", minWidth: 22, pdfWidth: 40 },
  { header: "Gender", key: "gender", minWidth: 9, pdfWidth: 16 },
  { header: "Mobile No", key: "number", minWidth: 14, pdfWidth: 22 },
  { header: "Type", key: "type", minWidth: 16, pdfWidth: 28 },
  { header: "Remarks", key: "remarks", minWidth: 18, pdfWidth: 18, blank: true },
];

const ACCOMMODATION_SECTION_META = {
  players: {
    columns: ACCOMMODATION_TEAM_COLUMNS,
    label: "Players",
    one: "Player",
    many: "Players",
    centerCols: [],
  },
  members: {
    columns: ACCOMMODATION_TEAM_COLUMNS,
    label: "Members",
    one: "Member",
    many: "Members",
    centerCols: [],
  },
  teams: {
    columns: ACCOMMODATION_TEAM_COLUMNS,
    label: "Members",
    one: "Member",
    many: "Members",
    centerCols: [],
  },
  convenors: {
    columns: ACCOMMODATION_OTHER_COLUMNS,
    label: "Convenors",
    one: "Convenor",
    many: "Convenors",
    centerCols: [0],
  },
  others: {
    columns: ACCOMMODATION_OTHER_COLUMNS,
    label: "Convenors",
    one: "Convenor",
    many: "Convenors",
    centerCols: [0],
  },
  visitors: {
    columns: ACCOMMODATION_VISITOR_COLUMNS,
    label: "Karykartas",
    one: "Karykarta",
    many: "Karykartas",
    centerCols: [0],
  },
  room: {
    columns: ACCOMMODATION_ROOM_COLUMNS,
    label: "Room Wise",
    one: "Person",
    many: "People",
    centerCols: [0],
  },
};

/** Columns, labels, and centered columns for a report section kind. */
export const accommodationSectionMeta = (kind) =>
  ACCOMMODATION_SECTION_META[kind] || ACCOMMODATION_SECTION_META.teams;

/**
 * Players, managers, coaches, and caretakers with an assigned accommodation.
 * Player names need `team.players` populated.
 */
export const collectSeparateStays = (teams = []) => {
  const people = [];
  teams.forEach((team) => {
    ["manager", "coach"].forEach((role) => {
      const accommodation = idOfRef(team?.[`${role}Accommodation`]);
      if (!accommodation) return;
      people.push({
        accommodation,
        role,
        teamName: team?.teamName,
        region: team?.region,
        name: team?.[`${role}Name`] || (role === "manager" ? team?.contactPersonName : ""),
        number: team?.[`${role}Number`] || (role === "manager" ? team?.contactPersonNumber : ""),
        gender: team?.[`${role}Gender`],
        accommodationNote: team?.[`${role}AccommodationNote`],
      });
    });
    (Array.isArray(team?.caretakers) ? team.caretakers : []).forEach(
      (caretaker) => {
        const accommodation = idOfRef(caretaker?.accommodation);
        if (!accommodation) return;
        people.push({
          accommodation,
          role: "caretaker",
          teamName: team?.teamName,
          region: team?.region,
          name: caretaker?.name,
          number: caretaker?.number,
          gender: caretaker?.gender,
          accommodationNote: caretaker?.accommodationNote,
        });
      },
    );
    const teamPlayers = Array.isArray(team?.players) ? team.players : [];
    (Array.isArray(team?.playerAccommodations)
      ? team.playerAccommodations
      : []
    ).forEach((entry) => {
      const accommodation = idOfRef(entry?.accommodation);
      if (!accommodation) return;
      const playerId = String(idOfRef(entry?.player) || "");
      const player = teamPlayers.find(
        (row) => row && String(idOfRef(row)) === playerId,
      );
      people.push({
        accommodation,
        role: "player",
        teamName: team?.teamName,
        region: team?.region,
        name: [player?.firstName, player?.lastName]
          .map((part) => String(part || "").trim())
          .filter(Boolean)
          .join(" "),
        number: player?.mobile,
        gender: player?.gender,
        accommodationNote: entry?.accommodationNote,
      });
    });
  });
  return people;
};

const buildAccommodationMemberRow = (member, index) => ({
  srNo: index + 1,
  region: cellText(getRegionShortName(member?.region) || member?.region),
  name: cellText(member?.name),
  designation: cellText(member?.designation),
  contactNumber: cellText(member?.contactNumber),
  accommodationNote: cellText(member?.accommodationNote),
  remarks: "",
});

const buildAccommodationOtherRow = (person, index) => ({
  srNo: index + 1,
  region: cellText(getRegionShortName(person?.region)),
  teamName: cellText(person?.teamName),
  name: cellText(person?.name),
  role: cellText(toPascalCase(person?.role)),
  gender: cellText(toPascalCase(person?.gender)),
  number: cellText(person?.number),
  accommodationNote: cellText(person?.accommodationNote),
  remarks: "",
});

const namedPerson = (value) => String(value || "").trim();

const rowTravelSummary = (row) => ({
  arrival: formatTravelDetails({
    when: [row?.dateOfArrival, row?.timeOfArrival].filter(Boolean).join(" "),
    mode: row?.modeOfTravel,
    station: row?.arrivalStation,
    details: row?.arrivalDetails,
  }),
  departure: formatTravelDetails({
    when: [row?.dateOfDeparture, row?.timeOfDeparture]
      .filter(Boolean)
      .join(" "),
    mode: row?.departureTravelMode,
    station: row?.departureStation,
    details: row?.departureDetails,
  }),
});

const buildAccommodationTeamRow = (person, index) =>
  person?.teamName || person?.role
    ? buildAccommodationOtherRow(person, index)
    : {
        srNo: index + 1,
        region: "—",
        teamName: cellText(person?.teamName),
        name: "—",
        role: "—",
        gender: "—",
        number: "—",
        accommodationNote: "—",
        remarks: "",
      };

const buildAccommodationVisitorRow = (visitor, index) => ({
  srNo: index + 1,
  registerId: cellText(visitor?.registerId),
  memberName: cellText(visitor?.memberName),
  region: cellText(getRegionShortName(visitor?.regionName)),
  city: cellText(visitor?.city),
  mobileNo: cellText(visitor?.mobileNo),
  membersDesignation: cellText(visitor?.membersDesignation),
  ...rowTravelSummary(visitor),
  accommodationNote: cellText(visitor?.accommodationNote),
  remarks: "",
});

const groupByAccommodationId = (rows = [], pickId) => {
  const map = new Map();
  rows.forEach((row) => {
    if (!row?.hasAccommodation) return;
    const id = String(pickId(row) || "");
    if (!id) return;
    if (!map.has(id)) map.set(id, []);
    map.get(id).push(row);
  });
  return map;
};

const excelSheetName = (value = "Sheet") =>
  String(value || "Sheet")
    .replace(/[\\/?*[\]:]/g, " ")
    .trim()
    .slice(0, 31) || "Sheet";

/**
 * Accommodations report: summary list (team, other, and visitor counts), then
 * detail sections for teams, others, and visitors linked to each place.
 * `others` defaults to the separate stays found on `teams`; pass it when
 * `teams` only covers some of them.
 */
const compareAccommodationNote = (a, b) => {
  const aNote = String(a?.accommodationNote || "").trim();
  const bNote = String(b?.accommodationNote || "").trim();
  if (!aNote && !bNote) return 0;
  if (!aNote) return 1;
  if (!bNote) return -1;
  return aNote.localeCompare(bNote, undefined, {
    numeric: true,
    sensitivity: "base",
  });
};

export const buildAccommodationReport = (
  accommodations = [],
  teams = [],
  visitors = [],
  { others = collectSeparateStays(teams) } = {},
) => {
  const visitorsByAccommodation = groupByAccommodationId(visitors, (row) =>
    idOfRef(row.accommodation),
  );
  const othersByAccommodation = new Map();
  others.forEach((person) => {
    const id = String(idOfRef(person?.accommodation) || "");
    if (!id) return;
    if (!othersByAccommodation.has(id)) othersByAccommodation.set(id, []);
    othersByAccommodation.get(id).push(person);
  });

  const sections = [];
  const listRows = accommodations.map((accommodation, index) => {
    const accommodationId = String(idOfRef(accommodation) || "");
    const accommodationPeople = [
      ...(othersByAccommodation.get(accommodationId) || []),
    ].sort(
      (a, b) =>
        compareAccommodationNote(a, b) ||
        String(a?.teamName || "").localeCompare(String(b?.teamName || "")) ||
        String(a?.name || "").localeCompare(String(b?.name || "")),
    );
    const accommodationPlayers = accommodationPeople.filter(
      (person) => person?.role === "player",
    );
    const accommodationMembers = accommodationPeople.filter(
      (person) => person?.role !== "player",
    );
    const accommodationVisitors = [
      ...(visitorsByAccommodation.get(accommodationId) || []),
    ].sort(
      (a, b) =>
        compareAccommodationNote(a, b) ||
        String(a?.memberName || "").localeCompare(String(b?.memberName || "")),
    );

    if (accommodationPlayers.length) {
      sections.push({
        kind: "players",
        name: accommodation?.name || "—",
        address: accommodation?.address || "",
        rows: accommodationPlayers.map(buildAccommodationTeamRow),
      });
    }
    if (accommodationMembers.length) {
      sections.push({
        kind: "members",
        name: accommodation?.name || "—",
        address: accommodation?.address || "",
        rows: accommodationMembers.map(buildAccommodationTeamRow),
      });
    }
    if (accommodationVisitors.length) {
      sections.push({
        kind: "visitors",
        name: accommodation?.name || "—",
        address: accommodation?.address || "",
        rows: accommodationVisitors.map(buildAccommodationVisitorRow),
      });
    }

    return buildAccommodationRow(
      accommodation,
      index,
      accommodationPlayers.length,
      accommodationVisitors.length,
      accommodationMembers.length,
    );
  });

  const totalOf = (kind) =>
    sections
      .filter((section) => section.kind === kind)
      .reduce((sum, section) => sum + section.rows.length, 0);

  return {
    listRows,
    sections,
    totalTeams: totalOf("players") + totalOf("members"),
    totalPlayers: totalOf("players"),
    totalMembers: totalOf("members"),
    totalVisitors: totalOf("visitors"),
  };
};

/** Excel: sheet 1 = accommodations list, then team/visitor sheets per place. */
export const buildAccommodationSheets = (report) => {
  const sheets = [
    {
      name: "Accommodations",
      title: "Accommodations Report",
      subtitle: `Accommodations Records - [Total - ${report.listRows.length}]`,
      columns: ACCOMMODATION_EXPORT_COLUMNS,
      rows: report.listRows,
      centerCols: [0, 5, 6, 7],
    },
  ];

  const usedNames = new Set(["accommodations"]);
  report.sections.forEach((section) => {
    const count = section.rows.length;
    const meta = accommodationSectionMeta(section.kind);
    const noun = count === 1 ? meta.one : meta.many;
    let sheetName = excelSheetName(`${section.name} ${meta.label}`);
    if (usedNames.has(sheetName.toLowerCase())) {
      sheetName = excelSheetName(`${sheetName} ${count}`);
    }
    usedNames.add(sheetName.toLowerCase());

    sheets.push({
      name: sheetName,
      title: `${section.name} — ${noun}`,
      subtitle: `${section.name}${
        section.address ? ` — ${section.address}` : ""
      } - [Total - ${count} ${noun}]`,
      columns: meta.columns,
      rows: section.rows,
      centerCols: meta.centerCols,
    });
  });

  return sheets;
};

const karykartaTypeLabel = (visitor) => {
  const designation = String(visitor?.membersDesignation || "").trim();
  return designation ? `Karykarta\n${designation}` : "Karykarta";
};

const buildAccommodationRoomStayRow = (person, index) => ({
  srNo: index + 1,
  region: cellText(getRegionShortName(person?.region) || person?.region),
  accommodationNote: cellText(person?.accommodationNote),
  name: cellText(person?.name),
  teamName: cellText(person?.teamName),
  gender: cellText(toPascalCase(person?.gender)),
  number: cellText(person?.number),
  type: cellText(toPascalCase(person?.role || person?.kind)),
  remarks: "",
});

const buildAccommodationRoomVisitorRow = (visitor, index) => ({
  srNo: index + 1,
  region: cellText(getRegionShortName(visitor?.regionName)),
  accommodationNote: cellText(visitor?.accommodationNote),
  name: cellText(visitor?.memberName),
  teamName: cellText(visitor?.registerId),
  gender: cellText(toPascalCase(visitor?.gender)),
  number: cellText(visitor?.mobileNo),
  type: karykartaTypeLabel(visitor),
  remarks: "",
});

const compareRoomThenName = (a, b) =>
  compareAccommodationNote(a, b) ||
  String(a?.name || "").localeCompare(String(b?.name || ""), undefined, {
    sensitivity: "base",
  });

const roomStayKind = (row) => {
  const type = String(row?.type || "");
  if (type === "Player") return "player";
  if (type.startsWith("Karykarta")) return "karykarta";
  return "member";
};

/** Count players, members, and karykartas in each room of one combined list. */
const buildRoomSummaryRows = (combined = []) => {
  const byRoom = new Map();
  combined.forEach((row) => {
    const room = String(row?.accommodationNote || "").trim();
    if (!byRoom.has(room)) {
      byRoom.set(room, {
        accommodationNote: room,
        playerCount: 0,
        memberCount: 0,
        visitorCount: 0,
      });
    }
    const bucket = byRoom.get(room);
    const kind = roomStayKind(row);
    if (kind === "player") bucket.playerCount += 1;
    else if (kind === "karykarta") bucket.visitorCount += 1;
    else bucket.memberCount += 1;
  });

  return [...byRoom.values()]
    .sort(compareAccommodationNote)
    .map((row, index) => ({
      srNo: index + 1,
      accommodationNote: cellText(row.accommodationNote),
      playerCount: String(row.playerCount),
      memberCount: String(row.memberCount),
      visitorCount: String(row.visitorCount),
      remarks: "",
    }));
};

/**
 * Room-wise accommodations report: same summary as Accommodation Wise, then
 * one combined list per place with players, members, and karykartas sorted by room.
 */
export const buildAccommodationRoomReport = (
  accommodations = [],
  teams = [],
  visitors = [],
  { others = collectSeparateStays(teams) } = {},
) => {
  const summary = buildAccommodationReport(accommodations, teams, visitors, {
    others,
  });
  const visitorsByAccommodation = groupByAccommodationId(visitors, (row) =>
    idOfRef(row.accommodation),
  );
  const othersByAccommodation = new Map();
  others.forEach((person) => {
    const id = String(idOfRef(person?.accommodation) || "");
    if (!id) return;
    if (!othersByAccommodation.has(id)) othersByAccommodation.set(id, []);
    othersByAccommodation.get(id).push(person);
  });

  const sections = [];
  const roomSummaries = [];
  accommodations.forEach((accommodation) => {
    const accommodationId = String(idOfRef(accommodation) || "");
    const combined = [
      ...(othersByAccommodation.get(accommodationId) || []).map((person) => ({
        ...buildAccommodationRoomStayRow(person, 0),
        accommodationNote: String(person?.accommodationNote || "").trim(),
      })),
      ...(visitorsByAccommodation.get(accommodationId) || []).map((visitor) => ({
        ...buildAccommodationRoomVisitorRow(visitor, 0),
        accommodationNote: String(visitor?.accommodationNote || "").trim(),
      })),
    ].sort(compareRoomThenName);

    if (!combined.length) return;
    roomSummaries.push({
      name: accommodation?.name || "—",
      address: accommodation?.address || "",
      rows: buildRoomSummaryRows(combined),
    });
    sections.push({
      kind: "room",
      name: accommodation?.name || "—",
      address: accommodation?.address || "",
      rows: combined.map((row, index) => ({
        ...row,
        srNo: index + 1,
        accommodationNote: cellText(row.accommodationNote),
      })),
    });
  });

  return {
    ...summary,
    sections,
    roomSummaries,
    roomSummaryRows: roomSummaries.flatMap((entry) => entry.rows),
  };
};

/** Excel: accommodations list, room occupancy summary, then one sheet per place. */
export const buildAccommodationRoomSheets = (report) => {
  const sheets = [
    {
      name: "Accommodations",
      title: "Accommodations Room Wise Report",
      subtitle: `Accommodations Records - [Total - ${report.listRows.length}]`,
      columns: ACCOMMODATION_EXPORT_COLUMNS,
      rows: report.listRows,
      centerCols: [0, 5, 6, 7],
    },
  ];

  const roomSummaries = Array.isArray(report.roomSummaries)
    ? report.roomSummaries
    : [];
  const usedNames = new Set(["accommodations"]);
  roomSummaries.forEach((entry) => {
    const count = entry.rows.length;
    let sheetName =
      roomSummaries.length === 1
        ? "Room Summary"
        : excelSheetName(`${entry.name} Rooms`);
    if (usedNames.has(sheetName.toLowerCase())) {
      sheetName = excelSheetName(`${sheetName} ${count}`);
    }
    usedNames.add(sheetName.toLowerCase());
    sheets.push({
      name: sheetName,
      title: `${entry.name} — Room Wise Summary`,
      subtitle: `${entry.name}${
        entry.address ? ` — ${entry.address}` : ""
      } - [Total - ${count} ${count === 1 ? "Room" : "Rooms"}]`,
      columns: ACCOMMODATION_ROOM_SUMMARY_COLUMNS,
      rows: entry.rows,
      centerCols: [0, 1, 2, 3, 4],
    });
  });

  report.sections.forEach((section) => {
    const count = section.rows.length;
    const meta = accommodationSectionMeta(section.kind);
    const noun = count === 1 ? meta.one : meta.many;
    let sheetName = excelSheetName(section.name);
    if (usedNames.has(sheetName.toLowerCase())) {
      sheetName = excelSheetName(`${sheetName} ${count}`);
    }
    usedNames.add(sheetName.toLowerCase());

    sheets.push({
      name: sheetName,
      title: `${section.name} — Room Wise`,
      subtitle: `${section.name}${
        section.address ? ` — ${section.address}` : ""
      } - [Total - ${count} ${noun}]`,
      columns: meta.columns,
      rows: section.rows,
      centerCols: meta.centerCols,
    });
  });

  return sheets;
};

export const ACCOMMODATION_REGION_COLUMNS = [
  { header: "#", key: "srNo", minWidth: 6, pdfWidth: 8 },
  { header: "Region", key: "region", minWidth: 16, pdfWidth: 20 },
  { header: "Players", key: "playerCount", minWidth: 9, pdfWidth: 16 },
  { header: "Members", key: "memberCount", minWidth: 10, pdfWidth: 18 },
  { header: "Karykartas", key: "visitorCount", minWidth: 12, pdfWidth: 22 },
  { header: "Accommodations", key: "accommodations", minWidth: 40, pdfWidth: 92 },
  { header: "Remarks", key: "remarks", minWidth: 18, pdfWidth: 18, blank: true },
];

/** Region sections replace the Region column with the accommodation each row stays at. */
export const ACCOMMODATION_REGION_TEAM_COLUMNS = [
  { header: "#", key: "srNo", minWidth: 6, pdfWidth: 8 },
  { header: "Accommodation", key: "accommodation", minWidth: 20, pdfWidth: 26 },
  { header: "Team Name", key: "teamName", minWidth: 22, pdfWidth: 40 },
  { header: "Member Name", key: "name", minWidth: 22, pdfWidth: 28 },
  { header: "Designation", key: "role", minWidth: 12, pdfWidth: 20 },
  { header: "Gender", key: "gender", minWidth: 9, pdfWidth: 14 },
  { header: "Mobile No", key: "number", minWidth: 14, pdfWidth: 22 },
  { header: "Room", key: "accommodationNote", minWidth: 12, fitContent: true },
  { header: "Remarks", key: "remarks", minWidth: 18, pdfWidth: 16, blank: true },
];

export const ACCOMMODATION_REGION_OTHER_COLUMNS = [
  { header: "#", key: "srNo", minWidth: 6, pdfWidth: 8 },
  { header: "Accommodation", key: "accommodation", minWidth: 20, pdfWidth: 32 },
  { header: "Name", key: "name", minWidth: 22, pdfWidth: 34 },
  { header: "Designation", key: "designation", minWidth: 18, pdfWidth: 26 },
  { header: "Contact Number", key: "contactNumber", minWidth: 14, pdfWidth: 32 },
  { header: "Room", key: "accommodationNote", minWidth: 12, fitContent: true },
  { header: "Remarks", key: "remarks", minWidth: 18, pdfWidth: 20, blank: true },
];

export const ACCOMMODATION_REGION_VISITOR_COLUMNS = [
  { header: "#", key: "srNo", minWidth: 6, pdfWidth: 8 },
  { header: "Accommodation", key: "accommodation", minWidth: 20, pdfWidth: 22 },
  { header: "Register Id", key: "registerId", minWidth: 12, pdfWidth: 16 },
  { header: "Member Name", key: "memberName", minWidth: 22, pdfWidth: 24 },
  { header: "City", key: "city", minWidth: 12, pdfWidth: 16 },
  { header: "Mobile", key: "mobileNo", minWidth: 12, pdfWidth: 20 },
  { header: "Designation", key: "membersDesignation", minWidth: 14, pdfWidth: 18 },
  { header: "Arrival", key: "arrival", minWidth: 16, pdfWidth: 16 },
  { header: "Departure", key: "departure", minWidth: 16, pdfWidth: 16 },
  { header: "Room", key: "accommodationNote", minWidth: 12, fitContent: true },
  { header: "Remarks", key: "remarks", minWidth: 18, pdfWidth: 18, blank: true },
];

const ACCOMMODATION_REGION_SECTION_META = {
  players: { ...ACCOMMODATION_SECTION_META.players, columns: ACCOMMODATION_REGION_TEAM_COLUMNS },
  members: { ...ACCOMMODATION_SECTION_META.members, columns: ACCOMMODATION_REGION_TEAM_COLUMNS },
  teams: { ...ACCOMMODATION_SECTION_META.members, columns: ACCOMMODATION_REGION_TEAM_COLUMNS },
  convenors: { ...ACCOMMODATION_SECTION_META.convenors, columns: ACCOMMODATION_REGION_OTHER_COLUMNS },
  others: { ...ACCOMMODATION_SECTION_META.convenors, columns: ACCOMMODATION_REGION_OTHER_COLUMNS },
  visitors: {
    ...ACCOMMODATION_SECTION_META.visitors,
    columns: ACCOMMODATION_REGION_VISITOR_COLUMNS,
  },
};

const NO_REGION = "No region";

/**
 * Region-wise accommodations report: teams, others, and visitors staying at
 * the given accommodations, grouped by their region, each row naming its
 * accommodation. Regions sort by code; records without one come last.
 */
export const buildAccommodationRegionReport = (
  accommodations = [],
  teams = [],
  visitors = [],
  { others = collectSeparateStays(teams) } = {},
) => {
  const accommodationNames = new Map(
    accommodations.map((row) => [
      String(idOfRef(row) || ""),
      String(row?.name || "").trim() || "—",
    ]),
  );
  const nameOf = (ref) => accommodationNames.get(String(idOfRef(ref) || ""));
  const regions = new Map();
  const regionOf = (code) => {
    const key = String(code || "").trim() || NO_REGION;
    if (!regions.has(key)) {
      regions.set(key, {
        players: [],
        members: [],
        visitors: [],
        places: new Set(),
      });
    }
    return regions.get(key);
  };
  const add = (kind, code, record, accommodation) => {
    const group = regionOf(code);
    group[kind].push({ record, accommodation });
    group.places.add(accommodation);
  };

  others.forEach((person) => {
    const accommodation = nameOf(person?.accommodation);
    if (!accommodation) return;
    add(
      person?.role === "player" ? "players" : "members",
      getRegionCode(person?.region),
      person,
      accommodation,
    );
  });
  visitors.forEach((visitor) => {
    const accommodation = visitor?.hasAccommodation ? nameOf(visitor.accommodation) : null;
    if (accommodation) {
      add("visitors", getRegionShortName(visitor?.regionName), visitor, accommodation);
    }
  });

  const byPlace = (nameKey) => (a, b) =>
    a.accommodation.localeCompare(b.accommodation) ||
    compareAccommodationNote(a.record, b.record) ||
    String(a.record?.[nameKey] || "").localeCompare(String(b.record?.[nameKey] || ""));
  const builders = {
    players: { build: buildAccommodationTeamRow, nameKey: "teamName" },
    members: { build: buildAccommodationTeamRow, nameKey: "teamName" },
    visitors: { build: buildAccommodationVisitorRow, nameKey: "memberName" },
  };

  const regionKeys = [...regions.keys()].sort((a, b) =>
    a === NO_REGION ? 1 : b === NO_REGION ? -1 : a.localeCompare(b),
  );
  const sections = [];
  const listRows = regionKeys.map((key, index) => {
    const group = regions.get(key);
    const label = key === NO_REGION ? NO_REGION : getRegionShortName(key) || key;
    Object.entries(builders).forEach(([kind, { build, nameKey }]) => {
      if (!group[kind].length) return;
      sections.push({
        kind,
        code: key,
        name: label,
        address: "",
        rows: [...group[kind]]
          .sort(byPlace(nameKey))
          .map(({ record, accommodation }, rowIndex) => ({
            ...build(record, rowIndex),
            accommodation,
          })),
      });
    });
    return {
      srNo: index + 1,
      region: label,
      playerCount: String(group.players.length),
      memberCount: String(group.members.length),
      teamCount: String(group.players.length + group.members.length),
      visitorCount: String(group.visitors.length),
      accommodations: [...group.places].sort().join(", "),
      remarks: "",
    };
  });

  return { listRows, sections };
};

/** Excel: sheet 1 = regions summary, then team/other/visitor sheets per region. */
export const buildAccommodationRegionSheets = (report) => {
  const sheets = [
    {
      name: "Regions",
      title: "Accommodations Region Wise Report",
      subtitle: `Regions - [Total - ${report.listRows.length}]`,
      columns: ACCOMMODATION_REGION_COLUMNS,
      rows: report.listRows,
      centerCols: [0, 2, 3, 4],
    },
  ];

  const usedNames = new Set(["regions"]);
  report.sections.forEach((section) => {
    const count = section.rows.length;
    const meta = ACCOMMODATION_REGION_SECTION_META[section.kind];
    const noun = count === 1 ? meta.one : meta.many;
    let sheetName = excelSheetName(`${section.code} ${meta.label}`);
    if (usedNames.has(sheetName.toLowerCase())) {
      sheetName = excelSheetName(`${sheetName} ${count}`);
    }
    usedNames.add(sheetName.toLowerCase());

    sheets.push({
      name: sheetName,
      title: `${section.name} — ${noun}`,
      subtitle: `${section.name} - [Total - ${count} ${noun}]`,
      columns: meta.columns,
      rows: section.rows,
      centerCols: meta.centerCols,
    });
  });

  return sheets;
};

const convenorList = (team) =>
  Array.isArray(team?.sportsConvenors) ? team.sportsConvenors : [];

const convenorNames = (team) =>
  convenorList(team)
    .map((item) => String(item?.name || "").trim())
    .filter(Boolean)
    .join(", ") || "—";

const convenorNumbers = (team) =>
  convenorList(team)
    .map((item) => String(item?.contactNumber || "").trim())
    .filter(Boolean)
    .join(", ") || "—";

export const TEAM_EXPORT_COLUMNS = [
  { header: "#", key: "srNo", minWidth: 6, pdfWidth: 7 },
  { header: "Photo", key: "__photo", type: "image", minWidth: 11, pdfWidth: 14 },
  { header: "Team Name", key: "teamName", minWidth: 20 },
  { header: "Team type", key: "teamType", minWidth: 11 },
  { header: "Sport", key: "sport", minWidth: 13 },
  { header: "Region", key: "region", minWidth: 10, pdfWidth: 11 },
  { header: "Sponsor / Council / Captain / VC", key: "teamMeta", minWidth: 28 },
  { header: "Manager", key: "contactPersonName", minWidth: 16 },
  { header: "Manager number", key: "contactPersonNumber", minWidth: 14 },
  { header: "Manager T-shirt size", key: "managerTShirtSize", minWidth: 16 },
  { header: "Manager T-shirt Quantity", key: "managerTShirtQuantity", minWidth: 18 },
  { header: "Coach", key: "coachName", minWidth: 16 },
  { header: "Coach number", key: "coachNumber", minWidth: 14 },
  { header: "Coach T-shirt size", key: "coachTShirtSize", minWidth: 16 },
  { header: "Coach T-shirt Quantity", key: "coachTShirtQuantity", minWidth: 18 },
  { header: "Total players", key: "totalPlayers", minWidth: 12, pdfWidth: 11 },
  { header: "Accommodation", key: "accommodation", minWidth: 15 },
  { header: "Accommodation note", key: "accommodationNote", minWidth: 18 },
];

const compareTeamRegionThenName = (a, b) => {
  const regionCompare = String(getRegionLabel(a?.region) || a?.region || "").localeCompare(
    String(getRegionLabel(b?.region) || b?.region || ""),
    undefined,
    { sensitivity: "base" },
  );
  if (regionCompare) return regionCompare;
  return String(a?.teamName || "").localeCompare(String(b?.teamName || ""), undefined, {
    sensitivity: "base",
  });
};

/**
 * Groups teams by sport (sorted alphabetically by sport name, "Other" last).
 * Teams within each sport are ordered by region name, then team name.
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

  return Array.from(map.values())
    .map((group) => ({
      ...group,
      teams: [...group.teams].sort(compareTeamRegionThenName),
    }))
    .sort((a, b) => {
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
    contactPersonName: cellText(team?.managerName || team?.contactPersonName),
    contactPersonNumber: cellText(
      team?.managerNumber || team?.contactPersonNumber,
    ),
    ...(() => {
      const shirt = tShirtExcelCells(
        team?.managerTShirtSize,
        team?.managerTShirtQuantity,
      );
      return {
        managerTShirtSize: shirt.tShirtSize,
        managerTShirtQuantity: shirt.tShirtQuantity,
      };
    })(),
    coachName: cellText(team?.coachName),
    coachNumber: cellText(team?.coachNumber),
    ...(() => {
      const shirt = tShirtExcelCells(
        team?.coachName ? team?.coachTShirtSize || "M" : "",
        team?.coachTShirtQuantity,
      );
      return {
        coachTShirtSize: shirt.tShirtSize,
        coachTShirtQuantity: shirt.tShirtQuantity,
      };
    })(),
    totalPlayers: String(players.length),
    accommodation: cellText(teamAccommodationSummary(team).label || "—"),
    accommodationNote: cellText(teamAccommodationSummary(team).note || "—"),
  };
};

/**
 * Builds sport-grouped Teams data used by both PDF (per-sport Teams table followed
 * by each particular team's Players poster) and Excel (per-sport Teams + Players tabs).
 */
export const buildTeamSportSections = (
  teams = [],
  { includePlayers = true } = {},
) =>
  groupTeamsBySport(teams).map(({ sportName, teams: sportTeams }) => ({
    sportName,
    teams: sportTeams,
    records: includePlayers ? sportTeams.map(buildTeamRecord) : [],
    rows: sportTeams.map(buildTeamListRow),
  }));

/**
 * Builds the Teams Excel workbook sheets divided by sport:
 * for each sport, first `<Sport> - Teams` list, then (when `includePlayers` is true)
 * one sheet tab per team listing that team's players (matching the PDF structure).
 */
export const buildTeamSheets = (
  teams = [],
  { includePlayers = true, playersOnly = false } = {},
) => {
  const sections = buildTeamSportSections(teams, {
    includePlayers: includePlayers || playersOnly,
  });
  const sheets = [];

  sections.forEach(({ sportName, records, rows }) => {
    if (!playersOnly) {
      sheets.push({
        name: `${sportName} - Teams`,
        title: `${sportName} Teams Report`,
        subtitle: `${sportName} Teams Records - [Total - ${rows.length}]`,
        columns: TEAM_EXPORT_COLUMNS,
        rows,
        centerCols: [0, 15],
      });
    }

    if (!includePlayers) return;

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
        teamMeta.managerName
          ? `Manager: ${teamMeta.managerName}${
              teamMeta.managerNumber ? ` (${teamMeta.managerNumber})` : ""
            }${
              teamMeta.managerTShirtSize
                ? ` • ${teamMeta.managerTShirtSize} × ${Math.max(
                    1,
                    Math.floor(Number(teamMeta.managerTShirtQuantity) || 1),
                  )}`
                : ""
            }`
          : "",
        teamMeta.coachName
          ? `Coach: ${teamMeta.coachName}${
              teamMeta.coachNumber ? ` (${teamMeta.coachNumber})` : ""
            }${
              teamMeta.coachTShirtSize
                ? ` • ${teamMeta.coachTShirtSize} × ${Math.max(
                    1,
                    Math.floor(Number(teamMeta.coachTShirtQuantity) || 1),
                  )}`
                : ""
            }`
          : "",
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
      excelItemParts(item).forEach((part) => {
        if (!itemLabels.includes(part.label)) itemLabels.push(part.label);
      });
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
      let value;
      (record.items || []).some((item) => {
        const part = excelItemParts(item).find((entry) => entry.label === label);
        if (!part) return false;
        value = part.value;
        return true;
      });
      row[`item_${idx}`] = cellText(value);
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
