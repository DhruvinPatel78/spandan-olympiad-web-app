import PhotoIfAvailable from "./PhotoIfAvailable";
import {
  AccommodationStay,
  familyIdLabel,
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

export default function TeamMemberCard({ member }) {
  const name = member?.name || "—";

  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
      <div className="p-4">
        <div className="flex items-start gap-3">
          <PhotoIfAvailable
            src={member?.photo}
            alt={name}
            className="h-[88px] w-[72px] shrink-0 rounded-xl object-cover"
          />
          <h3 className="min-w-0 break-words text-[16px] font-semibold leading-snug text-ink">
            {name}
          </h3>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <MetaTile label="Region" value={regionLabel(member)} />
          <MetaTile label="Family ID" value={familyIdLabel(member)} />
        </div>
        <div className="mt-3">
          <AccommodationStay row={member} />
        </div>
      </div>
    </article>
  );
}
