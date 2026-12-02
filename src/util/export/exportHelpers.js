import { EXPORT_BRAND } from "./exportConfig";
import { fetchImageBlob } from "../imageApi";

const pad = (n) => String(n).padStart(2, "0");

export const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
};

export const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const hours24 = date.getHours();
  const hours12 = hours24 % 12 || 12;
  const ampm = hours24 >= 12 ? "PM" : "AM";
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(hours12)}:${pad(date.getMinutes())} ${ampm}`;
};

export const titleCase = (value) => {
  const str = String(value || "").trim();
  if (!str) return "—";
  return str
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
};

export const safeText = (value, fallback = "—") => {
  if (value === undefined || value === null) return fallback;
  const text = String(value).trim();
  return text || fallback;
};

export const idOf = (value) => {
  if (!value) return "";
  if (typeof value === "object") return String(value.id || value._id || "");
  return String(value);
};

export const buildFileName = (moduleKey, extension, filtered = false) => {
  const now = new Date();
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
  const scope = filtered ? "_Filtered" : "";
  const label = String(moduleKey || "Report")
    .replace(/[^a-z0-9]+/gi, "_")
    .replace(/^_|_$/g, "");
  return `${EXPORT_BRAND.filePrefix}_${label}${scope}_${stamp}.${extension}`;
};

export const eventStatusLabel = (event) => {
  if (!event) return "—";
  if (event.eventEnd) return "Ended";
  if (event.eventStarted) return "Started";
  return "Scheduled";
};

export const teamNameOf = (team) => {
  if (!team) return "—";
  if (typeof team === "object") return safeText(team.teamName);
  return safeText(team);
};

export const sportNameOf = (sport) => {
  if (!sport) return "—";
  if (typeof sport === "object") return safeText(sport.sportName);
  return safeText(sport);
};

export const playerFullName = (player) => {
  if (!player) return "—";
  if (typeof player === "string") return player;
  const full = `${player.firstName || ""} ${player.lastName || ""}`.trim();
  return full || safeText(player.name);
};

/**
 * Derive date range & locations from actual events/teams/players so the cover page
 * always reflects live database records rather than hardcoded dates.
 */
export const deriveEventMetadata = ({ events = [], teams = [], sports = [] }) => {
  const dates = events
    .map((ev) => new Date(ev.eventStartDateTime))
    .filter((d) => !Number.isNaN(d.getTime()))
    .sort((a, b) => a - b);

  let dateRange = "Scheduled per Portal";
  if (dates.length === 1) {
    dateRange = formatDate(dates[0]);
  } else if (dates.length > 1) {
    const first = formatDate(dates[0]);
    const last = formatDate(dates[dates.length - 1]);
    dateRange = first === last ? first : `${first} – ${last}`;
  }

  const grounds = [
    ...new Set(
      [
        ...events.map((ev) => String(ev.eventGround || "").trim()),
        ...sports.flatMap((s) => (Array.isArray(s.grounds) ? s.grounds : [])),
      ].filter(Boolean),
    ),
  ];

  const regions = [
    ...new Set(
      teams.map((t) => String(t.region || "").trim()).filter(Boolean),
    ),
  ];

  const location =
    grounds.length > 0
      ? `${EXPORT_BRAND.region} (${grounds.slice(0, 4).join(", ")}${grounds.length > 4 ? ` +${grounds.length - 4}` : ""})`
      : regions.length > 0
        ? regions.join(", ")
        : EXPORT_BRAND.region;

  return { dateRange, location, grounds };
};

/**
 * Build cross-module lookup maps so Players show their Team/Sport and Teams show
 * their registered Events without duplicating backend logic.
 */
export const buildExportRelations = ({
  players = [],
  teams = [],
  events = [],
  sports = [],
  users = [],
}) => {
  const playerTeamsMap = new Map();
  const teamEventsMap = new Map();

  teams.forEach((team) => {
    const tName = safeText(team.teamName, "");
    const sName = sportNameOf(team.sport);
    const list = Array.isArray(team.players) ? team.players : [];
    list.forEach((p) => {
      const pId = idOf(p);
      if (!pId) return;
      if (!playerTeamsMap.has(pId)) {
        playerTeamsMap.set(pId, { teams: [], sports: [] });
      }
      const entry = playerTeamsMap.get(pId);
      if (tName && !entry.teams.includes(tName)) entry.teams.push(tName);
      if (sName && sName !== "—" && !entry.sports.includes(sName)) {
        entry.sports.push(sName);
      }
    });
  });

  events.forEach((ev) => {
    const evName = safeText(ev.eventName, "");
    [idOf(ev.team1), idOf(ev.team2)].filter(Boolean).forEach((tId) => {
      if (!teamEventsMap.has(tId)) teamEventsMap.set(tId, []);
      if (evName && !teamEventsMap.get(tId).includes(evName)) {
        teamEventsMap.get(tId).push(evName);
      }
    });
  });

  // Normalized flat rows for both PDF and Excel
  const teamRows = teams.map((team, idx) => {
    const tId = idOf(team);
    const evList = teamEventsMap.get(tId) || [];
    const members = Array.isArray(team.players) ? team.players : [];
    return {
      srNo: idx + 1,
      teamName: safeText(team.teamName),
      teamType: titleCase(team.teamType),
      sport: sportNameOf(team.sport),
      captain: safeText(team.captain),
      viceCaptain: safeText(team.viceCaptain),
      sponsor: safeText(team.sponsor),
      region: safeText(team.region),
      council: safeText(team.council),
      contactPerson: safeText(team.contactPersonName),
      contactNumber: safeText(team.contactPersonNumber),
      playersCount: members.length,
      events: evList.length ? evList.join(", ") : "—",
      status: team.active === false ? "Inactive" : "Active",
    };
  });

  const playerRows = players.map((player, idx) => {
    const pId = idOf(player);
    const rel = playerTeamsMap.get(pId);
    return {
      srNo: idx + 1,
      playerName: playerFullName(player),
      yskNo: safeText(player.yskNo),
      familyId: safeText(player.familyId),
      mobile: safeText(player.mobile),
      gender: titleCase(player.gender),
      dateOfBirth: formatDate(player.dateOfBirth),
      tShirtSize: safeText(player.tShirtSize),
      teamName: rel?.teams?.length ? rel.teams.join(", ") : "Unassigned",
      sport: rel?.sports?.length ? rel.sports.join(", ") : "—",
      region: safeText(player.region),
      council: safeText(player.council),
      status: player.active === false ? "Inactive" : "Active",
    };
  });

  const eventRows = events.map((ev, idx) => {
    const checkIn = `${ev.isTeam1CheckedIn ? "T1 ✓" : "T1 —"} / ${ev.isTeam2CheckedIn ? "T2 ✓" : "T2 —"}`;
    return {
      srNo: idx + 1,
      eventName: safeText(ev.eventName),
      sport: sportNameOf(ev.sport),
      category: titleCase(ev.eventType),
      team1: teamNameOf(ev.team1),
      team2: teamNameOf(ev.team2),
      schedule: formatDateTime(ev.eventStartDateTime),
      ground: safeText(ev.eventGround),
      checkIn,
      status: eventStatusLabel(ev),
      winner: teamNameOf(ev.winningTeam),
    };
  });

  const resultRows = events
    .filter((ev) => ev.eventEnd || ev.winningTeam)
    .map((ev, idx) => ({
      srNo: idx + 1,
      eventName: safeText(ev.eventName),
      sport: sportNameOf(ev.sport),
      category: titleCase(ev.eventType),
      matchup: `${teamNameOf(ev.team1)} vs ${teamNameOf(ev.team2)}`,
      schedule: formatDateTime(ev.eventStartDateTime),
      ground: safeText(ev.eventGround),
      winner: teamNameOf(ev.winningTeam),
      status: eventStatusLabel(ev),
    }));

  const sportRows = sports.map((sport, idx) => {
    const sId = idOf(sport);
    const sTeams = teams.filter((t) => idOf(t.sport) === sId).length;
    const sEvents = events.filter((e) => idOf(e.sport) === sId).length;
    const grounds = Array.isArray(sport.grounds) ? sport.grounds : [];
    return {
      srNo: idx + 1,
      sportName: safeText(sport.sportName),
      grounds: grounds.length ? grounds.join(", ") : "—",
      groundsCount: grounds.length,
      teamsCount: sTeams,
      eventsCount: sEvents,
      status: sport.active === false ? "Inactive" : "Active",
    };
  });

  // Never include passwords, tokens, or private keys
  const userRows = users.map((u, idx) => ({
    srNo: idx + 1,
    name: safeText(u.name),
    userName: safeText(u.userName),
    role: titleCase(u.role || u.userType),
    mobile: safeText(u.mobile),
    email: safeText(u.email),
    city: safeText(u.city),
    status: u.active === false ? "Inactive" : "Active",
    createdAt: formatDate(u.createdAt),
  }));

  // Summary statistics
  const scheduledEvents = events.filter(
    (e) => !e.eventStarted && !e.eventEnd,
  ).length;
  const liveEvents = events.filter(
    (e) => e.eventStarted && !e.eventEnd,
  ).length;
  const completedEvents = events.filter((e) => e.eventEnd).length;

  const summary = {
    totalTeams: teams.length,
    totalPlayers: players.length,
    totalSports: sports.length,
    totalEvents: events.length,
    totalUsers: users.length,
    scheduledEvents,
    liveEvents,
    completedEvents,
    winnersDeclared: events.filter((e) => Boolean(e.winningTeam)).length,
    malePlayers: players.filter(
      (p) => String(p.gender || "").toLowerCase() === "male",
    ).length,
    femalePlayers: players.filter(
      (p) => String(p.gender || "").toLowerCase() === "female",
    ).length,
  };

  return {
    summary,
    teamRows,
    playerRows,
    eventRows,
    resultRows,
    sportRows,
    userRows,
  };
};

let cachedLogoDataUrl = null;

/**
 * Loads public/logo.jpeg once and caches its base64 DataURL for jsPDF embedding.
 */
export const loadLogoDataUrl = async () => {
  if (cachedLogoDataUrl) return cachedLogoDataUrl;
  try {
    const response = await fetch(EXPORT_BRAND.logoPath);
    if (!response.ok) return null;
    const blob = await response.blob();
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    cachedLogoDataUrl = dataUrl;
    return dataUrl;
  } catch {
    return null;
  }
};

const blobToJpegInfo = (blob) =>
  new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        const maxSide = 1200;
        let { naturalWidth: w, naturalHeight: h } = img;
        if (!w || !h) {
          URL.revokeObjectURL(objectUrl);
          resolve(null);
          return;
        }
        if (w > maxSide || h > maxSide) {
          const ratio = Math.min(maxSide / w, maxSide / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
        URL.revokeObjectURL(objectUrl);
        resolve({ dataUrl, width: w, height: h });
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(objectUrl);
      reject(err);
    };
    img.src = objectUrl;
  });

const KNOWN_IMAGE_FOLDERS = [
  "team_images",
  "player_images",
  "player_aadhaar",
  "spandan_images",
  "spandan_docs",
  "aadhar_docs",
];

const stripUrlQuery = (url = "") => String(url || "").split("?")[0].split("#")[0];

const extractAwsIdFromUrl = (url = "") => {
  const clean = stripUrlQuery(url);
  for (const folder of KNOWN_IMAGE_FOLDERS) {
    const marker = `/${folder}/`;
    const idx = clean.indexOf(marker);
    if (idx !== -1) {
      return decodeURIComponent(clean.slice(idx + 1));
    }
  }
  return "";
};

/**
 * Loads an image reference ({ awsId, url }) and converts it to a JPEG DataURL
 * (handles WebP -> JPEG for jsPDF and avoids R2 CORS via authenticated proxy).
 */
export const loadImageAsJpeg = async (fileRef) => {
  if (!fileRef) return null;
  const url = String(fileRef.url || "").trim();
  const awsId =
    String(fileRef.awsId || "").trim().replace(/^\//, "") ||
    extractAwsIdFromUrl(url);
  if (!awsId && !url) return null;

  let blob = null;
  if (awsId) {
    try {
      blob = await fetchImageBlob(awsId);
    } catch {
      blob = null;
    }
  }
  if (!blob && url) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        blob = await response.blob();
      }
    } catch {
      blob = null;
    }
  }
  if (!blob) return null;

  try {
    return await blobToJpegInfo(blob);
  } catch {
    return null;
  }
};

let cachedSportBanners = null;

/**
 * Generates 3 crisp, high-DPI themed sport header tiles (Cricket, Volleyball, Kabaddi)
 * via HTML5 canvas for the poster-style PDF header strip.
 */
export const getSportBannerImages = () => {
  if (cachedSportBanners) return cachedSportBanners;
  if (typeof document === "undefined") return [];

  const drawTile = (title, c1, c2, drawArt) => {
    const w = 360;
    const h = 210;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");

    // Rich diagonal sport gradient background
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, c1);
    grad.addColorStop(1, c2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle geometric stadium rays
    ctx.save();
    ctx.globalAlpha = 0.1;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(w * 0.65, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w * 0.45, h);
    ctx.lineTo(w * 0.2, h);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(w * 0.85, h * 0.2, 85, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Draw sport artwork
    ctx.save();
    drawArt(ctx, w, h);
    ctx.restore();

    // Bottom dark label bar with gold accent
    ctx.fillStyle = "rgba(15, 18, 45, 0.78)";
    ctx.fillRect(0, h - 46, w, 46);
    ctx.fillStyle = "#F6C31B";
    ctx.fillRect(0, h - 48, w, 3);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 24px Helvetica, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(title, w / 2, h - 22);

    return canvas.toDataURL("image/jpeg", 0.92);
  };

  // 1. Cricket: stumps + angled bat + stitched ball
  const cricket = drawTile("CRICKET", "#7A0C14", "#283075", (ctx, w, h) => {
    const cx = w / 2;
    const cy = h * 0.42;
    // Stumps
    ctx.strokeStyle = "#F6C31B";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    [-16, 0, 16].forEach((dx) => {
      ctx.beginPath();
      ctx.moveTo(cx + 36 + dx, cy - 34);
      ctx.lineTo(cx + 36 + dx, cy + 36);
      ctx.stroke();
    });
    // Bails
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx + 18, cy - 36);
    ctx.lineTo(cx + 54, cy - 36);
    ctx.stroke();

    // Cricket Bat
    ctx.save();
    ctx.translate(cx - 28, cy + 4);
    ctx.rotate(-0.48);
    ctx.fillStyle = "#FAF3E0";
    ctx.strokeStyle = "#D4AF37";
    ctx.lineWidth = 3;
    ctx.fillRect(-13, -18, 26, 56);
    ctx.strokeRect(-13, -18, 26, 56);
    // Handle
    ctx.fillStyle = "#F6C31B";
    ctx.fillRect(-4, -46, 8, 28);
    ctx.restore();

    // Cricket Ball
    ctx.beginPath();
    ctx.arc(cx - 58, cy - 22, 16, 0, Math.PI * 2);
    ctx.fillStyle = "#C62828";
    ctx.fill();
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - 58, cy - 22, 12, -0.7, 0.9);
    ctx.stroke();
  });

  // 2. Volleyball: net grid + stylized volleyball
  const volleyball = drawTile("VOLLEYBALL", "#1F2A6B", "#8B1A2B", (ctx, w, h) => {
    const cx = w / 2;
    const cy = h * 0.41;
    // Net silhouette
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 2;
    for (let x = 28; x <= w - 28; x += 26) {
      ctx.beginPath();
      ctx.moveTo(x, cy + 12);
      ctx.lineTo(x, h - 52);
      ctx.stroke();
    }
    for (let y = cy + 12; y <= h - 54; y += 16) {
      ctx.beginPath();
      ctx.moveTo(28, y);
      ctx.lineTo(w - 28, y);
      ctx.stroke();
    }
    ctx.strokeStyle = "#F6C31B";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(24, cy + 12);
    ctx.lineTo(w - 24, cy + 12);
    ctx.stroke();

    // Volleyball
    ctx.beginPath();
    ctx.arc(cx, cy - 12, 34, 0, Math.PI * 2);
    ctx.fillStyle = "#FAF3E0";
    ctx.fill();
    ctx.strokeStyle = "#283075";
    ctx.lineWidth = 3.5;
    ctx.stroke();
    // Curved seams
    ctx.beginPath();
    ctx.arc(cx - 18, cy - 12, 26, -0.9, 0.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 18, cy - 12, 26, 2.2, 4.0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 32, cy - 12);
    ctx.quadraticCurveTo(cx, cy - 26, cx + 32, cy - 12);
    ctx.stroke();
  });

  // 3. Kabaddi: court lines + dynamic raider/defender emblem
  const kabaddi = drawTile("KABADDI", "#8B1A1A", "#C47A10", (ctx, w, h) => {
    const cx = w / 2;
    const cy = h * 0.42;
    // Court lines
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 3;
    ctx.strokeRect(48, cy - 30, w - 96, 68);
    ctx.beginPath();
    ctx.moveTo(cx, cy - 30);
    ctx.lineTo(cx, cy + 38);
    ctx.stroke();

    // Stylized athletes (raider reaching across center line)
    ctx.fillStyle = "#FAF3E0";
    ctx.strokeStyle = "#FAF3E0";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    // Raider head
    ctx.beginPath();
    ctx.arc(cx - 24, cy - 16, 10, 0, Math.PI * 2);
    ctx.fill();
    // Raider body & reaching arm
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy - 4);
    ctx.lineTo(cx - 38, cy + 16);
    ctx.moveTo(cx - 24, cy);
    ctx.lineTo(cx + 12, cy - 4);
    ctx.moveTo(cx - 38, cy + 16);
    ctx.lineTo(cx - 56, cy + 32);
    ctx.moveTo(cx - 38, cy + 16);
    ctx.lineTo(cx - 14, cy + 32);
    ctx.stroke();

    // Defender head & stance
    ctx.fillStyle = "#F6C31B";
    ctx.strokeStyle = "#F6C31B";
    ctx.beginPath();
    ctx.arc(cx + 34, cy - 14, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 34, cy - 2);
    ctx.lineTo(cx + 42, cy + 18);
    ctx.moveTo(cx + 34, cy + 2);
    ctx.lineTo(cx + 14, cy + 6);
    ctx.moveTo(cx + 42, cy + 18);
    ctx.lineTo(cx + 24, cy + 32);
    ctx.moveTo(cx + 42, cy + 18);
    ctx.lineTo(cx + 58, cy + 32);
    ctx.stroke();
  });

  cachedSportBanners = [
    { name: "Cricket", dataUrl: cricket },
    { name: "Volleyball", dataUrl: volleyball },
    { name: "Kabaddi", dataUrl: kabaddi },
  ];
  return cachedSportBanners;
};

const cachedStadiumBgs = new Map();

/**
 * Generates a high-DPI royal-blue & gold stadium night poster background
 * matching the attached Yuva Khel Mahotsav / Match Day poster aesthetic.
 */
export const getStadiumBackgroundDataUrl = (variant = "team") => {
  if (cachedStadiumBgs.has(variant)) return cachedStadiumBgs.get(variant);
  if (typeof document === "undefined") return null;

  const w = 840;
  const h = 1188; // exact A4 portrait aspect ratio
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  // 1. Rich royal-navy vertical gradient base
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  if (variant === "match") {
    bg.addColorStop(0, "#07143A");
    bg.addColorStop(0.28, "#0D2466");
    bg.addColorStop(0.75, "#0B1E54");
    bg.addColorStop(0.92, "#123A32"); // subtle stadium turf glow at bottom
    bg.addColorStop(1, "#081430");
  } else {
    bg.addColorStop(0, "#0A1D56");
    bg.addColorStop(0.32, "#123082");
    bg.addColorStop(0.7, "#0D2468");
    bg.addColorStop(1, "#07153E");
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 2. Central radiant stadium glow
  const centerGlow = ctx.createRadialGradient(w / 2, h * 0.24, 30, w / 2, h * 0.24, w * 0.65);
  centerGlow.addColorStop(0, "rgba(56, 118, 255, 0.28)");
  centerGlow.addColorStop(0.55, "rgba(25, 65, 165, 0.10)");
  centerGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, w, h);

  // 3. Stadium floodlight towers (left & right beams)
  const drawFloodlight = (x, y, dir) => {
    ctx.save();
    // Soft light cone
    const cone = ctx.createRadialGradient(x, y, 8, x + dir * 130, y + 110, 260);
    cone.addColorStop(0, "rgba(255, 245, 200, 0.34)");
    cone.addColorStop(0.35, "rgba(180, 215, 255, 0.12)");
    cone.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dir * 320, y + 40);
    ctx.lineTo(x + dir * 260, y + 260);
    ctx.closePath();
    ctx.fill();

    // Light dots grid
    ctx.fillStyle = "rgba(255, 248, 220, 0.85)";
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.beginPath();
        ctx.arc(x + dir * (c * 11), y + r * 10 - 12, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  };

  drawFloodlight(38, 178, 1);
  drawFloodlight(w - 38, 178, -1);

  // 4. Golden sweeping corner ribbons at top (matching reference poster)
  const goldGrad = ctx.createLinearGradient(0, 0, 220, 150);
  goldGrad.addColorStop(0, "#F7D358");
  goldGrad.addColorStop(0.55, "#E0A422");
  goldGrad.addColorStop(1, "#B86B14");

  ctx.save();
  ctx.fillStyle = goldGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(205, 0);
  ctx.quadraticCurveTo(95, 42, 0, 150);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "#FBE38A";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(208, 0);
  ctx.quadraticCurveTo(98, 45, 0, 154);
  ctx.stroke();

  // Mirror top-right golden curve
  const goldGradR = ctx.createLinearGradient(w, 0, w - 220, 150);
  goldGradR.addColorStop(0, "#F7D358");
  goldGradR.addColorStop(0.55, "#E0A422");
  goldGradR.addColorStop(1, "#B86B14");
  ctx.fillStyle = goldGradR;
  ctx.beginPath();
  ctx.moveTo(w, 0);
  ctx.lineTo(w - 205, 0);
  ctx.quadraticCurveTo(w - 95, 42, w, 150);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(w - 208, 0);
  ctx.quadraticCurveTo(w - 98, 45, w, 154);
  ctx.stroke();
  ctx.restore();

  // 5. Subtle decorative stadium light dots along top arch
  ctx.fillStyle = "rgba(255, 226, 130, 0.72)";
  for (let i = 0; i < 18; i++) {
    const t = i / 17;
    const lx = 175 + t * (w - 350);
    const ly = 16 + Math.sin(t * Math.PI) * 14;
    ctx.beginPath();
    ctx.arc(lx, ly, i % 2 === 0 ? 2.4 : 1.7, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6. Subtle horizontal stadium seating rings
  ctx.strokeStyle = "rgba(255, 255, 255, 0.045)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.ellipse(w / 2, 340 + i * 24, w * 0.62, 70 + i * 10, 0, 0, Math.PI);
    ctx.stroke();
  }

  // 7. Bottom subtle golden corner accents for Team/Player posters
  if (variant !== "match") {
    ctx.fillStyle = "rgba(245, 195, 58, 0.92)";
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(310, h);
    ctx.lineTo(275, h - 42);
    ctx.lineTo(0, h - 42);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(w, h);
    ctx.lineTo(w - 310, h);
    ctx.lineTo(w - 275, h - 42);
    ctx.lineTo(w, h - 42);
    ctx.closePath();
    ctx.fill();
  }

  const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
  cachedStadiumBgs.set(variant, dataUrl);
  return dataUrl;
};

const cachedSilhouettes = new Map();

/**
 * Generates a crisp sport-specific player silhouette placeholder on cream
 * background (matching the silhouette cards in the Team Squad poster).
 */
export const getPlayerSilhouetteDataUrl = (sportName = "cricket") => {
  const key = String(sportName || "cricket").toLowerCase().includes("volley")
    ? "volleyball"
    : String(sportName || "cricket").toLowerCase().includes("kabaddi")
      ? "kabaddi"
      : "cricket";

  if (cachedSilhouettes.has(key)) return cachedSilhouettes.get(key);
  if (typeof document === "undefined") return null;

  const w = 220;
  const h = 240;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  // Cream card backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#F8F6EF");
  bg.addColorStop(1, "#E8E2D0");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle radial highlight
  const glow = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, 110);
  glow.addColorStop(0, "rgba(255,255,255,0.7)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Navy athlete silhouette
  ctx.fillStyle = "#203D78";
  ctx.strokeStyle = "#203D78";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (key === "volleyball") {
    // Jumping spiker + volleyball
    ctx.beginPath();
    ctx.arc(w / 2 + 28, 52, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(w / 2 - 6, 78, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 6, 98);
    ctx.lineTo(w / 2 - 12, 154);
    ctx.stroke();
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 6, 106);
    ctx.lineTo(w / 2 + 22, 74);
    ctx.moveTo(w / 2 - 8, 110);
    ctx.lineTo(w / 2 - 36, 136);
    ctx.moveTo(w / 2 - 12, 152);
    ctx.lineTo(w / 2 - 34, 206);
    ctx.moveTo(w / 2 - 10, 152);
    ctx.lineTo(w / 2 + 20, 200);
    ctx.stroke();
  } else if (key === "kabaddi") {
    // Reaching raider silhouette
    ctx.beginPath();
    ctx.arc(w / 2 - 8, 72, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 8, 92);
    ctx.lineTo(w / 2 - 20, 150);
    ctx.stroke();
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 8, 104);
    ctx.lineTo(w / 2 + 48, 92);
    ctx.moveTo(w / 2 - 12, 108);
    ctx.lineTo(w / 2 - 48, 128);
    ctx.moveTo(w / 2 - 20, 148);
    ctx.lineTo(w / 2 - 48, 206);
    ctx.moveTo(w / 2 - 18, 148);
    ctx.lineTo(w / 2 + 22, 206);
    ctx.stroke();
  } else {
    // Cricket batter silhouette (matching Image 2!)
    // Head
    ctx.beginPath();
    ctx.arc(w / 2 + 4, 66, 16, 0, Math.PI * 2);
    ctx.fill();
    // Torso
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(w / 2 + 2, 88);
    ctx.lineTo(w / 2 - 6, 146);
    ctx.stroke();
    // Legs
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 8, 144);
    ctx.lineTo(w / 2 - 26, 208);
    ctx.moveTo(w / 2 - 2, 144);
    ctx.lineTo(w / 2 + 24, 208);
    ctx.stroke();
    // Arms holding raised bat
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(w / 2 + 2, 98);
    ctx.lineTo(w / 2 - 26, 86);
    ctx.moveTo(w / 2 + 4, 100);
    ctx.lineTo(w / 2 - 22, 96);
    ctx.stroke();
    // Cricket bat swinging above shoulder
    ctx.save();
    ctx.translate(w / 2 - 26, 86);
    ctx.rotate(-0.62);
    ctx.fillRect(-5, -56, 12, 48);
    ctx.fillRect(-2, -10, 5, 16);
    ctx.restore();
  }

  const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
  cachedSilhouettes.set(key, dataUrl);
  return dataUrl;
};

let cachedVsEmblem = null;

/**
 * Generates a glowing golden-orange VS emblem on deep navy for Match Day PDFs.
 */
export const getVsEmblemDataUrl = () => {
  if (cachedVsEmblem) return cachedVsEmblem;
  if (typeof document === "undefined") return null;

  const w = 160;
  const h = 240;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  // Deep navy matching match background
  ctx.fillStyle = "#0B1E54";
  ctx.fillRect(0, 0, w, h);

  // Glowing fiery burst behind VS
  const glow = ctx.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, 74);
  glow.addColorStop(0, "rgba(255, 220, 110, 0.95)");
  glow.addColorStop(0.35, "rgba(240, 110, 28, 0.55)");
  glow.addColorStop(0.75, "rgba(180, 45, 18, 0.15)");
  glow.addColorStop(1, "rgba(11, 30, 84, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Diagonal lightning streak
  ctx.strokeStyle = "rgba(255, 232, 150, 0.85)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w * 0.72, 22);
  ctx.lineTo(w * 0.28, h - 22);
  ctx.stroke();

  // Metallic gold VS letters
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 76px Impact, Arial Black, sans-serif";
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#5C1F06";
  ctx.strokeText("VS", w / 2, h / 2 + 4);

  const textGrad = ctx.createLinearGradient(0, h / 2 - 42, 0, h / 2 + 42);
  textGrad.addColorStop(0, "#FFF4C2");
  textGrad.addColorStop(0.45, "#F7C948");
  textGrad.addColorStop(1, "#D47514");
  ctx.fillStyle = textGrad;
  ctx.fillText("VS", w / 2, h / 2 + 4);

  cachedVsEmblem = canvas.toDataURL("image/jpeg", 0.92);
  return cachedVsEmblem;
};
