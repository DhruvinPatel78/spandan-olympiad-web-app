import { CircularProgress } from "@mui/material";

/** Centered loading indicator for lists, modals, and page sections. */
export default function LoadingSpinner({
  label = "Loading...",
  size = 28,
  className = "",
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 py-10 text-sm text-ink-muted ${className}`}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <CircularProgress size={size} sx={{ color: "var(--color-primary)" }} />
      {label ? <span>{label}</span> : null}
    </div>
  );
}
