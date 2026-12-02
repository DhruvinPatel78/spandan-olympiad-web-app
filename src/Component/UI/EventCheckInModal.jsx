import { useEffect, useMemo, useState } from "react";
import Checkbox from "@mui/material/Checkbox";
import { FormModal } from "./AppModal";
import Button from "./Button";
import { checkInEventTeams } from "../../util/eventApi";

const teamLabel = (team) => {
  if (!team) return "—";
  if (typeof team === "object") return team.teamName || "—";
  return String(team);
};

export default function EventCheckInModal({
  open,
  event,
  isAdmin = false,
  onClose,
  onSuccess,
}) {
  const [selectTeam1, setSelectTeam1] = useState(false);
  const [selectTeam2, setSelectTeam2] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const team1CheckedIn = Boolean(event?.isTeam1CheckedIn);
  const team2CheckedIn = Boolean(event?.isTeam2CheckedIn);

  useEffect(() => {
    if (!open || !event) return;
    setSelectTeam1(Boolean(event.isTeam1CheckedIn));
    setSelectTeam2(Boolean(event.isTeam2CheckedIn));
    setError("");
    setSubmitting(false);
  }, [open, event]);

  const canSubmit = useMemo(() => {
    if (isAdmin) {
      return (
        selectTeam1 !== team1CheckedIn || selectTeam2 !== team2CheckedIn
      );
    }
    return (
      (selectTeam1 && !team1CheckedIn) || (selectTeam2 && !team2CheckedIn)
    );
  }, [
    isAdmin,
    selectTeam1,
    selectTeam2,
    team1CheckedIn,
    team2CheckedIn,
  ]);

  const handleSubmit = async () => {
    if (!event?.id || !canSubmit) return;
    setSubmitting(true);
    setError("");
    try {
      const payload = isAdmin
        ? {
            checkInTeam1: selectTeam1,
            checkInTeam2: selectTeam2,
          }
        : {
            checkInTeam1: selectTeam1 && !team1CheckedIn,
            checkInTeam2: selectTeam2 && !team2CheckedIn,
          };

      const res = await checkInEventTeams(event.id, payload);
      onSuccess?.(res.data);
      onClose?.();
    } catch (err) {
      setError(err.response?.data?.message || "Could not check in teams.");
    } finally {
      setSubmitting(false);
    }
  };

  const team1Locked = !isAdmin && team1CheckedIn;
  const team2Locked = !isAdmin && team2CheckedIn;

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title={isAdmin ? "Update check-in" : "Check in teams"}
      maxWidth="480px"
      fullScreenOnMobile
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm text-ink-muted">
          Event:{" "}
          <span className="font-semibold text-ink">
            {event?.eventName || "—"}
          </span>
        </p>
        {!isAdmin ? (
          <p className="text-xs text-ink-muted">
            Once checked in, only an admin can change the status.
          </p>
        ) : null}

        {error ? <p className="text-sm text-error">{error}</p> : null}

        <div className="space-y-2">
          <label
            className={`flex items-center gap-3 rounded-xl border px-3 py-3 ${
              team1Locked
                ? "border-line bg-surface-muted text-ink-muted"
                : "border-line bg-white text-ink"
            }`}
          >
            <Checkbox
              checked={selectTeam1}
              disabled={team1Locked || submitting}
              onChange={(e) => setSelectTeam1(e.target.checked)}
              color="primary"
            />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">
                {teamLabel(event?.team1)}
              </span>
              <span className="block text-xs text-ink-muted">
                {team1Locked
                  ? "Already checked in"
                  : team1CheckedIn
                    ? "Team 1 · checked in"
                    : "Team 1"}
              </span>
            </span>
          </label>

          <label
            className={`flex items-center gap-3 rounded-xl border px-3 py-3 ${
              team2Locked
                ? "border-line bg-surface-muted text-ink-muted"
                : "border-line bg-white text-ink"
            }`}
          >
            <Checkbox
              checked={selectTeam2}
              disabled={team2Locked || submitting}
              onChange={(e) => setSelectTeam2(e.target.checked)}
              color="primary"
            />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">
                {teamLabel(event?.team2)}
              </span>
              <span className="block text-xs text-ink-muted">
                {team2Locked
                  ? "Already checked in"
                  : team2CheckedIn
                    ? "Team 2 · checked in"
                    : "Team 2"}
              </span>
            </span>
          </label>
        </div>

        <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit}
            loading={submitting}
          >
            {isAdmin ? "Update check-in" : "Check in"}
          </Button>
        </div>
      </div>
    </FormModal>
  );
}
