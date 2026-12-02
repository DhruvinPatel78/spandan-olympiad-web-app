export default function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  leading,
  className = "",
}) {
  return (
    <div
      className={`mb-5 flex w-full flex-col gap-3 border-b border-line pb-4 md:flex-row md:items-center md:justify-between ${className}`}
    >
      <div className="flex min-w-0 items-start gap-2">
        {leading ? <div className="shrink-0">{leading}</div> : null}
        <div className="min-w-0">
          {eyebrow ? (
            <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
              {eyebrow}
            </p>
          ) : null}
          <h1 className="flex items-start gap-2.5 text-xl font-semibold leading-tight text-primary md:items-center md:text-2xl">
            <span
              className="mt-2 inline-block h-2 w-2 shrink-0 rotate-45 bg-primary md:mt-0"
              aria-hidden
            />
            <span className="min-w-0 break-words">{title}</span>
          </h1>
          {description ? (
            <p className="mt-1 break-words text-sm text-ink-muted">
              {description}
            </p>
          ) : null}
        </div>
      </div>
      {actions ? (
        <div className="min-w-0 w-full max-md:[&>button]:w-full max-md:[&>div]:w-full md:w-auto md:shrink-0">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
