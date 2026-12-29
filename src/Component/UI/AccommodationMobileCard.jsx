import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import ModeEditOutlineOutlinedIcon from "@mui/icons-material/ModeEditOutlineOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import DirectionsOutlinedIcon from "@mui/icons-material/DirectionsOutlined";
import SelectionCheckbox from "./SelectionCheckbox";
import { VisitorPhoneLink } from "./VisitorMobileCard";
import { mapDirectionsUrl } from "../../util/mapLink";

const CountTile = ({ label, value }) => (
  <div className="min-w-0 rounded-xl bg-primary-soft/50 px-2 py-2 text-center">
    <div className="text-lg font-bold leading-none text-ink">
      {Number(value) || 0}
    </div>
    <div className="mt-1 truncate text-[11px] font-semibold text-ink-muted">
      {label}
    </div>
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
  const contactName = String(accommodation?.contactPersonName || "").trim();
  const contactNumber = String(accommodation?.contactPersonNumber || "").trim();
  const directionsUrl = mapDirectionsUrl(accommodation?.mapLocation);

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
            <button
              type="button"
              onClick={onView}
              className="block max-w-full break-words text-left text-[16px] font-semibold leading-tight text-ink hover:text-primary hover:underline"
            >
              {name}
            </button>
            <div className="mt-1 flex min-w-0 items-start gap-1 text-[13px] text-ink-muted">
              <PlaceOutlinedIcon sx={{ fontSize: 15 }} className="mt-px shrink-0" />
              <span className="min-w-0 whitespace-pre-line break-words">
                {accommodation?.address || "—"}
              </span>
            </div>
          </div>
        </div>

        {contactName || contactNumber ? (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-line px-2.5 py-2">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-ink-muted">
                Contact person
              </div>
              {contactName ? (
                <div className="mt-0.5 break-words text-sm font-semibold text-ink">
                  {contactName}
                </div>
              ) : null}
              {contactNumber ? (
                <div
                  className={`break-words ${
                    contactName
                      ? "text-[13px] text-ink-muted"
                      : "mt-0.5 text-sm font-semibold text-ink"
                  }`}
                >
                  {contactNumber}
                </div>
              ) : null}
            </div>
            <VisitorPhoneLink number={contactNumber} name={contactName || name} />
          </div>
        ) : null}

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <CountTile label="Players" value={accommodation?.playerCount} />
          <CountTile label="Members" value={accommodation?.memberCount} />
          <CountTile label="Karykartas" value={accommodation?.visitorCount} />
          <CountTile
            label="Total"
            value={
              (Number(accommodation?.playerCount) || 0) +
              (Number(accommodation?.memberCount) || 0) +
              (Number(accommodation?.visitorCount) || 0)
            }
          />
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-line px-3 py-2.5">
        {directionsUrl ? (
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 w-full min-w-0 items-center justify-center gap-1.5 rounded-lg border border-primary/40 bg-white px-2 text-[13px] font-semibold !text-primary"
          >
            <DirectionsOutlinedIcon sx={{ fontSize: 16 }} className="shrink-0" />
            <span className="truncate">Directions</span>
          </a>
        ) : null}
        <div className={`grid min-w-0 gap-2 ${isAdmin ? "grid-cols-3" : "grid-cols-1"}`}>
          <button
            type="button"
            onClick={onView}
            className="inline-flex h-9 min-w-0 items-center justify-center gap-1 rounded-lg bg-primary px-2 text-[13px] font-semibold text-white"
          >
            <VisibilityOutlinedIcon sx={{ fontSize: 16 }} className="shrink-0" />
            <span className="truncate">View</span>
          </button>
          {isAdmin ? (
            <>
              <button
                type="button"
                onClick={onEdit}
                className="inline-flex h-9 min-w-0 items-center justify-center gap-1 rounded-lg border border-line bg-white px-2 text-[13px] font-semibold text-ink"
              >
                <ModeEditOutlineOutlinedIcon sx={{ fontSize: 16 }} className="shrink-0" />
                <span className="truncate">Edit</span>
              </button>
              <button
                type="button"
                onClick={onDelete}
                className="inline-flex h-9 min-w-0 items-center justify-center gap-1 rounded-lg border border-red-200 bg-white px-2 text-[13px] font-semibold text-error"
              >
                <DeleteOutlineOutlinedIcon sx={{ fontSize: 16 }} className="shrink-0" />
                <span className="truncate">Delete</span>
              </button>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
