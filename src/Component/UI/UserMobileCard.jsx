import TableActions from "./TableActions";
import SelectionCheckbox from "./SelectionCheckbox";
import { roleLabel } from "../../util/roles";

const Field = ({ label, children }) => (
  <div className="flex items-start justify-between gap-3 text-sm">
    <span className="shrink-0 text-ink-muted">{label}</span>
    <span className="min-w-0 break-words text-right text-ink">
      {children}
    </span>
  </div>
);

const displayName = (user) =>
  `${user?.firstName || user?.name || ""} ${user?.lastName || ""}`.trim() ||
  "User";

export default function UserMobileCard({
  user,
  isAdmin = false,
  selected = false,
  onToggleSelect,
  onView,
  onEdit,
  onDelete,
  disableDelete = false,
  deleteTooltip = "Delete",
}) {
  const name = displayName(user);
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
          <Field label="Username">{user?.userName || "—"}</Field>
          <Field label="Mobile">{user?.mobile || "—"}</Field>
          <Field label="City">{user?.city || "—"}</Field>
          <Field label="User type">
            {roleLabel(user?.userType || user?.role)}
          </Field>
          <Field label="Status">
            {user?.active === false ? "Inactive" : "Active"}
          </Field>
        </div>
      </div>

      <div className="flex justify-end border-t border-line px-3 py-2">
        <TableActions
          onView={onView}
          onEdit={isAdmin ? onEdit : undefined}
          onDelete={isAdmin ? onDelete : undefined}
          disableDelete={disableDelete}
          deleteTooltip={deleteTooltip}
        />
      </div>
    </div>
  );
}
