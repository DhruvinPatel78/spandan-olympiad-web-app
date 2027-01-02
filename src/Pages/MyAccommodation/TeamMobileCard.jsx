import { Link } from "react-router-dom";
import { regionLabel } from "./stayDetails";
import PhotoIfAvailable from "./PhotoIfAvailable";

const initialsFromName = (name = "") => {
  const parts = String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "T";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
};

export default function PublicTeamMobileCard({ team }) {
  const teamName = team?.teamName || "Team";
  const logo = team?.logo || "";
  const memberCount = Number(team?.memberCount) || 0;

  return (
    <Link
      to={`/my-accommodation/teams/${team.id}`}
      className="block overflow-hidden rounded-2xl border border-line bg-white shadow-card transition hover:border-primary"
    >
      <div className="flex items-center gap-3 p-4">
        <div className="h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl bg-primary-soft">
          <PhotoIfAvailable
            src={logo}
            alt={teamName}
            className="h-full w-full object-cover"
            fallback={
              <div className="flex h-full w-full items-center justify-center">
                <span className="text-xl font-bold text-primary">
                  {initialsFromName(teamName)}
                </span>
              </div>
            }
          />
        </div>
        <div className="min-w-0">
          <h2 className="break-words text-[16px] font-semibold leading-snug text-ink">
            {teamName}
          </h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[12px] font-semibold text-ink">
              {regionLabel(team)}
            </span>
            <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[12px] font-semibold text-primary">
              {memberCount} {memberCount === 1 ? "member" : "members"}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
