import Card from "./Card";

export default function StatCard({
  title,
  value,
  icon: Icon,
  onClick,
  description,
  breakdown,
  className = "",
}) {
  const interactive = typeof onClick === "function";
  const items = Array.isArray(breakdown) ? breakdown : [];

  return (
    <Card
      padded={false}
      className={`group w-full transition-all duration-200 ${
        interactive
          ? "cursor-pointer hover:border-primary hover:shadow-raised"
          : ""
      } ${className}`}
      onClick={onClick}
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={
        interactive
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onClick?.();
              }
            }
          : undefined
      }
      aria-label={interactive ? `Open ${title}` : undefined}
    >
      <div
        className={`flex flex-col gap-3 px-3.5 py-3.5 md:gap-4 md:px-5 md:py-5 ${
          items.length
            ? "min-h-[120px] md:min-h-[132px]"
            : "min-h-[96px] md:min-h-[108px] md:flex-row md:items-center"
        }`}
      >
        <div
          className={`flex items-start gap-2.5 md:items-center md:gap-4 ${
            items.length ? "" : "flex-col md:flex-row"
          }`}
        >
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary transition-colors group-hover:bg-primary group-hover:text-white md:h-12 md:w-12"
            aria-hidden
          >
            {Icon ? <Icon fontSize="small" /> : null}
          </span>
          <div className="min-w-0">
            <h2 className="break-words text-sm font-semibold leading-snug text-primary md:text-base">
              {title}
            </h2>
            {value !== undefined && value !== null && value !== "" ? (
              <p className="mt-0.5 text-xl font-semibold tabular-nums text-ink md:text-2xl">
                {value}
              </p>
            ) : null}
            {description ? (
              <p className="mt-0.5 truncate text-xs text-ink-muted">
                {description}
              </p>
            ) : null}
          </div>
        </div>
        {items.length ? (
          <div
            className={`grid gap-2 border-t border-line pt-3 md:gap-3 ${
              items.length === 1
                ? "grid-cols-1"
                : items.length === 2
                  ? "grid-cols-2"
                  : "grid-cols-3"
            }`}
          >
            {items.map((item) => (
              <div
                key={item.label}
                className="rounded-xl bg-surface-muted px-2.5 py-2 md:px-3 md:py-2.5"
              >
                <p className="text-xs font-semibold text-ink-muted md:text-sm">
                  {item.label}
                </p>
                <p className="mt-0.5 text-lg font-semibold tabular-nums text-ink md:text-xl">
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </Card>
  );
}
