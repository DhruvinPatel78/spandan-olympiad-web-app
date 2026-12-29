import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import ModeEditOutlineOutlinedIcon from "@mui/icons-material/ModeEditOutlineOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import HotelOutlinedIcon from "@mui/icons-material/HotelOutlined";
import HowToRegOutlinedIcon from "@mui/icons-material/HowToRegOutlined";
import PersonOffOutlinedIcon from "@mui/icons-material/PersonOffOutlined";
import UndoOutlinedIcon from "@mui/icons-material/UndoOutlined";
import CallOutlinedIcon from "@mui/icons-material/CallOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import SelectionCheckbox from "./SelectionCheckbox";
import { getRegionLabel, getRegionShortName } from "../../util/locationOptions";
import { formatTravelTime } from "../../util/travelUtils";

const formatVisitorDate = (value) => {
  const text = String(value || "").trim();
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!iso) return text;
  return `${iso[3]}-${iso[2]}-${iso[1]}`;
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

export const VisitorPhoneLink = ({ number, name = "karykarta" }) => {
  const phone = String(number || "").trim();
  if (!phone) return null;
  return (
    <a
      href={`tel:${phone}`}
      aria-label={`Call ${name}`}
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft !text-primary"
      onClick={(event) => event.stopPropagation()}
    >
      <CallOutlinedIcon sx={{ fontSize: 16 }} />
    </a>
  );
};

const InfoTile = ({ label, value }) => (
  <div className="min-w-0 rounded-xl bg-primary-soft/50 px-2.5 py-2">
    <div className="text-[11px] font-semibold text-ink-muted">{label}</div>
    <div className="mt-1 break-words text-[13px] font-semibold leading-snug text-ink">
      {value || "—"}
    </div>
  </div>
);

const TravelBlock = ({ label, date, time, mode, station, note }) => {
  const when = [formatVisitorDate(date), formatTravelTime(time)]
    .filter(Boolean)
    .join(" · ");
  const details = [mode, station].filter(Boolean).join(" · ");
  const travelNote = String(note || "").trim();
  if (!when && !details && !travelNote) {
    return (
      <div className="rounded-xl border border-line px-2.5 py-2">
        <div className="text-[11px] font-semibold text-ink-muted">{label}</div>
        <div className="mt-1 text-sm font-semibold text-ink">—</div>
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-line px-2.5 py-2">
      <div className="text-[11px] font-semibold text-ink-muted">{label}</div>
      {when ? (
        <div className="mt-1 text-sm font-semibold text-ink">{when}</div>
      ) : null}
      {details ? (
        <div className="mt-0.5 flex items-start gap-1 text-[13px] text-ink-muted">
          <PlaceOutlinedIcon sx={{ fontSize: 14 }} className="mt-0.5 shrink-0" />
          <span className="min-w-0 break-words">{details}</span>
        </div>
      ) : null}
      {travelNote ? (
        <div className="mt-0.5 whitespace-pre-line break-words text-[13px] text-ink-muted">
          {travelNote}
        </div>
      ) : null}
    </div>
  );
};

export default function VisitorMobileCard({
  visitor,
  variant = "visitors",
  travelTab = "",
  isAdmin = false,
  canManage = false,
  canMarkPickedUp = false,
  shortRegion = false,
  stayNoteOnly = false,
  showDesignation = true,
  pickedUpBusy = false,
  selected = false,
  onToggleSelect,
  onView,
  onEdit,
  onDelete,
  onAccommodation,
  onPickedUp,
  onUndoPickedUp,
  onCheckIn,
  onCheckOut,
}) {
  const isMeeting = variant === "meeting";
  const isTravel = variant === "travel";
  const name = visitor?.memberName || "Karykarta";
  const selectable = typeof onToggleSelect === "function";
  const region = shortRegion
    ? getRegionShortName(visitor?.regionName) || "—"
    : getRegionLabel(visitor?.regionName) || visitor?.regionName || "—";
  const checkedIn = Boolean(visitor?.checkedIn);
  const pickedUp = Boolean(visitor?.arrivalPickedUp);
  const phone = String(visitor?.mobileNo || "").trim();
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
    canMarkPickedUp ? (
      pickedUp ? (
        <ActionButton
          key="undo-picked-up"
          label="Undo Picked Up"
          icon={UndoOutlinedIcon}
          onClick={pickedUpBusy ? undefined : onUndoPickedUp}
          variant="danger"
        />
      ) : (
        <ActionButton
          key="picked-up"
          label="Picked Up"
          icon={HowToRegOutlinedIcon}
          onClick={pickedUpBusy ? undefined : onPickedUp}
          variant="primary"
        />
      )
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
            {showDesignation ? (
              <p className="mt-1 line-clamp-2 text-[13px] text-ink-muted">
                {visitor?.membersDesignation || "—"}
              </p>
            ) : null}
            {!isMeeting && visitor?.memberType ? (
              <span className="mt-1.5 inline-flex max-w-full rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold leading-none text-primary">
                <span className="truncate">{visitor.memberType}</span>
              </span>
            ) : null}
            {canMarkPickedUp ? (
              <span
                className={`mt-1.5 ml-1.5 inline-flex max-w-full rounded-full px-2 py-0.5 text-[11px] font-semibold leading-none ${
                  pickedUp
                    ? "bg-green-50 text-green-700"
                    : "bg-primary-soft/60 text-ink-muted"
                }`}
              >
                {pickedUp ? "Picked Up" : "Not picked up"}
              </span>
            ) : null}
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-line px-2.5 py-2">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-ink-muted">Mobile</div>
            <div className="mt-0.5 break-words text-sm font-semibold text-ink">
              {phone || "—"}
            </div>
          </div>
          <VisitorPhoneLink number={phone} name={name} />
        </div>

        <div className="mt-2 grid grid-cols-2 gap-2">
          <InfoTile label="Region" value={region} />
          <InfoTile label="City" value={visitor?.city || "—"} />
        </div>

        {stayNoteOnly ? (
          visitor?.accommodationNote ? (
            <div className="mt-2">
              <InfoTile label="Accommodation note" value={visitor.accommodationNote} />
            </div>
          ) : null
        ) : !isMeeting && !isTravel ? (
          <div className="mt-2">
            <InfoTile label="Accommodation" value={accommodationLabel} />
          </div>
        ) : null}

        {!isMeeting ? (
          <div className="mt-2 grid gap-2">
            {travelTab === "departure" ? null : (
              <TravelBlock
                label="Arrival"
                date={visitor?.dateOfArrival}
                time={visitor?.timeOfArrival}
                mode={visitor?.modeOfTravel}
                station={visitor?.arrivalStation}
                note={visitor?.arrivalDetails}
              />
            )}
            {travelTab === "arrival" ? null : (
              <TravelBlock
                label="Departure"
                date={visitor?.dateOfDeparture}
                time={visitor?.timeOfDeparture}
                mode={visitor?.departureTravelMode}
                station={visitor?.departureStation}
                note={visitor?.departureDetails}
              />
            )}
          </div>
        ) : null}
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
