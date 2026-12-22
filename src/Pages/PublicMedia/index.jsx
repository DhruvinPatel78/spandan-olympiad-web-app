import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { PageShell } from "../../Component/layout";
import { LoadingSpinner, PageHeader } from "../../Component/UI";
import { getRegionLabel } from "../../util/locationOptions";
import { getPublicRegionTeams } from "../../util/regionMediaApi";
import toPascalCase from "../../util/toPascalCase";

export default function PublicMediaTeams() {
  const { token } = useParams();
  const [region, setRegion] = useState("");
  const [teams, setTeams] = useState([]);
  const [uploadEnabled, setUploadEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    getPublicRegionTeams(token)
      .then((res) => {
        if (cancelled) return;
        setRegion(res?.data?.region || "");
        setUploadEnabled(res?.data?.uploadEnabled !== false);
        setTeams(Array.isArray(res?.data?.teams) ? res.data.teams : []);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.response?.data?.message || "Could not load teams.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <PageShell>
      <PageHeader
        title={region ? getRegionLabel(region) : "Teams"}
        description={
          uploadEnabled
            ? "Select a team to upload player photos."
            : "Select a team to view player photos."
        }
      />
      {!loading && !uploadEnabled ? (
        <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-error">
          Photo upload is closed for this region. You can only view photos.
        </p>
      ) : null}
      {error ? <p className="mb-3 text-sm text-error">{error}</p> : null}
      {loading ? (
        <LoadingSpinner label="Loading teams..." />
      ) : teams.length ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {teams.map((team) => (
            <Link
              key={team.id}
              to={`/m/${token}/teams/${team.id}`}
              className="rounded-xl border border-line bg-white p-4 shadow-card transition hover:border-primary"
            >
              <p className="font-semibold text-primary">{team.teamName}</p>
              <p className="mt-1 text-sm text-ink-muted">
                {[team.sportName, toPascalCase(team.teamType)]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <p className="mt-2 text-xs text-ink-muted">
                {team.playerCount} {team.playerCount === 1 ? "player" : "players"}
              </p>
            </Link>
          ))}
        </div>
      ) : error ? null : (
        <p className="text-sm text-ink-muted">No teams found for this region.</p>
      )}
    </PageShell>
  );
}
