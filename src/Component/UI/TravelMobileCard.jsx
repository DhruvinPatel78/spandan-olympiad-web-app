import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import ModeEditOutlineOutlinedIcon from "@mui/icons-material/ModeEditOutlineOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import AccessTimeOutlinedIcon from "@mui/icons-material/AccessTimeOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import HowToRegOutlinedIcon from "@mui/icons-material/HowToRegOutlined";
import UndoOutlinedIcon from "@mui/icons-material/UndoOutlined";
import SelectionCheckbox from "./SelectionCheckbox";
import TravelContactPersons from "./TravelContactPersons";
import { getRegionLabel } from "../../util/locationOptions";
import { formatTravelTime } from "../../util/travelUtils";

const formatTravelDate = (value) => {
  const text = String(value || "").trim();
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!iso) return text || "—";
  return `${iso[3]}-${iso[2]}-${iso[1]}`;
};

const MetaTile = ({ icon: Icon, label, value }) => (
  <div className="min-w-0 rounded-xl bg-primary-soft/50 px-2.5 py-2">
    <div className="flex items-center gap-1 text-[11px] font-semibold text-ink-muted">
      <Icon sx={{ fontSize: 14 }} className="shrink-0" />
      <span className="truncate">{label}</span>
    </div>
    <div className="mt-1 break-words text-[13px] font-semibold leading-snug text-ink">
      {value}
    </div>
  </div>
);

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
        : "border-line bg-white text-ink";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-9 min-w-0 flex-1 items-center justify-center gap-1 rounded-lg border px-2 text-[13px] font-semibold ${styles}`}
    >
      <Icon sx={{ fontSize: 16 }} className="shrink-0" />
      <span className="truncate">{label}</span>
    </button>
  );
};

export default function TravelMobileCard({
  record,
  tab = "arrival",
  isAdmin = false,
  canMarkPickedUp = false,
  pickedUpBusy = false,
  selected = false,
  onToggleSelect,
  onView,
  onEdit,
  onDelete,
  onPickedUp,
  onUndoPickedUp,
}) {
  const isDeparture = tab === "departure";
  const title = getRegionLabel(record?.region) || record?.region || "Travel";
  const selectable = typeof onToggleSelect === "function";
  const memberCount =
    record?.memberCount === 0 || record?.memberCount ? record.memberCount : "—";
  const remarks = String(record?.remarks || "").trim();
  const pickedUp = Boolean(record?.pickedUp);
  const showView = typeof onView === "function";
  const showPickedUp = canMarkPickedUp && !isDeparture;
  const showEdit = isAdmin && typeof onEdit === "function";
  const showDelete = isAdmin && typeof onDelete === "function";
  const actionCount =
    Number(showView) + Number(showPickedUp) + Number(showEdit) + Number(showDelete);
  const actionGrid =
    actionCount >= 4
      ? "grid-cols-2"
      : actionCount === 3
        ? "grid-cols-3"
        : actionCount === 2
          ? "grid-cols-2"
          : "grid-cols-1";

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
          <div className="min-w-0 flex-1">
            {showView ? (
              <button
                type="button"
                onClick={onView}
                className="block min-w-0 break-words text-left text-[16px] font-semibold leading-tight text-ink hover:text-primary hover:underline"
              >
                {title}
              </button>
            ) : (
              <div className="block min-w-0 break-words text-[16px] font-semibold leading-tight text-ink">
                {title}
              </div>
            )}
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex max-w-full rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold leading-none text-primary">
                <span className="truncate">{record?.modeOfTravel || "—"}</span>
              </span>
              {!isDeparture ? (
                <span
                  className={`inline-flex max-w-full rounded-full px-2 py-0.5 text-[11px] font-semibold leading-none ${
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
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <MetaTile
            icon={CalendarMonthOutlinedIcon}
            label="Date"
            value={formatTravelDate(record?.date)}
          />
          <MetaTile
            icon={AccessTimeOutlinedIcon}
            label="Time"
            value={formatTravelTime(record?.time) || "—"}
          />
          <MetaTile
            icon={GroupsOutlinedIcon}
            label="Members"
            value={memberCount}
          />
        </div>

        <div className="mt-2 flex items-start gap-1.5 rounded-xl border border-line px-2.5 py-2 text-sm">
          <PlaceOutlinedIcon
            sx={{ fontSize: 16 }}
            className="mt-0.5 shrink-0 text-ink-muted"
          />
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-ink-muted">
              {isDeparture ? "Departure Station" : "Arrival Station"}
            </div>
            <div className="break-words font-semibold text-ink">
              {record?.station || "—"}
            </div>
          </div>
        </div>

        <div className="mt-3">
          <TravelContactPersons record={record} showLabel />
        </div>

        {remarks ? (
          <div className="mt-3 rounded-xl bg-primary-soft/40 px-2.5 py-2">
            <div className="text-[11px] font-semibold text-ink-muted">Remarks</div>
            <div className="mt-0.5 whitespace-pre-line break-words text-sm text-ink">
              {remarks}
            </div>
          </div>
        ) : null}
      </div>

      {actionCount ? (
        <div className={`grid gap-2 border-t border-line px-3 py-2.5 ${actionGrid}`}>
          {showView ? (
            <ActionButton
              label="View"
              icon={VisibilityOutlinedIcon}
              onClick={onView}
              variant="primary"
            />
          ) : null}
          {showPickedUp ? (
            pickedUp ? (
              <ActionButton
                label="Undo Picked Up"
                icon={UndoOutlinedIcon}
                onClick={pickedUpBusy ? undefined : onUndoPickedUp}
                variant="danger"
              />
            ) : (
              <ActionButton
                label="Picked Up"
                icon={HowToRegOutlinedIcon}
                onClick={pickedUpBusy ? undefined : onPickedUp}
                variant="primary"
              />
            )
          ) : null}
          {showEdit ? (
            <ActionButton
              label="Edit"
              icon={ModeEditOutlineOutlinedIcon}
              onClick={onEdit}
            />
          ) : null}
          {showDelete ? (
            <ActionButton
              label="Delete"
              icon={DeleteOutlineOutlinedIcon}
              onClick={onDelete}
              variant="danger"
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
