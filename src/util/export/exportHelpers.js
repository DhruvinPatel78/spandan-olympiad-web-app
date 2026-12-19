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

export const withRemarksColumn = (columns = []) => {
  if (!columns.length) return columns;
  const isKeyValue =
    columns.length === 2 &&
    columns[0]?.key === "field" &&
    columns[1]?.key === "value";
  if (isKeyValue) return columns;
  const hasRemarks = columns.some(
    (col) => String(col?.header || "").trim().toLowerCase() === "remarks",
  );
  if (hasRemarks) return columns;
  return [...columns, { header: "Remarks", key: "__remarks", minWidth: 18 }];
};

let cachedLogoDataUrl = null;
let cachedHeaderBannerDataUrl = null;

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

/** Loads the Yuvasangh banner used as the player PDF header. */
export const loadHeaderBannerDataUrl = async () => {
  if (cachedHeaderBannerDataUrl) return cachedHeaderBannerDataUrl;
  try {
    const response = await fetch(EXPORT_BRAND.headerBannerPath);
    if (!response.ok) return null;
    const blob = await response.blob();
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    cachedHeaderBannerDataUrl = dataUrl;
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
 * Generates a high-DPI white-paper & primary-plum (#6B1A78) printable A4 background
 * with crisp accents that stay clean in both color and B&W laser printing.
 */
export const getStadiumBackgroundDataUrl = (variant = "team", orientation = "portrait") => {
  const cacheKey = `${variant}:${orientation}`;
  if (cachedStadiumBgs.has(cacheKey)) return cachedStadiumBgs.get(cacheKey);
  if (typeof document === "undefined") return null;

  const landscape = orientation === "landscape";
  const w = landscape ? 1188 : 840;
  const h = landscape ? 840 : 1188;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Crisp white paper base (zero wasted ink when printing B&W)
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, w, h);

  // Subtle top primary (#6B1A78) bar & corner accents
  ctx.fillStyle = "#6B1A78";
  ctx.fillRect(0, 0, w, 10);

  if (variant !== "match") {
    // Clean bottom footer tint bar matching PDF_COLORS.softTint
    ctx.fillStyle = "#F4ECF6";
    ctx.fillRect(0, h - 46, w, 46);
    ctx.fillStyle = "#6B1A78";
    ctx.fillRect(0, h - 48, w, 3);
  }

  const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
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

  // Soft tint card backdrop (print-safe)
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#FAF7FB");
  bg.addColorStop(1, "#F4ECF6");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle radial highlight
  const glow = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, 110);
  glow.addColorStop(0, "rgba(255,255,255,0.7)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Deep plum (#4E1159) athlete silhouette for strong grayscale contrast
  ctx.fillStyle = "#4E1159";
  ctx.strokeStyle = "#4E1159";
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
 * Generates a print-safe #6B1A78 VS badge for Match Day PDFs.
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

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, w, h);

  // Circular badge outline in #6B1A78 with #F4ECF6 fill
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 62, 0, Math.PI * 2);
  ctx.fillStyle = "#F4ECF6";
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = "#6B1A78";
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 56px Impact, Arial Black, sans-serif";
  ctx.fillStyle = "#4E1159";
  ctx.fillText("VS", w / 2, h / 2 + 3);

  cachedVsEmblem = canvas.toDataURL("image/jpeg", 0.92);
  return cachedVsEmblem;
};
