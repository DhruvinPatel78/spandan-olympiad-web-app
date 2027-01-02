import {
  AccommodationStay,
  TypeChip,
  familyIdLabel,
  genderLabel,
  regionLabel,
} from "./stayDetails";

export default function MyAccommodationMobileCard({ row }) {
  const name = row?.name || "—";

  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
      <div className="p-3.5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="min-w-0 break-words text-[16px] font-semibold leading-snug text-ink">
            {name}
          </h2>
          <TypeChip type={row?.type} className="mt-0.5 max-w-[46%] justify-end text-right" />
        </div>
        <p className="mt-1.5 text-[13px] text-ink-muted">
          {genderLabel(row)}
          <span className="px-1.5 text-ink-muted/70">·</span>
          {regionLabel(row)}
        </p>
        <p className="mt-1 text-[13px] text-ink-muted">
          Family ID
          <span className="ml-1.5 font-semibold text-ink">{familyIdLabel(row)}</span>
        </p>
        <div className="mt-3">
          <AccommodationStay row={row} />
        </div>
      </div>
    </article>
  );
}
