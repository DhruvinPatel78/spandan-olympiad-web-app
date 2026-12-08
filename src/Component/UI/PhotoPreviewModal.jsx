import { useEffect, useRef, useState } from "react";
import CloseIcon from "@mui/icons-material/Close";
import DownloadOutlinedIcon from "@mui/icons-material/DownloadOutlined";
import { CircularProgress } from "@mui/material";
import {
  prepareImageDownload,
  saveImageDownload,
} from "../../util/imageApi";

/**
 * Full-screen image lightbox modal with Close (and optional Download).
 * Expects `image` as `{ url, awsId?, alt?, fileName? } | null`.
 */
export default function PhotoPreviewModal({
  image,
  onClose,
  zIndexClass = "z-[1500]",
  showDownload = true,
}) {
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const preparedRef = useRef(null);

  // Fetch and convert the file while the user is looking at the photo, so the
  // Download tap can save it straight away (iOS only allows sharing/saving
  // right after a tap, not after a slow network request).
  useEffect(() => {
    setDownloadError("");
    if (!showDownload || !image?.url) {
      preparedRef.current = null;
      return;
    }
    preparedRef.current = prepareImageDownload(image).catch(() => null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [image?.url, image?.awsId, showDownload]);

  useEffect(() => {
    if (!image?.url) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [image?.url, onClose]);

  if (!image?.url) return null;

  const handleDownload = async (event) => {
    event.stopPropagation();
    if (downloading) return;
    setDownloading(true);
    setDownloadError("");
    try {
      const prepared =
        (await preparedRef.current) || (await prepareImageDownload(image));
      await saveImageDownload(prepared);
    } catch (error) {
      // A failed prepare is cached as null; retry from scratch next time.
      preparedRef.current = prepareImageDownload(image).catch(() => null);
      setDownloadError(
        error?.message || "Could not download the image. Please try again.",
      );
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center bg-black/80 p-4`}
      role="dialog"
      aria-modal="true"
      aria-label="Photo preview"
      onClick={() => onClose?.()}
    >
      <button
        type="button"
        aria-label="Close photo preview"
        className="absolute right-4 top-4 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
        onClick={() => onClose?.()}
      >
        <CloseIcon />
      </button>

      <div
        className="flex max-w-[92vw] flex-col items-center gap-3"
        onClick={(event) => event.stopPropagation()}
      >
        <img
          src={image.url}
          alt={image.alt || "Photo preview"}
          className="max-h-[calc(90vh-4rem)] max-w-[92vw] rounded-lg object-contain shadow-2xl"
        />

        {showDownload ? (
          <>
            <button
              type="button"
              aria-label="Download photo"
              disabled={downloading}
              onClick={handleDownload}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-white/15 px-5 text-sm font-medium text-white backdrop-blur-sm transition hover:bg-white/25 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {downloading ? (
                <CircularProgress size={16} color="inherit" />
              ) : (
                <DownloadOutlinedIcon fontSize="small" />
              )}
              <span>{downloading ? "Downloading..." : "Download"}</span>
            </button>
            {downloadError ? (
              <p
                role="alert"
                className="max-w-xs text-center text-xs text-white/90"
              >
                {downloadError}
              </p>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
