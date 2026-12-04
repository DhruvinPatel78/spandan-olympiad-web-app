import { useEffect, useMemo, useState } from "react";
import Checkbox from "@mui/material/Checkbox";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import { FormModal } from "./AppModal";
import Button from "./Button";
import { checkInEventTeams } from "../../util/eventApi";

const teamLabel = (team) => {
  if (!team) return "—";
  if (typeof team === "object") return team.teamName || "—";
  return String(team);
};

const CheckedInPill = ({ checkedIn }) => (
  <span
    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
      checkedIn ? "bg-green-50 text-green-700" : "bg-gray-100 text-ink-muted"
    }`}
  >
    {checkedIn ? (
      <CheckCircleIcon sx={{ fontSize: 13 }} />
    ) : (
      <RadioButtonUncheckedIcon sx={{ fontSize: 13 }} />
    )}
    {checkedIn ? "Checked in" : "Pending"}
  </span>
);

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
  const checkedInCount = (team1CheckedIn ? 1 : 0) + (team2CheckedIn ? 1 : 0);
  const summaryText =
    checkedInCount === 2
      ? "Both teams checked in"
      : checkedInCount === 1
        ? "1 of 2 teams checked in"
        : "No teams checked in yet";
  const summaryTone =
    checkedInCount === 2
      ? "border-green-200 bg-green-50 text-green-800"
      : checkedInCount === 1
        ? "border-amber-200 bg-amber-50 text-amber-800"
        : "border-line bg-surface-muted text-ink-muted";

  useEffect(() => {
    if (!open || !event) return;
    setSelectTeam1(Boolean(event.isTeam1CheckedIn));
    setSelectTeam2(Boolean(event.isTeam2CheckedIn));
    setError("");
    setSubmitting(false);
  }, [open, event]);

  // Once the event has started (or ended), check-in can no longer change.
  const locked = Boolean(event?.eventStarted || event?.eventEnd);

  const canSubmit = useMemo(() => {
    if (locked) return false;
    if (isAdmin) {
      return (
        selectTeam1 !== team1CheckedIn || selectTeam2 !== team2CheckedIn
      );
    }
    return (
      (selectTeam1 && !team1CheckedIn) || (selectTeam2 && !team2CheckedIn)
    );
  }, [
    locked,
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

  const team1Locked = locked || (!isAdmin && team1CheckedIn);
  const team2Locked = locked || (!isAdmin && team2CheckedIn);

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title={isAdmin ? "Update check-in" : "Check in teams"}
      maxWidth="480px"
      contentClassName="pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm text-ink-muted">
          Event:{" "}
          <span className="font-semibold text-ink">
            {event?.eventName || "—"}
          </span>
        </p>
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm font-semibold ${summaryTone}`}
          role="status"
        >
          <span>{summaryText}</span>
          <span className="text-xs font-bold tabular-nums">{checkedInCount}/2</span>
        </div>
        {locked ? (
          <p className="rounded-xl border border-line bg-surface-muted px-3 py-2 text-xs text-ink-muted">
            The event has started, so check-in can no longer be changed.
          </p>
        ) : null}
        {!isAdmin && !locked ? (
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
            <CheckedInPill checkedIn={team1CheckedIn} />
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
            <CheckedInPill checkedIn={team2CheckedIn} />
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
