import TableActions from "./TableActions";
import SelectionCheckbox from "./SelectionCheckbox";

const Field = ({ label, children }) => (
  <div className="flex items-start justify-between gap-3 text-sm">
    <span className="shrink-0 text-ink-muted">{label}</span>
    <span className="min-w-0 text-right break-words text-ink">{children}</span>
  </div>
);

export default function AccommodationMobileCard({
  accommodation,
  isAdmin = false,
  selected = false,
  onToggleSelect,
  onView,
  onEdit,
  onDelete,
}) {
  const name = accommodation?.name || "Accommodation";
  const selectable = typeof onToggleSelect === "function";
  const hasContact = Boolean(
    accommodation?.contactPersonName || accommodation?.contactPersonNumber,
  );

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
          <Field label="Address">
            <span className="whitespace-pre-line">
              {accommodation?.address || "—"}
            </span>
          </Field>
          <Field label="Contact person">
            {hasContact ? (
              <span className="block">
                <span className="block">{accommodation?.contactPersonName || "—"}</span>
                <span className="block text-xs text-ink-muted">
                  {accommodation?.contactPersonNumber || "—"}
                </span>
              </span>
            ) : (
              "—"
            )}
          </Field>
          <Field label="Teams">{Number(accommodation?.teamCount) || 0}</Field>
          <Field label="Others">{Number(accommodation?.otherCount) || 0}</Field>
          <Field label="Visitors">
            {Number(accommodation?.visitorCount) || 0}
          </Field>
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
