import Card from "./Card";

export default function StatCard({
  title,
  value,
  icon: Icon,
  onClick,
  description,
}) {
  const interactive = typeof onClick === "function";

  return (
    <Card
      padded={false}
      className={`group w-full transition-all duration-200 ${
        interactive
          ? "cursor-pointer hover:border-primary hover:shadow-raised"
          : ""
      }`}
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
      <div className="flex min-h-[96px] flex-col items-start gap-2.5 px-3.5 py-3.5 md:min-h-[108px] md:flex-row md:items-center md:gap-4 md:px-5 md:py-5">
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
    </Card>
  );
}
