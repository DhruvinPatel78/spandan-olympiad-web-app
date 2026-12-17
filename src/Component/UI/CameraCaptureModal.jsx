import { useEffect, useRef, useState } from "react";
import AppModal from "./AppModal";
import Button from "./Button";

const stopStream = (stream) => {
  stream?.getTracks?.().forEach((track) => track.stop());
};

export default function CameraCaptureModal({ open, onClose, onCapture }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [facingMode, setFacingMode] = useState("user");
  const [shot, setShot] = useState(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || shot) return undefined;
    let cancelled = false;
    setReady(false);
    setError("");

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("Camera is not available on this device.");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode,
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
        });
        if (cancelled) {
          stopStream(stream);
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setReady(true);
      } catch {
        if (!cancelled) setError("Allow camera access to take a photo.");
      }
    };

    start();
    return () => {
      cancelled = true;
      stopStream(streamRef.current);
      streamRef.current = null;
    };
  }, [open, facingMode, shot]);

  useEffect(() => {
    if (open) return undefined;
    setFacingMode("user");
    setReady(false);
    setError("");
    setShot((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
    return undefined;
  }, [open]);

  const capture = () => {
    const video = videoRef.current;
    if (!video?.videoWidth || !video?.videoHeight) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) return;
    if (facingMode === "user") {
      context.translate(canvas.width, 0);
      context.scale(-1, 1);
    }
    context.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setError("Could not capture the photo.");
          return;
        }
        stopStream(streamRef.current);
        streamRef.current = null;
        setShot({
          url: URL.createObjectURL(blob),
          file: new File([blob], "camera.jpg", { type: "image/jpeg" }),
        });
      },
      "image/jpeg",
      1,
    );
  };

  const retake = () => {
    setShot((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
  };

  const usePhoto = () => {
    if (!shot?.file) return;
    onCapture?.(shot.file);
  };

  return (
    <AppModal
      open={open}
      onClose={onClose}
      maxWidth="520px"
      fullScreenOnMobile
    >
      <div className="flex min-h-0 flex-1 flex-col p-4 pb-5">
        <h2 className="text-lg font-semibold text-primary">Take photo</h2>
        <div className="relative mt-3 min-h-[320px] flex-1 overflow-hidden rounded-xl bg-[#1a0f1d]">
          {shot ? (
            <img
              src={shot.url}
              alt="Captured photo"
              className="h-full w-full object-contain"
            />
          ) : (
            <video
              ref={videoRef}
              className={`h-full w-full object-cover ${
                facingMode === "user" ? "-scale-x-100" : ""
              }`}
              playsInline
              muted
              autoPlay
            />
          )}
        </div>
        {error ? <p className="mt-2 text-sm text-error">{error}</p> : null}
        <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          {shot ? (
            <>
              <Button variant="secondary" onClick={retake}>
                Retake
              </Button>
              <Button onClick={usePhoto}>Use photo</Button>
            </>
          ) : (
            <>
              <Button
                variant="secondary"
                disabled={!ready}
                onClick={() =>
                  setFacingMode((current) =>
                    current === "user" ? "environment" : "user",
                  )
                }
              >
                Switch camera
              </Button>
              <Button disabled={!ready} onClick={capture}>
                Capture
              </Button>
            </>
          )}
        </div>
      </div>
    </AppModal>
  );
}
