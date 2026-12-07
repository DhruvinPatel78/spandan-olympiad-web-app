import { ManOfTheMatchCard } from "../../../Component/UI";
import PlayerAvatar from "../../../Component/UI/PlayerAvatar";
import {
  ballShort,
  findPlayer,
  idOf,
  inningsSummary,
  playerLabel,
  teamPlayers,
} from "../../../util/cricketHelpers";

const teamName = (team) => {
  if (!team) return "—";
  if (typeof team === "object") return team.teamName || "—";
  return String(team);
};

const resolvePlayer = (event, playerId) =>
  findPlayer([event?.team1, event?.team2], playerId) ||
  teamPlayers(event?.team1)
    .concat(teamPlayers(event?.team2))
    .find((p) => idOf(p) === idOf(playerId));

const PlayerCell = ({ event, playerId, hint }) => {
  const player = resolvePlayer(event, playerId);
  return (
    <div className="flex min-w-0 items-center gap-2">
      <PlayerAvatar player={player} size={40} />
      <div className="min-w-0">
        <span className="font-medium text-ink">{playerLabel(player)}</span>
        {hint ? (
          <span className="ml-1 text-[11px] text-ink-muted">{hint}</span>
        ) : null}
      </div>
    </div>
  );
};

export default function PublicCricketScorecard({ event }) {
  const cricket = event?.cricket || {};
  const scorecards = Array.isArray(cricket.scorecards) ? cricket.scorecards : [];
  const live = cricket.live;
  const mom = typeof event?.manOfTheMatch === "object" ? event.manOfTheMatch : null;

  if (!scorecards.length && !mom) return null;

  return (
    <div className="mt-5 space-y-4 border-t border-primary/10 pt-4">
      {live ? (
        <div className="rounded-2xl border border-green-100 bg-green-50/50 px-3 py-2.5 text-sm">
          <p className="font-semibold text-green-800">
            Live · {live.runs}/{live.wickets} ({live.overs})
          </p>
          {live.thisOver?.length ? (
            <p className="mt-1 text-ink-muted">
              This over:{" "}
              <span className="font-semibold text-ink">
                {live.thisOver.map(ballShort).join(" · ")}
              </span>
            </p>
          ) : null}
        </div>
      ) : null}

      {mom ? <ManOfTheMatchCard player={mom} /> : null}

      {scorecards.map((card, index) => {
        const battingName =
          idOf(card.battingTeam) === idOf(event?.team1)
            ? teamName(event?.team1)
            : idOf(card.battingTeam) === idOf(event?.team2)
              ? teamName(event?.team2)
              : "Batting";
        return (
          <div
            key={`public-inn-${index}`}
            className="overflow-hidden rounded-2xl border border-line bg-white"
          >
            <div className="border-b border-line bg-primary-soft/35 px-3 py-2">
              <p className="text-sm font-bold text-ink">
                Innings {index + 1} · {battingName}
              </p>
              <p className="text-xs text-ink-muted">{inningsSummary(card)}</p>
            </div>

            <div className="overflow-x-auto px-3 py-2">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="text-[10px] uppercase tracking-wider text-ink-muted">
                    <th className="py-1 pr-2 font-semibold">Batter</th>
                    <th className="px-1.5 py-1 font-semibold">R</th>
                    <th className="px-1.5 py-1 font-semibold">B</th>
                    <th className="px-1.5 py-1 font-semibold">4</th>
                    <th className="px-1.5 py-1 font-semibold">6</th>
                    <th className="py-1 pl-1.5 font-semibold">SR</th>
                  </tr>
                </thead>
                <tbody>
                  {(card.batting || []).map((row) => (
                    <tr
                      key={`bat-${index}-${row.playerId}`}
                      className="border-t border-line/60"
                    >
                      <td className="py-1.5 pr-2">
                        <PlayerCell
                          event={event}
                          playerId={row.playerId}
                          hint={
                            row.out
                              ? `(${row.wicketType || "out"})`
                              : "(not out)"
                          }
                        />
                      </td>
                      <td className="px-1.5 tabular-nums font-semibold">
                        {row.runs}
                      </td>
                      <td className="px-1.5 tabular-nums text-ink-muted">
                        {row.balls}
                      </td>
                      <td className="px-1.5 tabular-nums text-ink-muted">
                        {row.fours}
                      </td>
                      <td className="px-1.5 tabular-nums text-ink-muted">
                        {row.sixes}
                      </td>
                      <td className="pl-1.5 tabular-nums text-ink-muted">
                        {row.strikeRate}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-1 text-[11px] text-ink-muted">
                Extras{" "}
                {(card.extras?.wides || 0) +
                  (card.extras?.noballs || 0) +
                  (card.extras?.byes || 0) +
                  (card.extras?.legbyes || 0) +
                  (card.extras?.penalty || 0)}{" "}
                (wd {card.extras?.wides || 0}, nb {card.extras?.noballs || 0}, b{" "}
                {card.extras?.byes || 0}, lb {card.extras?.legbyes || 0})
              </p>
            </div>

            <div className="overflow-x-auto border-t border-line px-3 py-2">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="text-[10px] uppercase tracking-wider text-ink-muted">
                    <th className="py-1 pr-2 font-semibold">Bowler</th>
                    <th className="px-1.5 py-1 font-semibold">O</th>
                    <th className="px-1.5 py-1 font-semibold">M</th>
                    <th className="px-1.5 py-1 font-semibold">R</th>
                    <th className="px-1.5 py-1 font-semibold">W</th>
                    <th className="py-1 pl-1.5 font-semibold">Econ</th>
                  </tr>
                </thead>
                <tbody>
                  {(card.bowling || []).map((row) => (
                    <tr
                      key={`bowl-${index}-${row.playerId}`}
                      className="border-t border-line/60"
                    >
                      <td className="py-1.5 pr-2">
                        <PlayerCell event={event} playerId={row.playerId} />
                      </td>
                      <td className="px-1.5 tabular-nums">{row.overs}</td>
                      <td className="px-1.5 tabular-nums text-ink-muted">
                        {row.maidens}
                      </td>
                      <td className="px-1.5 tabular-nums">{row.runs}</td>
                      <td className="px-1.5 tabular-nums font-semibold">
                        {row.wickets}
                      </td>
                      <td className="pl-1.5 tabular-nums text-ink-muted">
                        {row.economy}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
    </div>
  );
}
