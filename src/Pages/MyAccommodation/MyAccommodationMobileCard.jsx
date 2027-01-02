import {
  AccommodationStay,
  TypeChip,
  familyIdLabel,
  genderLabel,
  regionLabel,
} from "./stayDetails";

const MetaTile = ({ label, value }) => (
  <div className="min-w-0 rounded-xl bg-surface-muted px-2.5 py-2">
    <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
      {label}
    </p>
    <p className="mt-0.5 break-words text-[13px] font-semibold leading-snug text-ink">
      {value}
    </p>
  </div>
);

export default function MyAccommodationMobileCard({ row }) {
  const name = row?.name || "—";
  const gender = String(row?.gender || "").trim();

  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
      <div className="p-4">
        <h2 className="break-words text-[17px] font-semibold leading-snug text-ink">
          {name}
        </h2>
        {row?.type ? (
          <div className="mt-2">
            <TypeChip type={row.type} />
          </div>
        ) : null}
        <div className={`mt-3 grid gap-2 ${gender ? "grid-cols-3" : "grid-cols-2"}`}>
          <MetaTile label="Region" value={regionLabel(row)} />
          <MetaTile label="Family ID" value={familyIdLabel(row)} />
          {gender ? <MetaTile label="Gender" value={genderLabel(row)} /> : null}
        </div>
        <div className="mt-3">
          <AccommodationStay row={row} />
        </div>
      </div>
    </article>
  );
}
