import { useState } from "react";

export default function PhotoIfAvailable({
  src,
  alt,
  className = "",
  fallback = null,
}) {
  const [failed, setFailed] = useState(false);
  const url = String(src || "").trim();

  if (!url || failed) return fallback;

  return (
    <img
      src={url}
      alt={alt}
      className={className}
      onError={() => setFailed(true)}
    />
  );
}
