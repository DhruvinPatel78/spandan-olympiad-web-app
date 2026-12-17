import TableActions from "./TableActions";
import SelectionCheckbox from "./SelectionCheckbox";
import { getRegionLabel } from "../../util/locationOptions";
import { formatTravelTime } from "../../util/travelUtils";

const Field = ({ label, children }) => (
  <div className="flex items-start justify-between gap-3 text-sm">
    <span className="shrink-0 text-ink-muted">{label}</span>
    <span className="min-w-0 break-words text-right text-ink">{children}</span>
  </div>
);

const formatTravelDate = (value) => {
  const text = String(value || "").trim();
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!iso) return text || "—";
  return `${iso[3]}-${iso[2]}-${iso[1]}`;
};

export default function TravelMobileCard({
  record,
  tab = "arrival",
  isAdmin = false,
  selected = false,
  onToggleSelect,
  onView,
  onEdit,
  onDelete,
}) {
  const isDeparture = tab === "departure";
  const title = getRegionLabel(record?.region) || record?.region || "Travel";
  const selectable = typeof onToggleSelect === "function";

  return (
    <div
      className={`max-w-full min-w-0 overflow-hidden rounded-2xl border bg-white shadow-card ${
        selected ? "border-primary ring-2 ring-primary/15" : "border-line"
      }`}
    >
      <div className="p-3">
        <div className="flex items-start gap-2">
          {selectable ? (
            <div className="pt-0.5">
              <SelectionCheckbox
                checked={selected}
                onChange={onToggleSelect}
                label={`Select ${title}`}
              />
            </div>
          ) : null}
          <button
            type="button"
            onClick={onView}
            className="min-w-0 flex-1 break-words text-left text-[16px] font-semibold leading-tight text-ink hover:text-primary hover:underline"
          >
            {title}
          </button>
        </div>

        <div className="mt-2.5 space-y-1.5">
          <Field label="Mode of Travel">{record?.modeOfTravel || "—"}</Field>
          <Field label={isDeparture ? "Departure Date" : "Arrival Date"}>
            {formatTravelDate(record?.date)}
          </Field>
          <Field label={isDeparture ? "Departure Time" : "Arrival Time"}>
            {formatTravelTime(record?.time) || "—"}
          </Field>
          <Field label={isDeparture ? "Departure Station" : "Arrival Station"}>
            {record?.station || "—"}
          </Field>
          <Field label="No. of Members">
            {record?.memberCount === 0 || record?.memberCount
              ? record.memberCount
              : "—"}
          </Field>
          <Field label="Contact Person Name">
            {record?.contactPersonName || "—"}
          </Field>
          <Field label="Contact Person Number">
            {record?.contactPersonNumber || "—"}
          </Field>
          <Field label="Remarks">{record?.remarks || "—"}</Field>
        </div>
      </div>

      <div className="flex justify-end border-t border-line px-3 py-2">
        <TableActions
          onView={onView}
          onEdit={isAdmin ? onEdit : undefined}
          onDelete={isAdmin ? onDelete : undefined}
        />
      </div>
    </div>
  );
}
