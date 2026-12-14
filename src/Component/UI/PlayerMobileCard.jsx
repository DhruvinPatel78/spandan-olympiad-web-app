import PhoneOutlinedIcon from "@mui/icons-material/PhoneOutlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import TagOutlinedIcon from "@mui/icons-material/TagOutlined";
import CakeOutlinedIcon from "@mui/icons-material/CakeOutlined";
import CheckroomOutlinedIcon from "@mui/icons-material/CheckroomOutlined";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import ModeEditOutlineOutlinedIcon from "@mui/icons-material/ModeEditOutlineOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import { getCouncilLabel, getRegionLabel } from "../../util/locationOptions";
import { formatTShirtLabel } from "../../util/export/exportRecords";
import { formatDisplayDate } from "../../util/formatDate";
import { playerFullName } from "../../util/teamCaptain";
import toPascalCase from "../../util/toPascalCase";
import SelectionCheckbox from "./SelectionCheckbox";

const initialsFromName = (firstName = "", lastName = "") => {
  const first = String(firstName).trim().charAt(0);
  const last = String(lastName).trim().charAt(0);
  const value = `${first}${last}`.toUpperCase();
  return value || "?";
};

const MetaItem = ({ icon: Icon, children }) => (
  <span className="inline-flex items-center gap-1 whitespace-nowrap">
    <Icon sx={{ fontSize: 14 }} className="text-ink-muted" />
    <span>{children}</span>
  </span>
);

const Dot = () => <span className="text-ink-muted/70">·</span>;

export default function PlayerMobileCard({
  player,
  isAdmin = false,
  selected = false,
  onToggleSelect,
  onView,
  onEdit,
  onDelete,
  onPreviewPhoto,
}) {
  const fullName = playerFullName(player) || "Player";
  const photoUrl = player?.photo?.url || "";
  const genderLabel = player?.gender
    ? toPascalCase(String(player.gender))
    : "—";
  const councilLabel = getCouncilLabel(player?.council) || "—";
  const selectable = typeof onToggleSelect === "function";

  return (
    <div
      className={`overflow-hidden rounded-2xl border bg-white shadow-card ${
        selected ? "border-primary ring-2 ring-primary/15" : "border-line"
      }`}
    >
      <div className="flex gap-3 p-3">
        <div className="relative h-[112px] w-[96px] shrink-0 self-start">
          <button
            type="button"
            disabled={!photoUrl}
            onClick={() => {
              if (!photoUrl) return;
              onPreviewPhoto?.({
                url: photoUrl,
                awsId: player?.photo?.awsId || "",
                alt: fullName,
              });
            }}
            className={`h-full w-full overflow-hidden rounded-xl ${
              photoUrl ? "cursor-zoom-in" : "cursor-default"
            }`}
            aria-label={photoUrl ? "View player photo" : "No player photo"}
          >
            {photoUrl ? (
              <img
                src={photoUrl}
                alt={fullName}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-primary-soft">
                <span className="text-3xl font-bold tracking-wide text-primary">
                  {initialsFromName(player?.firstName, player?.lastName)}
                </span>
              </div>
            )}
          </button>
          {selectable ? (
            <SelectionCheckbox
              checked={selected}
              onChange={onToggleSelect}
              label={`Select ${fullName}`}
              className="absolute left-1.5 top-1.5 z-10 shadow-[0_1px_4px_rgba(31,18,36,0.28)]"
            />
          ) : null}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={onView}
              className="min-w-0 text-left text-[15px] font-semibold leading-tight text-ink hover:text-primary hover:underline"
            >
              <span className="line-clamp-2 break-words">{fullName}</span>
            </button>
            {player?.region ? (
              <span
                title={getRegionLabel(player.region)}
                className="mt-0.5 shrink-0 rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold leading-none text-primary"
              >
                {player.region}
              </span>
            ) : null}
          </div>

          <div className="mt-1.5 flex items-center gap-1.5 text-[13px] text-ink-muted">
            <PhoneOutlinedIcon sx={{ fontSize: 15 }} />
            <span className="truncate">{player?.mobile || "—"}</span>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-ink">
            <span className="inline-flex items-center gap-1">
              <GroupsOutlinedIcon sx={{ fontSize: 15 }} className="text-ink-muted" />
              <span>
                Fam <span className="font-semibold">{player?.familyId || "—"}</span>
              </span>
            </span>
            <span className="inline-flex items-center gap-1">
              <TagOutlinedIcon sx={{ fontSize: 15 }} className="text-ink-muted" />
              <span>
                YSK <span className="font-semibold">{player?.yskNo || "—"}</span>
              </span>
            </span>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[12px] text-ink-muted">
            <MetaItem icon={CakeOutlinedIcon}>
              {formatDisplayDate(player?.dateOfBirth) || "—"}
            </MetaItem>
            <Dot />
            <MetaItem icon={CheckroomOutlinedIcon}>
              {formatTShirtLabel(player?.tShirtSize, player?.tShirtQuantity)}
            </MetaItem>
            <Dot />
            <MetaItem icon={PersonOutlineOutlinedIcon}>{genderLabel}</MetaItem>
          </div>

          <div className="mt-1 flex items-center gap-1 text-[12px] text-ink-muted">
            <PlaceOutlinedIcon sx={{ fontSize: 14 }} className="shrink-0" />
            <span className="min-w-0 truncate">{councilLabel}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 border-t border-line px-3 py-2.5">
        <button
          type="button"
          onClick={onView}
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-2 text-[13px] font-semibold text-white"
        >
          <VisibilityOutlinedIcon sx={{ fontSize: 16 }} />
          View
        </button>
        {isAdmin ? (
          <>
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line bg-white px-2 text-[13px] font-semibold text-ink"
            >
              <ModeEditOutlineOutlinedIcon sx={{ fontSize: 16 }} />
              Edit
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-2 text-[13px] font-semibold text-error"
            >
              <DeleteOutlineOutlinedIcon sx={{ fontSize: 16 }} />
              Delete
            </button>
          </>
        ) : (
          <div className="col-span-2" />
        )}
      </div>
    </div>
  );
}
