import PhoneOutlinedIcon from "@mui/icons-material/PhoneOutlined";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import BadgeOutlinedIcon from "@mui/icons-material/BadgeOutlined";
import BusinessOutlinedIcon from "@mui/icons-material/BusinessOutlined";
import SportsScoreOutlinedIcon from "@mui/icons-material/SportsScoreOutlined";
import HotelOutlinedIcon from "@mui/icons-material/HotelOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import ModeEditOutlineOutlinedIcon from "@mui/icons-material/ModeEditOutlineOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import { getCouncilLabel, getRegionLabel } from "../../util/locationOptions";
import { formatTShirtLabel } from "../../util/export/exportRecords";
import toPascalCase from "../../util/toPascalCase";
import SelectionCheckbox from "./SelectionCheckbox";

const initialsFromName = (name = "") => {
  const parts = String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
};

const MetaItem = ({ icon: Icon, children }) => (
  <span className="inline-flex max-w-full min-w-0 items-center gap-1">
    <Icon sx={{ fontSize: 14 }} className="shrink-0 text-ink-muted" />
    <span className="min-w-0 break-words">{children}</span>
  </span>
);

const Dot = () => <span className="text-ink-muted/70">·</span>;

const hasText = (value) => Boolean(String(value || "").trim());

/** Players + manager + coach + named caretakers. */
export const countTeamMembers = (team) => {
  const players = Array.isArray(team?.players) ? team.players.length : 0;
  const manager = hasText(team?.managerName || team?.contactPersonName) ? 1 : 0;
  const coach = hasText(team?.coachName) ? 1 : 0;
  const caretakers = (Array.isArray(team?.caretakers) ? team.caretakers : []).filter(
    (caretaker) => hasText(caretaker?.name),
  ).length;
  return players + manager + coach + caretakers;
};

export default function TeamMobileCard({
  team,
  isAdmin = false,
  selected = false,
  onToggleSelect,
  onView,
  onAccommodation,
  onEdit,
  onDelete,
  onPreviewPhoto,
}) {
  const teamName = team?.teamName || "Team";
  const photoUrl = team?.photo?.url || "";
  const typeLabel = team?.teamType ? toPascalCase(String(team.teamType)) : "—";
  const playerCount = Array.isArray(team?.players) ? team.players.length : 0;
  const memberCount = countTeamMembers(team);
  const selectable = typeof onToggleSelect === "function";

  return (
    <div
      className={`max-w-full min-w-0 overflow-hidden rounded-2xl border bg-white shadow-card ${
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
                awsId: team?.photo?.awsId || "",
                alt: teamName,
              });
            }}
            className={`h-full w-full overflow-hidden rounded-xl ${
              photoUrl ? "cursor-zoom-in" : "cursor-default"
            }`}
            aria-label={photoUrl ? "View team photo" : "No team photo"}
          >
            {photoUrl ? (
              <img
                src={photoUrl}
                alt={teamName}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-primary-soft">
                <span className="text-3xl font-bold tracking-wide text-primary">
                  {initialsFromName(teamName)}
                </span>
              </div>
            )}
          </button>
          {selectable ? (
            <SelectionCheckbox
              checked={selected}
              onChange={onToggleSelect}
              label={`Select ${teamName}`}
              className="absolute left-1.5 top-1.5 z-10 shadow-[0_1px_4px_rgba(31,18,36,0.28)]"
            />
          ) : null}
        </div>

        <div className="min-w-0 flex-1">
          <div className="min-w-0">
            <button
              type="button"
              onClick={onView}
              className="block max-w-full truncate text-left text-[17px] font-semibold leading-tight text-ink hover:text-primary hover:underline"
            >
              {teamName}
            </button>
            {team?.region ? (
              <span
                title={getRegionLabel(team.region)}
                className="mt-1 inline-block max-w-full truncate rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-semibold text-primary"
              >
                {team.region}
              </span>
            ) : null}
          </div>

          <div className="mt-1.5 flex min-w-0 items-center gap-1.5 text-[13px] text-ink-muted">
            <PhoneOutlinedIcon sx={{ fontSize: 15 }} className="shrink-0" />
            <span className="min-w-0 truncate">
              {[
                team?.managerName || team?.contactPersonName,
                team?.managerNumber || team?.contactPersonNumber,
              ]
                .filter((value) => value != null && String(value).trim())
                .join(" · ") || "—"}
            </span>
          </div>
          {team?.managerTShirtSize ? (
            <div className="mt-1 text-[12px] text-ink-muted">
              T-shirt {formatTShirtLabel(team.managerTShirtSize, team.managerTShirtQuantity)}
            </div>
          ) : null}
          {team?.coachName || team?.coachNumber ? (
            <div className="mt-1 text-[12px] text-ink-muted">
              Coach{" "}
              {[team?.coachName, team?.coachNumber]
                .filter((value) => value != null && String(value).trim())
                .join(" · ")}
              {team?.coachTShirtSize
                ? ` · ${formatTShirtLabel(team.coachTShirtSize, team.coachTShirtQuantity)}`
                : ""}
            </div>
          ) : null}

          <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink">
            <span className="inline-flex min-w-0 max-w-full items-center gap-1">
              <BadgeOutlinedIcon
                sx={{ fontSize: 15 }}
                className="shrink-0 text-ink-muted"
              />
              <span className="min-w-0 break-words">
                Cap{" "}
                <span className="font-semibold">{team?.captain || "—"}</span>
              </span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1">
              <GroupsOutlinedIcon
                sx={{ fontSize: 15 }}
                className="shrink-0 text-ink-muted"
              />
              <span>
                Players <span className="font-semibold">{playerCount}</span>
              </span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1">
              <GroupsOutlinedIcon
                sx={{ fontSize: 15 }}
                className="shrink-0 text-ink-muted"
              />
              <span>
                Members <span className="font-semibold">{memberCount}</span>
              </span>
            </span>
          </div>

          <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-[12px] text-ink-muted">
            <MetaItem icon={PersonOutlineOutlinedIcon}>{typeLabel}</MetaItem>
            {team?.sport?.sportName ? (
              <>
                <Dot />
                <MetaItem icon={SportsScoreOutlinedIcon}>
                  {team.sport.sportName}
                </MetaItem>
              </>
            ) : null}
            <Dot />
            <MetaItem icon={PlaceOutlinedIcon}>
              {getCouncilLabel(team?.council) || "—"}
            </MetaItem>
            <Dot />
            <MetaItem icon={BusinessOutlinedIcon}>
              {team?.sponsor || "—"}
            </MetaItem>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-line px-3 py-2.5">
        {onAccommodation ? (
          <button
            type="button"
            onClick={onAccommodation}
            className="inline-flex h-9 w-full min-w-0 items-center justify-center gap-1.5 rounded-lg border border-primary/40 bg-white px-2 text-[13px] font-semibold text-primary"
          >
            <HotelOutlinedIcon sx={{ fontSize: 16 }} className="shrink-0" />
            <span className="truncate">Accommodation</span>
          </button>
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
