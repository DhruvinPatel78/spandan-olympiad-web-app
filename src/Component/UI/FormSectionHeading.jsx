/** Subtle uppercase section divider for grouping related fields inside forms. */
export default function FormSectionHeading({ title }) {
  return (
    <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-1.5">
      <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
        {title}
      </h3>
    </div>
  );
}
