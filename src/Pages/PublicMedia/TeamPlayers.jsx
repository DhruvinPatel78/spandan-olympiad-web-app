import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { PageShell } from "../../Component/layout";
import {
  Button,
  CameraCaptureModal,
  ImageCropModal,
  ImageDropZone,
  LoadingSpinner,
  PageHeader,
  PhotoPreviewModal,
} from "../../Component/UI";
import { getRegionLabel } from "../../util/locationOptions";
import {
  deletePublicPlayerPhoto,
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
  const [uploadEnabled, setUploadEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [crop, setCrop] = useState(null);
  const [cameraPlayer, setCameraPlayer] = useState(null);
  const [uploadingId, setUploadingId] = useState("");
  const [progress, setProgress] = useState(null);
  const [preview, setPreview] = useState(null);

  const load = () => {
    setLoading(true);
    setError("");
    return getPublicRegionTeam(token, teamId)
      .then((res) => {
        setRegion(res?.data?.region || "");
        setUploadEnabled(res?.data?.uploadEnabled !== false);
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

  const openCrop = (player, file, fromCamera = false) => {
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
      fromCamera,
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
      if (err.response?.status === 403) setUploadEnabled(false);
      else setError(err.response?.data?.message || "Could not upload photo.");
    } finally {
      setUploadingId("");
      setProgress(null);
    }
  };

  const handleRemovePhoto = async (player) => {
    if (!player?.id || uploadingId) return;
    setUploadingId(player.id);
    setProgress(null);
    setError("");
    setPreview((current) =>
      current?.url && current.url === player.photo?.url ? null : current,
    );
    try {
      await deletePublicPlayerPhoto(token, teamId, player.id);
      setPlayers((prev) =>
        prev.map((row) =>
          row.id === player.id ? { ...row, photo: null } : row,
        ),
      );
    } catch (err) {
      if (err.response?.status === 403) setUploadEnabled(false);
      else setError(err.response?.data?.message || "Could not remove photo.");
      await load();
    } finally {
      setUploadingId("");
    }
  };

  return (
    <PageShell>
      <PageHeader
        title={teamName}
        description={region ? getRegionLabel(region) : ""}
        onBack={() => navigate(`/m/${token}`)}
      />
      {!loading && !uploadEnabled ? (
        <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-error">
          Photo upload is closed for this region. You can only view photos.
        </p>
      ) : null}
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
            <p className="mt-2 text-center text-xs font-medium leading-5 text-error">
              Please ensure that the face is clearly visible in the photo.
            </p>
            <p className="mt-1 text-center text-xs font-medium leading-5 text-error">
              કૃપા કરીને ખાતરી કરશો કે ફોટામાં ચહેરો સ્પષ્ટ દેખાય.
            </p>
          </div>
          {players.map((player) => {
            const photoUrl = player.photo?.url || "";
            const busy =
              Boolean(uploadingId) || Boolean(crop) || Boolean(cameraPlayer);
            return (
              <div
                key={player.id}
                className="flex flex-col items-center rounded-xl border border-line bg-white p-4 shadow-card"
              >
                {!uploadEnabled ? (
                  <button
                    type="button"
                    disabled={!photoUrl}
                    className="flex aspect-[35/45] w-36 items-center justify-center overflow-hidden rounded-2xl border border-line bg-surface-muted text-xs text-ink-muted disabled:cursor-default"
                    onClick={() => setPreview({ url: photoUrl, alt: player.name })}
                  >
                    {photoUrl ? (
                      <img
                        src={photoUrl}
                        alt={player.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      "No photo"
                    )}
                  </button>
                ) : (
                  <div className="flex w-full flex-col items-center">
                    <ImageDropZone
                      label="Photo"
                      name={`photo-${player.id}`}
                      previewUrl={photoUrl}
                      emptyHint="or click to browse · passport size"
                      helperText={
                        photoUrl
                          ? "Remove to clear, or drop/click to replace"
                          : ""
                      }
                      frameClassName="aspect-[35/45] w-36"
                      align="center"
                      disabled={busy && uploadingId !== player.id}
                      uploading={uploadingId === player.id}
                      progress={uploadingId === player.id ? progress : null}
                      onFile={(file) => openCrop(player, file)}
                      onRemove={
                        photoUrl ? () => handleRemovePhoto(player) : undefined
                      }
                      removeDisabled={busy}
                    />
                    {photoUrl ? (
                      <Button
                        variant="secondary"
                        className="mt-1 w-36"
                        disabled={busy}
                        onClick={() =>
                          setPreview({ url: photoUrl, alt: player.name })
                        }
                      >
                        View photo
                      </Button>
                    ) : null}
                    <Button
                      variant="secondary"
                      className="mt-1 w-36"
                      disabled={busy}
                      onClick={() => setCameraPlayer(player)}
                    >
                      {photoUrl ? "Retake photo" : "Take photo"}
                    </Button>
                  </div>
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
        onCancel={closeCrop}
        onConfirm={handleCropConfirm}
        onRetake={
          crop?.fromCamera
            ? () => {
                const player = players.find((item) => item.id === crop.playerId);
                closeCrop();
                if (player) setCameraPlayer(player);
              }
            : undefined
        }
      />
      <CameraCaptureModal
        open={Boolean(cameraPlayer)}
        onClose={() => setCameraPlayer(null)}
        onCapture={(file) => {
          const player = cameraPlayer;
          setCameraPlayer(null);
          if (player) openCrop(player, file, true);
        }}
      />
      <PhotoPreviewModal
        image={preview}
        onClose={() => setPreview(null)}
        showDownload={false}
      />
    </PageShell>
  );
}
