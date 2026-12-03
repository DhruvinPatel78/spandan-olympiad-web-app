import ChevronRightIcon from "@mui/icons-material/ChevronRight";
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
      <div className="flex min-h-[96px] items-center justify-between gap-3 px-4 py-4 md:min-h-[108px] md:gap-4 md:px-5 md:py-5">
        <div className="flex min-w-0 items-center gap-3.5">
          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary transition-colors group-hover:bg-primary group-hover:text-white"
            aria-hidden
          >
            {Icon ? <Icon fontSize="small" /> : null}
          </span>
          <div className="min-w-0">
            <h2 className="break-words text-base font-semibold leading-snug text-primary">
              {title}
            </h2>
            {value != null && value !== "" ? (
              <p className="mt-0.5 text-2xl font-semibold tabular-nums text-ink">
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
        {interactive ? (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-muted text-ink-muted transition-colors group-hover:bg-primary group-hover:text-white">
            <ChevronRightIcon fontSize="small" />
          </span>
        ) : null}
      </div>
    </Card>
  );
}
