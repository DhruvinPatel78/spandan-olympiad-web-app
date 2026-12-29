import TableActions from "./TableActions";
import SelectionCheckbox from "./SelectionCheckbox";
import { getRegionLabel } from "../../util/locationOptions";

const Field = ({ label, children }) => (
  <div className="flex items-start justify-between gap-3 text-sm">
    <span className="shrink-0 text-ink-muted">{label}</span>
    <span className="min-w-0 text-right break-words text-ink">{children}</span>
  </div>
);

export default function SportsConvenorMobileCard({
  convenor,
  isAdmin = false,
  selected = false,
  onToggleSelect,
  onView,
  onAccommodation,
  onEdit,
  onDelete,
}) {
  const name = convenor?.name || "—";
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
                label={`Select ${name}`}
              />
            </div>
          ) : null}
          <button
            type="button"
            onClick={onView}
            className="min-w-0 flex-1 break-words text-left text-[17px] font-semibold leading-tight text-ink hover:text-primary hover:underline"
          >
            {name}
          </button>
        </div>

        <div className="mt-2 space-y-1.5">
          <Field label="Region">
            {getRegionLabel(convenor?.region) || "—"}
          </Field>
          <Field label="Contact number">
            {convenor?.contactNumber || "—"}
          </Field>
          <Field label="Designation">{convenor?.designation || "—"}</Field>
          <Field label="Family ID">{convenor?.familyId || "—"}</Field>
          <Field label="YSK No">{convenor?.yskNo || "—"}</Field>
          <Field label="T-shirt size">{convenor?.tShirtSize || "—"}</Field>
          <Field label="T-shirt quantity">
            {Number(convenor?.tShirtQuantity) >= 1
              ? Number(convenor.tShirtQuantity)
              : "—"}
          </Field>
          <Field label="Accommodation">
            {convenor?.hasAccommodation
              ? [convenor?.accommodation?.name || "Yes", convenor?.accommodationNote]
                  .filter(Boolean)
                  .join(" · ")
              : "—"}
          </Field>
        </div>
      </div>

      <div className="flex justify-end border-t border-line px-3 py-2">
        <TableActions
          onView={onView}
          onAccommodation={onAccommodation}
          onEdit={isAdmin ? onEdit : undefined}
          onDelete={isAdmin ? onDelete : undefined}
        />
      </div>
    </div>
  );
}
