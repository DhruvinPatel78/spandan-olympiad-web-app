import axios from "./useAxios";

const KNOWN_IMAGE_FOLDERS = [
  "player_images",
  "player_aadhaar",
  "team_images",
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

const buildDownloadFileName = ({ fileName, alt, awsId, url, contentType }) => {
  const pathPart = String(awsId || url || "").split("?")[0].split("#")[0];
  const extMatch = pathPart.match(/\.[a-zA-Z0-9]{2,5}$/);
  const extFromMime = MIME_EXT_MAP[String(contentType || "").toLowerCase()] || "";
  const ext = extMatch ? extMatch[0].toLowerCase() : extFromMime || ".jpg";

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

export const uploadImage = async (file, { folder, filename } = {}) => {
  const formData = new FormData();
  formData.append("image", file);
  if (folder) formData.append("folder", folder);
  if (filename) formData.append("filename", filename);
  const response = await axios.post("/image/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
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

export const downloadImage = async ({ url = "", awsId = "", alt = "", fileName = "" } = {}) => {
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

  const downloadName = buildDownloadFileName({
    fileName,
    alt,
    awsId: resolvedAwsId,
    url,
    contentType: blob?.type,
  });

  if (blob) {
    triggerBlobDownload(blob, downloadName);
    return downloadName;
  }

  if (url) {
    const link = document.createElement("a");
    link.href = url;
    link.download = downloadName;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
  return downloadName;
};

export const deleteImage = async (awsId) => {
  const response = await axios.delete("/image/delete", { data: { awsId } });
  return response.data;
};
