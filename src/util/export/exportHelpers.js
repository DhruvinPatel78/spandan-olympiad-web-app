import { EXPORT_BRAND } from "./exportConfig";
import { fetchImageBlob } from "../imageApi";

const pad = (n) => String(n).padStart(2, "0");

export const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const hours24 = date.getHours();
  const hours12 = hours24 % 12 || 12;
  const ampm = hours24 >= 12 ? "PM" : "AM";
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(hours12)}:${pad(date.getMinutes())} ${ampm}`;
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

const DEFAULT_IMAGE_PROFILE = { maxSide: 1200, quality: 0.9 };
const THUMB_IMAGE_PROFILE = { maxSide: 220, quality: 0.84 };

const blobToJpegInfo = (blob, profile = DEFAULT_IMAGE_PROFILE) =>
  new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        const maxSide = profile.maxSide || DEFAULT_IMAGE_PROFILE.maxSide;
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
  if (!ctx) return null;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL(
          "image/jpeg",
          profile.quality || DEFAULT_IMAGE_PROFILE.quality,
        );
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

export const imageRefKey = (fileRef) => {
  if (!fileRef) return "";
  const url = String(fileRef.url || "").trim();
  const awsId =
    String(fileRef.awsId || "").trim().replace(/^\//, "") ||
    extractAwsIdFromUrl(url);
  return awsId || url;
};

/**
 * Loads an image reference ({ awsId, url }) and converts it to a JPEG DataURL
 * (handles WebP -> JPEG for jsPDF/Excel and avoids R2 CORS via authenticated proxy).
 */
export const loadImageAsJpeg = async (fileRef, profile = DEFAULT_IMAGE_PROFILE) => {
  if (!fileRef) return null;
  const url = String(fileRef.url || "").trim();
  const awsId =
    String(fileRef.awsId || "").trim().replace(/^\//, "") ||
    extractAwsIdFromUrl(url);
  if (!awsId && !url) return null;

  return loadImageUncached(awsId, url, profile);
};

/**
 * Preloads unique image references in bounded concurrent batches for list PDF/Excel exports.
 * Returns a Map keyed by `imageRefKey(ref)` -> `{ dataUrl, width, height } | null`.
 */
export const preloadThumbnails = async (
  fileRefs = [],
  { concurrency = 6, onProgress, signal } = {},
) => {
  const unique = new Map();
  (fileRefs || []).forEach((ref) => {
    const key = imageRefKey(ref);
    if (key && !unique.has(key)) unique.set(key, ref);
  });

  const entries = Array.from(unique.entries());
  const results = new Map();
  const total = entries.length;
  if (!total) return results;

  let done = 0;
  for (let i = 0; i < entries.length; i += concurrency) {
    if (signal?.aborted) {
      const err = new Error("Export cancelled.");
      err.name = "AbortError";
      throw err;
    }
    const batch = entries.slice(i, i + concurrency);
    const loaded = await Promise.all(
      batch.map(async ([key, ref]) => [
        key,
        await loadImageAsJpeg(ref, THUMB_IMAGE_PROFILE).catch(() => null),
      ]),
    );
    loaded.forEach(([key, info]) => results.set(key, info));
    done += batch.length;
    if (typeof onProgress === "function") onProgress(done, total);
  }
  return results;
};

const loadImageUncached = async (awsId, url, profile) => {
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
    return await blobToJpegInfo(blob, profile);
  } catch {
    return null;
  }
};

const cachedStadiumBgs = new Map();

/**
 * Generates a high-DPI royal-blue & gold stadium night poster background
 * matching the attached Yuva Khel Mahotsav / Match Day poster aesthetic.
 */
export const getStadiumBackgroundDataUrl = (variant = "team", orientation = "portrait") => {
  const cacheKey = `${variant}:${orientation}`;
  if (cachedStadiumBgs.has(cacheKey)) return cachedStadiumBgs.get(cacheKey);
  if (typeof document === "undefined") return null;

  // Exact A4 aspect ratio at 4 px/mm, so corner ribbons and footer bars have the same
  // physical size in portrait and landscape.
  const landscape = orientation === "landscape";
  const w = landscape ? 1188 : 840;
  const h = landscape ? 840 : 1188;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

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
  cachedStadiumBgs.set(cacheKey, dataUrl);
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
  if (!ctx) return null;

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
  if (!ctx) return null;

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
