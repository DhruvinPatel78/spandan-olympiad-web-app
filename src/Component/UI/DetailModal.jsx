import CloseIcon from "@mui/icons-material/Close";
import AppModal from "./AppModal";

/** Displays a labeled read-only detail field inside DetailModal. */
function DetailItem({ label, value, fullWidth = false, compact = false, className = "" }) {
  const spanClass = fullWidth
    ? compact
      ? "col-span-2 sm:col-span-3"
      : "sm:col-span-2"
    : "";
  return (
    <div className={`min-w-0 ${spanClass} ${className}`}>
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
  scrollBottomOnly = false,
  compact = false,
  children,
}) {
  const titleBlock = (
    <div className={compact && topContent ? "min-w-0 flex-1" : "min-w-0 pr-8"}>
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
  );

  return (
    <AppModal
      open={Boolean(open)}
      onClose={onClose}
      maxWidth={maxWidth}
      fullScreenOnMobile={fullScreenOnMobile}
      className={`min-h-0 flex-1 overscroll-contain ${
        compact ? "p-4 pt-5 sm:p-5" : "p-4 pt-6 sm:p-6 sm:pt-7"
      } ${
        scrollBottomOnly ? "overflow-y-auto md:overflow-hidden" : "overflow-y-auto"
      }`}
    >
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute right-3 top-3 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md p-2 text-primary hover:bg-primary-soft md:right-4 md:top-4 md:min-h-0 md:min-w-0 md:p-1"
      >
        <CloseIcon fontSize="small" />
      </button>

      {compact && topContent ? (
        <div
          className={`flex items-center gap-4 pr-8 ${
            scrollBottomOnly ? "md:shrink-0" : ""
          }`}
        >
          <div className="shrink-0">{topContent}</div>
          {titleBlock}
        </div>
      ) : (
        <>
          {topContent ? (
            <div className={`mb-4 pr-8 ${scrollBottomOnly ? "md:shrink-0" : ""}`}>
              {topContent}
            </div>
          ) : null}
          <div className={scrollBottomOnly ? "md:shrink-0" : ""}>{titleBlock}</div>
        </>
      )}

      <div
        className={`grid border-t border-line ${
          compact
            ? "mt-3 grid-cols-2 gap-x-5 gap-y-2.5 pt-3 sm:grid-cols-3"
            : "mt-4 grid-cols-1 gap-x-8 gap-y-4 pt-4 sm:grid-cols-2"
        } ${scrollBottomOnly ? "md:shrink-0" : ""}`}
      >
        {items.map((item) => (
          <DetailItem
            key={item.label}
            label={item.label}
            value={item.value || "—"}
            fullWidth={item.fullWidth}
            compact={compact}
          />
        ))}
        {children}
      </div>

      {bottomContent ? (
        <div
          className={`border-t border-line ${
            compact ? "mt-3 pt-3" : "mt-5 pt-5"
          } ${
            scrollBottomOnly ? "md:flex md:min-h-0 md:flex-auto md:flex-col" : ""
          }`}
        >
          {bottomContent}
        </div>
      ) : null}
    </AppModal>
  );
}
