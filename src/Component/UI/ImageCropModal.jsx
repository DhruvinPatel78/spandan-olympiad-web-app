import { useCallback, useEffect, useState } from "react";
import Cropper from "react-easy-crop";
import Slider from "@mui/material/Slider";
import AppModal from "./AppModal";
import Button from "./Button";
import { getCroppedImageFile } from "../../util/cropImage";

export default function ImageCropModal({
  open,
  imageSrc,
  title = "Crop image",
  aspect = 1,
  cropShape = "rect",
  confirmLabel = "Use photo",
  quality = 0.92,
  onCancel,
  onConfirm,
  onRetake,
}) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCroppedAreaPixels(null);
    setBusy(false);
    setError("");
  }, [open, imageSrc]);

  const onCropComplete = useCallback((_area, areaPixels) => {
    setCroppedAreaPixels(areaPixels);
  }, []);

  const handleConfirm = async () => {
    if (!imageSrc || !croppedAreaPixels) return;
    setBusy(true);
    setError("");
    try {
      const file = await getCroppedImageFile(
        imageSrc,
        croppedAreaPixels,
        "cropped.jpg",
        { quality },
      );
      await onConfirm?.(file);
    } catch (err) {
      setError(err?.message || "Could not crop image.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppModal open={open} onClose={busy ? undefined : onCancel} maxWidth="560px">
      <div className="p-4 pb-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg font-semibold text-primary">{title}</h2>
        </div>

        <div className="relative mt-3 h-[320px] overflow-hidden rounded-xl bg-[#1a0f1d]">
          {imageSrc ? (
            <Cropper
              image={imageSrc}
              crop={crop}
              zoom={zoom}
              aspect={aspect}
              cropShape={cropShape}
              showGrid
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={onCropComplete}
            />
          ) : null}
        </div>

        <div className="mt-4 px-1">
          <label className="mb-1 block text-[13px] font-medium text-ink-muted">
            Zoom
          </label>
          <Slider
            value={zoom}
            min={1}
            max={3}
            step={0.05}
            aria-label="Zoom"
            onChange={(_event, value) => setZoom(value)}
            disabled={busy}
            sx={{ color: "primary.main" }}
          />
        </div>

        {error ? <p className="mt-1 text-sm text-error">{error}</p> : null}

        <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          {onRetake ? (
            <Button variant="secondary" onClick={onRetake} disabled={busy}>
              Retake
            </Button>
          ) : null}
          <Button onClick={handleConfirm} loading={busy}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </AppModal>
  );
}
