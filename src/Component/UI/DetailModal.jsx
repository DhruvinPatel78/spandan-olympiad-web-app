import CloseIcon from "@mui/icons-material/Close";
import AppModal from "./AppModal";

/** Displays a labeled read-only detail field inside DetailModal. */
function DetailItem({ label, value, fullWidth = false, className = "" }) {
  return (
    <div className={`min-w-0 ${fullWidth ? "sm:col-span-2" : ""} ${className}`}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
        {label}
      </p>
      <div className="mt-0.5 break-words text-sm text-primary">
        {value ?? "—"}
      </div>
    </div>
  );
}

/** Read-only record detail modal with name on left, close on right, and details in body. */
export default function DetailModal({
  open,
  onClose,
  title,
  subtitle = "",
  badge,
  items = [],
  maxWidth = "560px",
  fullScreenOnMobile = false,
  topContent = null,
  bottomContent = null,
  children,
}) {
  return (
    <AppModal
      open={Boolean(open)}
      onClose={onClose}
      maxWidth={maxWidth}
      fullScreenOnMobile={fullScreenOnMobile}
      className={`${
        fullScreenOnMobile
          ? "min-h-0 flex-1 overflow-y-auto overscroll-contain"
          : "max-h-[min(90dvh,90vh)] overflow-auto"
      } p-4 pt-6 sm:p-6 sm:pt-7`}
    >
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute right-3 top-3 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md p-2 text-primary hover:bg-primary-soft md:right-4 md:top-4 md:min-h-0 md:min-w-0 md:p-1"
      >
        <CloseIcon fontSize="small" />
      </button>

      {topContent ? <div className="mb-4 pr-8">{topContent}</div> : null}

      <div className="min-w-0 pr-8">
        <h2 className="break-words text-lg font-semibold leading-snug text-primary">
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-1 break-words text-sm capitalize text-ink-muted">
            {subtitle}
          </p>
        ) : null}
        {badge ? (
          <span className="mt-2 inline-block rounded-full bg-primary-soft px-2.5 py-1 text-[11px] font-semibold tracking-wide text-primary">
            {badge}
          </span>
        ) : null}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-x-8 gap-y-4 border-t border-line pt-4 sm:grid-cols-2">
        {items.map((item) => (
          <DetailItem
            key={item.label}
            label={item.label}
            value={item.value || "—"}
            fullWidth={item.fullWidth}
          />
        ))}
        {children}
      </div>

      {bottomContent ? (
        <div className="mt-5 border-t border-line pt-5">{bottomContent}</div>
      ) : null}
    </AppModal>
  );
}
