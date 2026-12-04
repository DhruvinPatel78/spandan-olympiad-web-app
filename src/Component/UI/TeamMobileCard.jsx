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
import toPascalCase from "../../util/toPascalCase";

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
  <span className="inline-flex items-center gap-1 whitespace-nowrap">
    <Icon sx={{ fontSize: 14 }} className="text-ink-muted" />
    <span>{children}</span>
  </span>
);

const Dot = () => <span className="text-ink-muted/70">·</span>;

export default function TeamMobileCard({
  team,
  isAdmin = false,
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

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
      <div className="flex gap-3 p-3">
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
          className={`relative h-[112px] w-[96px] shrink-0 overflow-hidden rounded-xl ${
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

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={onView}
              className="min-w-0 truncate text-left text-[17px] font-semibold leading-tight text-ink hover:text-primary hover:underline"
            >
              {teamName}
            </button>
            {team?.region ? (
              <span
                title={getRegionLabel(team.region)}
                className="max-w-[46%] shrink truncate rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-semibold text-primary"
              >
                {team.region}
              </span>
            ) : null}
          </div>

          <div className="mt-1.5 flex items-center gap-1.5 text-[13px] text-ink-muted">
            <PhoneOutlinedIcon sx={{ fontSize: 15 }} />
            <span>{team?.contactPersonNumber || "—"}</span>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink">
            <span className="inline-flex items-center gap-1">
              <BadgeOutlinedIcon
                sx={{ fontSize: 15 }}
                className="text-ink-muted"
              />
              <span>
                Cap{" "}
                <span className="font-semibold">{team?.captain || "—"}</span>
              </span>
            </span>
            <span className="inline-flex items-center gap-1">
              <GroupsOutlinedIcon
                sx={{ fontSize: 15 }}
                className="text-ink-muted"
              />
              <span>
                Players <span className="font-semibold">{playerCount}</span>
              </span>
            </span>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[12px] text-ink-muted">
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

      <div className="grid grid-cols-2 gap-2 border-t border-line px-3 py-2.5">
        <button
          type="button"
          onClick={onView}
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-2 text-[13px] font-semibold text-white"
        >
          <VisibilityOutlinedIcon sx={{ fontSize: 16 }} />
          View
        </button>
        {onAccommodation ? (
          <button
            type="button"
            onClick={onAccommodation}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-primary/40 bg-white px-2 text-[13px] font-semibold text-primary"
          >
            <HotelOutlinedIcon sx={{ fontSize: 16 }} />
            Accommodation
          </button>
        ) : null}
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
        ) : null}
      </div>
    </div>
  );
}
