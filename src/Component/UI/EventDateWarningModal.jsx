import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import AppModal from "./AppModal";
import Button from "./Button";

const formatDay = (value) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

/** Shown when someone tries to check in teams on a day other than the event date. */
export default function EventDateWarningModal({
  open,
  event,
  canEdit = false,
  onClose,
  onEditDate,
}) {
  return (
    <AppModal open={Boolean(open)} onClose={onClose}>
      <div className="p-4 sm:p-5">
        <div className="flex flex-col items-center gap-3 text-center">
          <WarningAmberRoundedIcon className="text-amber-600" sx={{ fontSize: 36 }} />
          <span className="break-words text-xl font-semibold text-primary">
            Event is not today
          </span>
          <p className="break-words text-sm text-ink-muted">
            Teams can only be checked in on the day of the event.
          </p>
          <div className="w-full rounded-xl bg-surface-muted px-3 py-2.5 text-left text-sm">
            <p className="break-words font-semibold text-ink">
              {event?.eventName || "Event"}
            </p>
            <p className="mt-1 text-ink-muted">
              Event date:{" "}
              <span className="font-semibold text-ink">
                {formatDay(event?.eventStartDateTime)}
              </span>
            </p>
            <p className="text-ink-muted">
              Today:{" "}
              <span className="font-semibold text-ink">{formatDay(new Date())}</span>
            </p>
          </div>
          <p className="text-sm text-ink-muted">
            {canEdit
              ? "Update the event date to today to check in teams."
              : "Ask an admin to update the event date."}
          </p>
        </div>
        <div className="mt-6 flex flex-col-reverse justify-center gap-3 md:flex-row">
          <Button variant="secondary" className="w-full" onClick={onClose}>
            Close
          </Button>
          {canEdit ? (
            <Button className="w-full" onClick={onEditDate}>
              Update event date
            </Button>
          ) : null}
        </div>
      </div>
    </AppModal>
  );
}
