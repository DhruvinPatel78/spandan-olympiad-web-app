import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import ModeEditOutlineOutlinedIcon from "@mui/icons-material/ModeEditOutlineOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import HotelOutlinedIcon from "@mui/icons-material/HotelOutlined";
import HowToRegOutlinedIcon from "@mui/icons-material/HowToRegOutlined";
import PersonOffOutlinedIcon from "@mui/icons-material/PersonOffOutlined";
import SelectionCheckbox from "./SelectionCheckbox";
import { getRegionLabel } from "../../util/locationOptions";

const Field = ({ label, children }) => (
  <div className="flex items-start justify-between gap-3 text-sm">
    <span className="shrink-0 text-ink-muted">{label}</span>
    <span className="min-w-0 break-words text-right text-ink">{children}</span>
  </div>
);

const travelSummary = ({ when, mode, station }) => {
  const parts = [when, mode, station].filter(Boolean);
  return parts.length ? parts.join(" · ") : "—";
};

const ActionButton = ({
  label,
  icon: Icon,
  onClick,
  variant = "secondary",
}) => {
  const styles =
    variant === "primary"
      ? "bg-primary text-white border-primary"
      : variant === "danger"
        ? "border-red-200 bg-white text-error"
        : variant === "success"
          ? "border-green-200 bg-green-50 text-green-700"
          : "border-line bg-white text-ink";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-9 min-w-0 flex-1 items-center justify-center gap-1 rounded-lg border px-2 text-[12px] font-semibold ${styles}`}
    >
      <Icon sx={{ fontSize: 15 }} />
      <span className="truncate">{label}</span>
    </button>
  );
};

export default function VisitorMobileCard({
  visitor,
  variant = "visitors",
  travelTab = "arrival",
  isAdmin = false,
  canManage = false,
  selected = false,
  onToggleSelect,
  onView,
  onEdit,
  onDelete,
  onAccommodation,
  onCheckIn,
  onCheckOut,
}) {
  const isMeeting = variant === "meeting";
  const isTravel = variant === "travel";
  const name = visitor?.memberName || "Visitor";
  const selectable = typeof onToggleSelect === "function";
  const region = getRegionLabel(visitor?.regionName) || "—";
  const checkedIn = Boolean(visitor?.checkedIn);

  const arrivalWhen = [visitor?.dateOfArrival, visitor?.timeOfArrival]
    .filter(Boolean)
    .join(" ");
  const departureWhen = [visitor?.dateOfDeparture, visitor?.timeOfDeparture]
    .filter(Boolean)
    .join(" ");

  const accommodationLabel = visitor?.hasAccommodation
    ? [visitor?.accommodation?.name || "Yes", visitor?.accommodationNote]
        .filter(Boolean)
        .join(" — ")
    : "No";

  const visitorActions = [
    <ActionButton
      key="view"
      label="View"
      icon={VisibilityOutlinedIcon}
      onClick={onView}
      variant="primary"
    />,
    canManage ? (
      <ActionButton
        key="stay"
        label="Stay"
        icon={HotelOutlinedIcon}
        onClick={onAccommodation}
      />
    ) : null,
    isAdmin ? (
      <ActionButton
        key="edit"
        label="Edit"
        icon={ModeEditOutlineOutlinedIcon}
        onClick={onEdit}
      />
    ) : null,
    isAdmin && onDelete ? (
      <ActionButton
        key="delete"
        label="Delete"
        icon={DeleteOutlineOutlinedIcon}
        onClick={onDelete}
        variant="danger"
      />
    ) : null,
  ].filter(Boolean);

  const travelActions = [
    <ActionButton
      key="view"
      label="View"
      icon={VisibilityOutlinedIcon}
      onClick={onView}
      variant="primary"
    />,
    isAdmin && onEdit ? (
      <ActionButton
        key="edit"
        label="Edit"
        icon={ModeEditOutlineOutlinedIcon}
        onClick={onEdit}
      />
    ) : null,
  ].filter(Boolean);

  const meetingActions = [
    <ActionButton
      key="view"
      label="View"
      icon={VisibilityOutlinedIcon}
      onClick={onView}
      variant="primary"
    />,
    checkedIn ? (
      <ActionButton
        key="undo"
        label="Undo"
        icon={PersonOffOutlinedIcon}
        onClick={onCheckOut}
        variant="danger"
      />
    ) : (
      <ActionButton
        key="checkin"
        label="Check in"
        icon={HowToRegOutlinedIcon}
        onClick={onCheckIn}
      />
    ),
  ];

  const actions = isMeeting
    ? meetingActions
    : isTravel
      ? travelActions
      : visitorActions;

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
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <button
                type="button"
                onClick={onView}
                className="min-w-0 flex-1 break-words text-left text-[16px] font-semibold leading-tight text-ink hover:text-primary hover:underline"
              >
                {name}
              </button>
              {isMeeting ? (
                <span
                  className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold leading-none ${
                    checkedIn
                      ? "bg-green-50 text-green-700"
                      : "bg-primary-soft text-primary"
                  }`}
                >
                  {checkedIn ? "Checked in" : "Open"}
                </span>
              ) : visitor?.registerId ? (
                <span className="mt-0.5 shrink-0 rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold leading-none text-primary">
                  ID {visitor.registerId}
                </span>
              ) : null}
            </div>
            <p className="mt-1 line-clamp-2 text-[13px] text-ink-muted">
              {visitor?.membersDesignation || "—"}
            </p>
          </div>
        </div>

        <div className="mt-2.5 space-y-1.5">
          {isMeeting ? (
            <>
              <Field label="Mobile">{visitor?.mobileNo || "—"}</Field>
              <Field label="Region">{region}</Field>
              <Field label="City">{visitor?.city || "—"}</Field>
            </>
          ) : (
            <>
              <Field label="Member Type">{visitor?.memberType || "—"}</Field>
              <Field label="Mobile">{visitor?.mobileNo || "—"}</Field>
              <Field label="Region">{region}</Field>
              {isTravel ? null : (
                <>
                  <Field label="City">{visitor?.city || "—"}</Field>
                  <Field label="Accommodation">{accommodationLabel}</Field>
                </>
              )}
              {isTravel && travelTab === "departure" ? null : (
                <Field label="Arrival">
                  {travelSummary({
                    when: arrivalWhen,
                    mode: visitor?.modeOfTravel,
                    station: visitor?.arrivalStation,
                  })}
                </Field>
              )}
              {isTravel && travelTab !== "departure" ? null : (
                <Field label="Departure">
                  {travelSummary({
                    when: departureWhen,
                    mode: visitor?.departureTravelMode,
                    station: visitor?.departureStation,
                  })}
                </Field>
              )}
            </>
          )}
        </div>
      </div>

      <div
        className={`grid gap-2 border-t border-line px-3 py-2.5 ${
          actions.length >= 4
            ? "grid-cols-2"
            : actions.length === 3
              ? "grid-cols-3"
              : "grid-cols-2"
        }`}
      >
        {actions}
      </div>
    </div>
  );
}
