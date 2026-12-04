import { useEffect, useState } from "react";
import EmojiEventsOutlinedIcon from "@mui/icons-material/EmojiEventsOutlined";
import { FormModal } from "./AppModal";
import Button from "./Button";
import { endEvent } from "../../util/eventApi";

const teamLabel = (team) => {
  if (!team) return "—";
  if (typeof team === "object") return team.teamName || "—";
  return String(team);
};

const teamId = (team) =>
  team && typeof team === "object"
    ? String(team.id || team._id || "")
    : String(team || "");

/** Pick the winning team and end the event. */
export default function EventWinnerModal({ open, event, onClose, onSuccess }) {
  const [winnerId, setWinnerId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setWinnerId("");
    setError("");
    setSubmitting(false);
  }, [open, event?.id]);

  const options = [
    { id: teamId(event?.team1), name: teamLabel(event?.team1), tag: "Team 1" },
    { id: teamId(event?.team2), name: teamLabel(event?.team2), tag: "Team 2" },
  ];

  const handleSubmit = async () => {
    if (!event?.id || !winnerId) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await endEvent(event.id, winnerId);
      onSuccess?.(res.data);
      onClose?.();
    } catch (err) {
      setError(err.response?.data?.message || "Could not end the event.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    if (submitting) return;
    onClose?.();
  };

  return (
    <FormModal
      open={Boolean(open)}
      onClose={handleClose}
      title="Select winning team"
      maxWidth="480px"
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm text-ink-muted">
          Event:{" "}
          <span className="font-semibold text-ink">
            {event?.eventName || "—"}
          </span>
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
                  onChange={() => setWinnerId(option.id)}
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
                {selected ? (
                  <EmojiEventsOutlinedIcon
                    sx={{ fontSize: 20 }}
                    className="shrink-0 text-amber-600"
                  />
                ) : null}
              </label>
            );
          })}
        </div>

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
            disabled={!winnerId}
            loading={submitting}
          >
            End event
          </Button>
        </div>
      </div>
    </FormModal>
  );
}
