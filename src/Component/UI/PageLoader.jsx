import "./PageLoader.css";

/** Full-page frosted loading overlay with an orbiting Olympiad crest. */
export default function PageLoader({ loading = true, label = "Loading…" }) {
  if (!loading) return null;

  return (
    <div
      className="fixed inset-0 z-[1400] flex flex-col items-center justify-center gap-5 bg-[#f7f4f8]/90 backdrop-blur-[4px]"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="sp-page-loader" aria-hidden="true">
        <span className="sp-page-loader__aura" />
        <span className="sp-page-loader__track" />
        <span className="sp-page-loader__orbit" />
        <span className="sp-page-loader__ripple" />
        <span className="sp-page-loader__diamond" />
        <span className="sp-page-loader__core" />
      </div>

      {label ? (
        <div className="flex flex-col items-center gap-2">
          <p className="text-sm font-semibold tracking-wide text-ink-muted">
            {label}
          </p>
          <span className="sp-page-loader__bar" aria-hidden="true" />
        </div>
      ) : null}
    </div>
  );
}
