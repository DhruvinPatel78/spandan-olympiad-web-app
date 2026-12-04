import { useEffect, useState } from "react";
import CloseIcon from "@mui/icons-material/Close";
import DownloadOutlinedIcon from "@mui/icons-material/DownloadOutlined";
import { CircularProgress } from "@mui/material";
import { downloadImage } from "../../util/imageApi";

/**
 * Full-screen image lightbox modal with Download and Close controls.
 * Expects `image` as `{ url, awsId?, alt?, fileName? } | null`.
 */
export default function PhotoPreviewModal({ image, onClose, zIndexClass = "z-[1500]" }) {
  const [downloading, setDownloading] = useState(false);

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
    try {
      await downloadImage(image);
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
      </div>
    </div>
  );
}
