import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { PageShell } from "../../Component/layout";
import { LoadingSpinner, PageHeader } from "../../Component/UI";
import { getPublicAccommodationTeam } from "../../util/publicAccommodationApi";
import { regionLabel } from "./stayDetails";
import PhotoIfAvailable from "./PhotoIfAvailable";
import TeamMemberCard from "./TeamMemberCard";

const MEMBER_GROUPS = [
  { kind: "player", title: "Players" },
  { kind: "manager", title: "Manager" },
  { kind: "coach", title: "Coach" },
  { kind: "caretaker", title: "Caretakers" },
];

const initialsFromName = (name = "") => {
  const parts = String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "T";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
};

export default function MyAccommodationTeamDetail() {
  const { teamId } = useParams();
  const navigate = useNavigate();
  const [team, setTeam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    getPublicAccommodationTeam(teamId)
      .then((res) => {
        if (!cancelled) setTeam(res?.data || null);
      })
      .catch((err) => {
        if (!cancelled) {
          setTeam(null);
          setError(err.response?.data?.message || "Could not load team.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [teamId]);

  const groups = useMemo(() => {
    const members = Array.isArray(team?.members) ? team.members : [];
    return MEMBER_GROUPS.map((group) => ({
      ...group,
      members: members.filter((member) => member.kind === group.kind),
    })).filter((group) => group.members.length);
  }, [team]);

  const teamName = team?.teamName || "Team";
  const logo = team?.logo || "";

  return (
    <PageShell>
      <PageHeader
        title={loading ? "Team" : teamName}
        description={team ? regionLabel(team) : "Team stay details"}
        onBack={() => navigate("/my-accommodation/teams")}
        backLabel="Teams"
        leading={
          !loading && team ? (
            <div className="h-14 w-14 overflow-hidden rounded-xl bg-primary-soft md:h-16 md:w-16">
              <PhotoIfAvailable
                src={logo}
                alt={teamName}
                className="h-full w-full object-cover"
                fallback={
                  <div className="flex h-full w-full items-center justify-center">
                    <span className="text-lg font-bold text-primary">
                      {initialsFromName(teamName)}
                    </span>
                  </div>
                }
              />
            </div>
          ) : null
        }
      />

      {error ? <p className="mb-3 text-sm text-error">{error}</p> : null}
      {loading ? (
        <LoadingSpinner label="Loading team..." />
      ) : team ? (
        <div className="flex flex-col gap-6">
          {groups.map((group) => (
            <section key={group.kind}>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">
                {group.title}
              </h2>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {group.members.map((member) => (
                  <TeamMemberCard key={member.id} member={member} />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : error ? null : (
        <p className="text-sm text-ink-muted">Team not found.</p>
      )}
    </PageShell>
  );
}
