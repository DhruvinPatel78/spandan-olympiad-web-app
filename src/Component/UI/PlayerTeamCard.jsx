import SportsSoccerOutlinedIcon from "@mui/icons-material/SportsSoccerOutlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import { getRegionLabel } from "../../util/locationOptions";
import toPascalCase from "../../util/toPascalCase";

const initialsFromName = (name = "") =>
  String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("") || "?";

const MetaChip = ({ icon: Icon, children }) => {
  if (!children || children === "—") return null;
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-md bg-surface-muted px-2 py-1 text-[11px] font-medium text-ink">
      <Icon sx={{ fontSize: 14 }} className="shrink-0 text-ink-muted" />
      <span className="truncate">{children}</span>
    </span>
  );
};

/** Compact linked-team row used in player detail “Teams” tabs. */
export default function PlayerTeamCard({ team, onPreviewPhoto }) {
  const teamName = team?.teamName || "Team";
  const photoUrl = team?.photo?.url || "";
  const typeLabel = toPascalCase(team?.teamType) || "";
  const sportLabel = String(team?.sportName || "").trim();
  const regionLabel = getRegionLabel(team?.region) || team?.region || "";

  return (
    <div className="flex overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition hover:border-primary/40">
      <button
        type="button"
        disabled={!photoUrl || !onPreviewPhoto}
        onClick={() => {
          if (!photoUrl || !onPreviewPhoto) return;
          onPreviewPhoto({
            url: photoUrl,
            awsId: team?.photo?.awsId || "",
            alt: teamName,
          });
        }}
        className={`relative w-[92px] shrink-0 self-stretch overflow-hidden sm:w-[104px] ${
          photoUrl && onPreviewPhoto ? "cursor-zoom-in" : "cursor-default"
        }`}
        aria-label={photoUrl ? "View team photo full screen" : "No team photo"}
      >
        {photoUrl ? (
          <img
            src={photoUrl}
            alt={teamName}
            className="h-full min-h-[96px] w-full object-cover"
          />
        ) : (
          <div className="flex h-full min-h-[96px] w-full items-center justify-center bg-primary-soft">
            <span className="text-2xl font-bold tracking-wide text-primary">
              {initialsFromName(teamName)}
            </span>
          </div>
        )}
      </button>

      <div className="flex min-w-0 flex-1 flex-col justify-center gap-2 p-3 pr-3.5">
        <h3 className="min-w-0 truncate text-[15px] font-semibold leading-snug text-ink">
          {teamName}
        </h3>

        <div className="flex flex-wrap items-center gap-1.5">
          <MetaChip icon={GroupsOutlinedIcon}>{typeLabel}</MetaChip>
          <MetaChip icon={SportsSoccerOutlinedIcon}>{sportLabel}</MetaChip>
        </div>

        {regionLabel ? (
          <p
            title={regionLabel}
            className="flex min-w-0 items-center gap-1 text-[11px] text-ink-muted"
          >
            <PlaceOutlinedIcon sx={{ fontSize: 13 }} className="shrink-0" />
            <span className="truncate">{regionLabel}</span>
          </p>
        ) : null}
      </div>
    </div>
  );
}
