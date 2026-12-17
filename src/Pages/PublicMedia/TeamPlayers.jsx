import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { PageShell } from "../../Component/layout";
import {
  ImageCropModal,
  ImageDropZone,
  LoadingSpinner,
  PageHeader,
  PhotoPreviewModal,
} from "../../Component/UI";
import { getRegionLabel } from "../../util/locationOptions";
import {
  getPublicRegionTeam,
  uploadPublicPlayerPhoto,
} from "../../util/regionMediaApi";

const PASSPORT_PHOTO_ASPECT = 35 / 45;
const SAMPLE_PHOTO_URL = "/sample-player-photo.png";
const SAMPLE_PHOTO_NAME = "Sample Photo";

export default function PublicMediaTeamPlayers() {
  const { token, teamId } = useParams();
  const navigate = useNavigate();
  const [region, setRegion] = useState("");
  const [teamName, setTeamName] = useState("");
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [crop, setCrop] = useState(null);
  const [uploadingId, setUploadingId] = useState("");
  const [progress, setProgress] = useState(null);
  const [preview, setPreview] = useState(null);

  const load = () => {
    setLoading(true);
    setError("");
    return getPublicRegionTeam(token, teamId)
      .then((res) => {
        setRegion(res?.data?.region || "");
        setTeamName(res?.data?.team?.teamName || "Team");
        setPlayers(Array.isArray(res?.data?.players) ? res.data.players : []);
      })
      .catch((err) => {
        setError(err.response?.data?.message || "Could not load players.");
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, teamId]);

  const openCrop = (player, file) => {
    const looksLikeImage =
      file?.type?.startsWith("image/") ||
      /\.(avif|bmp|gif|heic|heif|jpe?g|png|webp)$/i.test(file?.name || "");
    if (!looksLikeImage) {
      setError("Please choose an image file.");
      return;
    }
    setError("");
    setCrop({
      playerId: player.id,
      src: URL.createObjectURL(file),
      originalName: file.name || "image.jpg",
    });
  };

  const closeCrop = () => {
    if (crop?.src) URL.revokeObjectURL(crop.src);
    setCrop(null);
  };

  const handleCropConfirm = async (file) => {
    if (!crop) return;
    const playerId = crop.playerId;
    closeCrop();
    setUploadingId(playerId);
    setProgress(0);
    setError("");
    try {
      const res = await uploadPublicPlayerPhoto(token, teamId, playerId, file, {
        onProgress: setProgress,
      });
      const photo = res?.data?.photo || null;
      setPlayers((prev) =>
        prev.map((player) =>
          player.id === playerId ? { ...player, photo } : player,
        ),
      );
    } catch (err) {
      const message = err.response?.data?.message || "Could not upload photo.";
      setError(message);
      if (err.response?.status === 409) await load();
    } finally {
      setUploadingId("");
      setProgress(null);
    }
  };

  return (
    <PageShell>
      <PageHeader
        title={teamName}
        description={region ? getRegionLabel(region) : ""}
        onBack={() => navigate(`/m/${token}`)}
      />
      {error ? <p className="mb-3 text-sm text-error">{error}</p> : null}
      {loading ? (
        <LoadingSpinner label="Loading players..." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <div className="flex flex-col items-center rounded-xl border border-line bg-white p-4 shadow-card">
            <button
              type="button"
              className="aspect-[35/45] w-36 overflow-hidden rounded-2xl border border-line"
              onClick={() =>
                setPreview({ url: SAMPLE_PHOTO_URL, alt: SAMPLE_PHOTO_NAME })
              }
            >
              <img
                src={SAMPLE_PHOTO_URL}
                alt={SAMPLE_PHOTO_NAME}
                className="h-full w-full object-cover"
              />
            </button>
            <p className="mt-3 text-center text-sm font-semibold text-ink">
              {SAMPLE_PHOTO_NAME}
            </p>
          </div>
          {players.map((player) => {
            const photoUrl = player.photo?.url || "";
            return (
              <div
                key={player.id}
                className="flex flex-col items-center rounded-xl border border-line bg-white p-4 shadow-card"
              >
                {photoUrl ? (
                  <button
                    type="button"
                    className="aspect-[35/45] w-36 overflow-hidden rounded-2xl border border-line"
                    onClick={() =>
                      setPreview({ url: photoUrl, alt: player.name })
                    }
                  >
                    <img
                      src={photoUrl}
                      alt={player.name}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ) : (
                  <ImageDropZone
                    label="Photo"
                    name={`photo-${player.id}`}
                    emptyHint="or click to browse · passport size"
                    frameClassName="aspect-[35/45] w-36"
                    align="center"
                    disabled={Boolean(uploadingId) || Boolean(crop)}
                    uploading={uploadingId === player.id}
                    progress={uploadingId === player.id ? progress : null}
                    onFile={(file) => openCrop(player, file)}
                  />
                )}
                <p className="mt-3 text-center text-sm font-semibold text-ink">
                  {player.name}
                </p>
              </div>
            );
          })}
        </div>
      )}
      <ImageCropModal
        open={Boolean(crop)}
        imageSrc={crop?.src || ""}
        aspect={PASSPORT_PHOTO_ASPECT}
        quality={1}
        onCancel={closeCrop}
        onConfirm={handleCropConfirm}
      />
      <PhotoPreviewModal
        image={preview}
        onClose={() => setPreview(null)}
        showDownload={false}
      />
    </PageShell>
  );
}
