import { useRef, useState } from "react";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";

export default function ImageDropZone({
  label,
  name,
  previewUrl = "",
  emptyHint = "or click to browse",
  helperText = "",
  disabled = false,
  uploading = false,
  frameClassName = "aspect-[35/45] w-36",
  onFile,
}) {
  const inputRef = useRef(null);
  const [dragActive, setDragActive] = useState(false);
  const blocked = disabled || uploading;

  const openPicker = () => {
    if (blocked) return;
    inputRef.current?.click();
  };

  const acceptFile = (file) => {
    if (!file || blocked) return;
    onFile?.(file);
  };

  const allowDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
  };

  const fileFromDrop = (event) => {
    const transfer = event.dataTransfer || event.nativeEvent?.dataTransfer;
    if (!transfer) return null;
    if (transfer.files?.length) return transfer.files[0];
    const items = transfer.items;
    if (!items?.length) return null;
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (item.kind !== "file") continue;
      const file = item.getAsFile();
      if (file) return file;
    }
    return null;
  };

  return (
    <div className="w-full">
      <p className="mb-1.5 text-[13px] font-medium text-ink-muted">{label}</p>
      <div
        className={`relative overflow-hidden rounded-2xl border-2 border-dashed transition ${frameClassName} ${
          dragActive
            ? "border-primary bg-primary-soft"
            : "border-line bg-surface-muted hover:border-primary hover:bg-primary-soft/60"
        } ${blocked ? "opacity-60" : ""}`}
      >
        {previewUrl ? (
          <img
            src={previewUrl}
            alt=""
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div className="pointer-events-none flex h-full flex-col items-center justify-center gap-1 px-3 text-center">
            <CloudUploadOutlinedIcon className="text-primary" />
            <p className="text-sm font-semibold text-primary">Drag & drop</p>
            <p className="text-xs text-ink-muted">{emptyHint}</p>
          </div>
        )}

        <div
          role="button"
          tabIndex={blocked ? -1 : 0}
          aria-label={previewUrl ? `Replace ${label}` : `Upload ${label}`}
          aria-disabled={blocked}
          onClick={openPicker}
          onKeyDown={(event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            openPicker();
          }}
          onDragEnter={(event) => {
            allowDrop(event);
            if (!blocked) setDragActive(true);
          }}
          onDragOver={(event) => {
            allowDrop(event);
            if (!blocked) setDragActive(true);
          }}
          onDragLeave={(event) => {
            allowDrop(event);
            if (event.currentTarget.contains(event.relatedTarget)) return;
            setDragActive(false);
          }}
          onDrop={(event) => {
            allowDrop(event);
            setDragActive(false);
            acceptFile(fileFromDrop(event));
          }}
          className={`absolute inset-0 z-10 flex items-end justify-center ${
            blocked ? "cursor-not-allowed" : "cursor-pointer"
          } ${
            previewUrl
              ? dragActive
                ? "bg-primary/30"
                : "bg-gradient-to-t from-black/55 to-transparent"
              : ""
          }`}
        >
          {previewUrl ? (
            <span className="pointer-events-none mb-2 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-semibold text-white">
              {dragActive ? "Drop to replace" : "Drag & drop to replace"}
            </span>
          ) : null}
        </div>

        {uploading ? (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/75 text-sm font-semibold text-primary">
            Uploading...
          </div>
        ) : null}
      </div>
      <input
        ref={inputRef}
        id={name}
        name={name}
        type="file"
        accept="image/*"
        disabled={blocked}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0] || null;
          event.target.value = "";
          acceptFile(file);
        }}
      />
      <p className="mt-1 min-h-[20px] text-xs text-ink-muted">{helperText || " "}</p>
    </div>
  );
}
