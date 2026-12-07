import { useState } from "react";
import { playerInitial, playerLabel, playerPhotoUrl } from "../../util/cricketHelpers";
import PhotoPreviewModal from "./PhotoPreviewModal";

/**
 * Circular player photo with initial fallback.
 * When a photo exists, click opens fullscreen preview.
 */
export default function PlayerAvatar({
  player,
  size = 48,
  className = "",
  alt,
  previewable = true,
}) {
  const [preview, setPreview] = useState(null);
  const url = playerPhotoUrl(player);
  const label = alt || playerInitial(player);
  const dim = typeof size === "number" ? `${size}px` : size;
  const canPreview = Boolean(previewable && url);

  const openPreview = (event) => {
    event?.stopPropagation?.();
    if (!canPreview) return;
    setPreview({
      url,
      awsId: player?.photo?.awsId || "",
      alt: alt || playerLabel(player) || "Player photo",
      fileName: `${playerLabel(player) || "player"}-photo`,
    });
  };

  if (url) {
    const img = (
      <img
        src={url}
        alt={label}
        width={typeof size === "number" ? size : undefined}
        height={typeof size === "number" ? size : undefined}
        className={`shrink-0 rounded-full object-cover ${className}`}
        style={{ width: dim, height: dim }}
      />
    );

    return (
      <>
        {canPreview ? (
          <button
            type="button"
            onClick={openPreview}
            className="shrink-0 cursor-zoom-in rounded-full p-0 transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            aria-label={`View photo of ${playerLabel(player) || "player"}`}
          >
            {img}
          </button>
        ) : (
          img
        )}
        <PhotoPreviewModal
          image={preview}
          onClose={() => setPreview(null)}
          showDownload={false}
        />
      </>
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full bg-surface-muted text-sm font-semibold text-ink-muted ${className}`}
      style={{ width: dim, height: dim }}
      aria-hidden
    >
      {label}
    </div>
  );
}
