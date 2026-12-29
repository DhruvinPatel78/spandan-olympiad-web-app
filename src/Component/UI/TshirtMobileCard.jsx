import TableActions from "./TableActions";
import SelectionCheckbox from "./SelectionCheckbox";
import { getRegionLabel } from "../../util/locationOptions";

const Field = ({ label, children }) => (
  <div className="flex items-start justify-between gap-3 text-sm">
    <span className="shrink-0 text-ink-muted">{label}</span>
    <span className="min-w-0 text-right break-words text-ink">{children}</span>
  </div>
);

const countEntries = (list) =>
  Array.isArray(list)
    ? list.reduce(
        (sum, item) =>
          sum +
          (String(item?.tShirtSize || "").trim()
            ? Math.max(1, Math.floor(Number(item?.tShirtQuantity) || 1))
            : 0),
        0,
      )
    : 0;

export default function TshirtMobileCard({
  tshirt,
  isAdmin = false,
  selected = false,
  onToggleSelect,
  onView,
  onEdit,
  onDelete,
}) {
  const regionLabel = getRegionLabel(tshirt?.region) || tshirt?.region || "—";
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
                label={`Select ${regionLabel}`}
              />
            </div>
          ) : null}
          <button
            type="button"
            onClick={onView}
            className="min-w-0 flex-1 break-words text-left text-[17px] font-semibold leading-tight text-ink hover:text-primary hover:underline"
          >
            {regionLabel}
          </button>
        </div>

        <div className="mt-2 space-y-1.5">
          <Field label="Sponsor t-shirts">
            {countEntries(tshirt?.sponsorTshirts) || "—"}
          </Field>
          <Field label="Extra t-shirts">
            {countEntries(tshirt?.extraTshirts) || "—"}
          </Field>
          <Field label="Remarks">{tshirt?.remarks || "—"}</Field>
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
