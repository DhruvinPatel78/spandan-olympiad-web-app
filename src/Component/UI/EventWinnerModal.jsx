import { useEffect, useMemo, useState } from "react";
import { FormModal } from "./AppModal";
import Button from "./Button";
import CustomSelect from "./CustomSelect";
import { endEvent } from "../../util/eventApi";
import {
  idOf,
  isCricketSport,
  playerLabel,
  teamPlayers,
} from "../../util/cricketHelpers";

const teamLabel = (team) => {
  if (!team) return "—";
  if (typeof team === "object") return team.teamName || "—";
  return String(team);
};

const teamId = (team) =>
  team && typeof team === "object"
    ? String(team.id || team._id || "")
    : String(team || "");

const scoreOf = (value) => {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.trunc(n) : 0;
};

/**
 * Pick the winning team.
 * Default submits endEvent; pass onSelectWinner for set/custom flows.
 * Man of the Match: optional via showManOfTheMatch, required via requireManOfTheMatch.
 */
export default function EventWinnerModal({
  open,
  event,
  onClose,
  onSuccess,
  title = "Select winning team",
  subtitle,
  confirmText = "End event",
  scoreLabel = "Score",
  onSelectWinner,
  showManOfTheMatch = false,
  requireManOfTheMatch = false,
}) {
  const [winnerId, setWinnerId] = useState("");
  const [momId, setMomId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const momRequired =
    requireManOfTheMatch || (showManOfTheMatch && isCricketSport(event));
  const momVisible =
    (showManOfTheMatch || momRequired || isCricketSport(event)) &&
    !onSelectWinner;

  useEffect(() => {
    if (!open) return;
    setWinnerId("");
    setMomId("");
    setError("");
    setSubmitting(false);
  }, [open, event?.id, event?.team1Score, event?.team2Score]);

  const options = [
    {
      id: teamId(event?.team1),
      name: teamLabel(event?.team1),
      tag: "Team 1",
      score: scoreOf(event?.team1Score),
    },
    {
      id: teamId(event?.team2),
      name: teamLabel(event?.team2),
      tag: "Team 2",
      score: scoreOf(event?.team2Score),
    },
  ];

  const momOptions = useMemo(() => {
    if (!winnerId) return [];
    const winningTeam =
      teamId(event?.team1) === winnerId
        ? event?.team1
        : teamId(event?.team2) === winnerId
          ? event?.team2
          : null;
    return teamPlayers(winningTeam).map((p) => ({
      value: idOf(p),
      label: playerLabel(p),
    }));
  }, [event?.team1, event?.team2, winnerId]);

  const handleSubmit = async () => {
    if (!event?.id || !winnerId) return;
    if (momVisible && momRequired && !momId) {
      setError("Select Man of the Match.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      if (typeof onSelectWinner === "function") {
        await onSelectWinner(winnerId, { manOfTheMatch: momId || null });
      } else {
        const res = await endEvent(event.id, winnerId, {
          ...(momVisible && momId ? { manOfTheMatch: momId } : {}),
        });
        onSuccess?.(res.data);
      }
      onClose?.();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          (onSelectWinner
            ? "Could not save the winning team."
            : "Could not end the event."),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    if (submitting) return;
    onClose?.();
  };

  const canSubmit =
    Boolean(winnerId) &&
    (!momVisible || !momRequired || Boolean(momId));

  return (
    <FormModal
      open={Boolean(open)}
      onClose={handleClose}
      title={title}
      maxWidth="480px"
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm text-ink-muted">
          {subtitle || (
            <>
              Event:{" "}
              <span className="font-semibold text-ink">
                {event?.eventName || "—"}
              </span>
            </>
          )}
        </p>

        {error ? <p className="text-sm text-error">{error}</p> : null}

        <div className="space-y-2" role="radiogroup" aria-label="Winning team">
          {options.map((option) => {
            const selected = winnerId === option.id;
            return (
              <label
                key={option.tag}
                className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-3 transition-colors ${
                  selected
                    ? "border-primary bg-primary-soft"
                    : "border-line bg-white hover:border-primary/50"
                }`}
              >
                <input
                  type="radio"
                  name="winningTeam"
                  value={option.id}
                  checked={selected}
                  disabled={submitting}
                  onChange={() => {
                    setWinnerId(option.id);
                    setMomId("");
                  }}
                  className="h-4 w-4 shrink-0 accent-[#6b1a78]"
                />
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-sm font-semibold text-ink">
                    {option.name}
                  </span>
                  <span className="block text-xs text-ink-muted">
                    {option.tag}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-display text-2xl font-bold tabular-nums text-primary">
                    {option.score}
                  </span>
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                    {scoreLabel}
                  </span>
                </span>
              </label>
            );
          })}
        </div>

        {momVisible ? (
          <CustomSelect
            label={
              momRequired ? "Man of the Match" : "Man of the Match (optional)"
            }
            value={momId}
            onChange={(e) => setMomId(e.target.value)}
            options={momOptions}
            disabled={!winnerId}
            placeholder={
              !winnerId
                ? "Select winning team first"
                : momOptions.length
                  ? "Select"
                  : "No players on winning team"
            }
            required={momRequired}
          />
        ) : null}

        <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="secondary"
            onClick={handleClose}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            onClick={handleSubmit}
            disabled={!canSubmit}
            loading={submitting}
          >
            {confirmText}
          </Button>
        </div>
      </div>
    </FormModal>
  );
}
