import axios from "./useAxios";
import { isIosDevice, isStandalonePwa } from "./pwaInstall";

const KNOWN_IMAGE_FOLDERS = [
  "player_images",
  "player_images_HD",
  "player_aadhaar",
  "team_images",
  "team_images_HD",
  "spandan_images",
  "spandan_docs",
  "aadhar_docs",
];

const MIME_EXT_MAP = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/svg+xml": ".svg",
};

const extractAwsIdFromUrl = (url = "") => {
  const clean = String(url || "").split("?")[0].split("#")[0];
  for (const folder of KNOWN_IMAGE_FOLDERS) {
    const marker = `/${folder}/`;
    const idx = clean.indexOf(marker);
    if (idx !== -1) {
      return decodeURIComponent(clean.slice(idx + 1));
    }
  }
  return "";
};

const JPEG_QUALITY = 0.92;

const isJpegBlob = (blob) => /^image\/jpe?g$/i.test(blob?.type || "");

// Redraws any browser-readable image onto a white canvas and encodes it as
// JPEG. The white fill matters: JPEG has no transparency, so transparent PNG
// or WebP areas would otherwise turn black.
const convertBlobToJpeg = (blob) =>
  new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => {
      try {
        const width = image.naturalWidth;
        const height = image.naturalHeight;
        if (!width || !height) throw new Error("Image has no size.");
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, width, height);
        context.drawImage(image, 0, 0, width, height);
        canvas.toBlob(
          (jpeg) =>
            jpeg ? resolve(jpeg) : reject(new Error("Could not encode JPEG.")),
          "image/jpeg",
          JPEG_QUALITY,
        );
      } catch (error) {
        reject(error);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read image."));
    };
    image.src = objectUrl;
  });

const buildDownloadFileName = ({ fileName, alt, awsId, url, contentType, forceExt }) => {
  const pathPart = String(awsId || url || "").split("?")[0].split("#")[0];
  const extMatch = pathPart.match(/\.[a-zA-Z0-9]{2,5}$/);
  const extFromMime = MIME_EXT_MAP[String(contentType || "").toLowerCase()] || "";
  const ext =
    forceExt || (extMatch ? extMatch[0].toLowerCase() : extFromMime || ".jpg");

  const rawBase = String(fileName || alt || "photo")
    .replace(/\.[a-zA-Z0-9]{2,5}$/, "")
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");

  return `${rawBase || "photo"}${ext}`;
};

const triggerBlobDownload = (blob, downloadName) => {
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = downloadName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
};

export const uploadImage = async (
  file,
  { folder, filename, onProgress } = {},
) => {
  const formData = new FormData();
  formData.append("image", file);
  if (folder) formData.append("folder", folder);
  if (filename) formData.append("filename", filename);
  const response = await axios.post("/image/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress: (event) => {
      if (typeof onProgress !== "function" || !event.total) return;
      const percent = Math.min(
        100,
        Math.max(0, Math.round((event.loaded * 100) / event.total)),
      );
      onProgress(percent);
    },
  });
  return response.data;
};

export const fetchImageBlob = async (awsId) => {
  const response = await axios.get("/image/fetch", {
    params: { awsId },
    responseType: "blob",
  });
  return response.data;
};

// Step 1: fetch the file and convert it to JPG. Slow (network), so the preview
// modal runs it as soon as it opens, before the user taps Download.
export const prepareImageDownload = async ({
  url = "",
  awsId = "",
  alt = "",
  fileName = "",
} = {}) => {
  const resolvedAwsId =
    String(awsId || "").trim().replace(/^\//, "") || extractAwsIdFromUrl(url);

  let blob = null;
  if (resolvedAwsId) {
    try {
      blob = await fetchImageBlob(resolvedAwsId);
    } catch {
      blob = null;
    }
  }

  if (!blob && url) {
    try {
      const res = await fetch(url);
      if (res.ok) blob = await res.blob();
    } catch {
      blob = null;
    }
  }

  // Always hand the user a .jpg. Stored photos are WebP/PNG, so convert them;
  // if conversion fails, fall back to the original file rather than nothing.
  let forceExt = "";
  if (blob && String(blob.type).startsWith("image/")) {
    if (isJpegBlob(blob)) {
      forceExt = ".jpg";
    } else {
      try {
        blob = await convertBlobToJpeg(blob);
        forceExt = ".jpg";
      } catch {
        forceExt = "";
      }
    }
  }

  const name = buildDownloadFileName({
    fileName,
    alt,
    awsId: resolvedAwsId,
    url,
    contentType: blob?.type,
    forceExt,
  });

  return { blob, name, url };
};

// iOS does not save blob downloads from an installed app (it opens a viewer
// with no way back), so use the share sheet there: "Save Image" / "Save to
// Files". Share must run right after the tap, hence the prepare step above.
const shareFile = async (blob, name) => {
  try {
    const file = new File([blob], name, { type: blob.type });
    if (!navigator.canShare?.({ files: [file] })) return false;
    await navigator.share({ files: [file] });
    return true;
  } catch (error) {
    // Closing the share sheet is not a failure.
    return error?.name === "AbortError";
  }
};

// Step 2: hand the prepared file to the user.
export const saveImageDownload = async ({ blob, name, url }) => {
  const standalone = isStandalonePwa();

  if (blob) {
    if (standalone && isIosDevice() && (await shareFile(blob, name))) {
      return name;
    }
    triggerBlobDownload(blob, name);
    return name;
  }

  // Could not get the file ourselves. Opening the link in a new tab would
  // take the user out of an installed app, so report the failure instead.
  if (standalone || !url) {
    throw new Error("Could not download the image. Please try again.");
  }

  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  document.body.appendChild(link);
  link.click();
  link.remove();
  return name;
};

export const downloadImage = async (image = {}) =>
  saveImageDownload(await prepareImageDownload(image));

export const deleteImage = async (awsId) => {
  const response = await axios.delete("/image/delete", { data: { awsId } });
  return response.data;
};
