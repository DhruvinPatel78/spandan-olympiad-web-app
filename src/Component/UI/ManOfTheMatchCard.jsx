import { useState } from "react";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import PhotoPreviewModal from "./PhotoPreviewModal";
import toPascalCase from "../../util/toPascalCase";
import {
  playerInitial,
  playerLabel,
  playerPhotoUrl,
} from "../../util/cricketHelpers";

/**
 * Featured Man of the Match portrait card for public event pages.
 */
export default function ManOfTheMatchCard({ player }) {
  const [previewImage, setPreviewImage] = useState(null);
  if (!player || typeof player !== "object") return null;

  const name = toPascalCase(playerLabel(player)) || playerLabel(player);
  const url = playerPhotoUrl(player);

  return (
    <>
      <div className="mx-auto w-full max-w-[280px]">
        <div className="overflow-hidden rounded-3xl border border-line bg-white shadow-card">
          <div className="relative aspect-[3/4] bg-gradient-to-b from-primary-soft to-surface-muted">
            {url ? (
              <button
                type="button"
                onClick={() =>
                  setPreviewImage({
                    url,
                    awsId: player?.photo?.awsId || "",
                    alt: name,
                    fileName: `${name || "player"}-photo`,
                  })
                }
                className="absolute inset-0 cursor-zoom-in"
                aria-label={`View photo of ${name}`}
              >
                <img
                  src={url}
                  alt={name}
                  className="h-full w-full object-cover"
                />
              </button>
            ) : (
              <div className="flex h-full w-full items-center justify-center text-5xl font-bold text-primary/35">
                {playerInitial(player)}
              </div>
            )}

            <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-center pt-3">
              <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-white backdrop-blur-sm">
                <EmojiEventsIcon sx={{ fontSize: 13, color: "#fbbf24" }} />
                Man of the Match
              </span>
            </div>

            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-4 pb-4 pt-16 text-center">
              <p className="break-words font-display text-xl font-bold leading-snug text-white">
                {name}
              </p>
            </div>
          </div>
        </div>
      </div>

      <PhotoPreviewModal
        image={previewImage}
        onClose={() => setPreviewImage(null)}
        showDownload={false}
      />
    </>
  );
}
