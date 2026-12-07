import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import AccessTimeOutlinedIcon from "@mui/icons-material/AccessTimeOutlined";
import SportsScoreOutlinedIcon from "@mui/icons-material/SportsScoreOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import HowToRegOutlinedIcon from "@mui/icons-material/HowToRegOutlined";
import PlayCircleOutlinedIcon from "@mui/icons-material/PlayCircleOutlined";
import StopCircleOutlinedIcon from "@mui/icons-material/StopCircleOutlined";
import ModeEditOutlineOutlinedIcon from "@mui/icons-material/ModeEditOutlineOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import toPascalCase from "../../util/toPascalCase";
import SelectionCheckbox from "./SelectionCheckbox";

const STATUS_STYLES = {
  Scheduled: "bg-primary-soft text-primary",
  Started: "bg-green-50 text-green-700",
  Ended: "bg-gray-100 text-gray-600",
};

const scoreValue = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? String(n) : "0";
};

const teamName = (team) => {
  if (!team) return "—";
  if (typeof team === "object") return team.teamName || "—";
  return String(team);
};

const teamId = (team) =>
  team && typeof team === "object"
    ? String(team.id || team._id || "")
    : String(team || "");

const parseDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const formatDay = (date) =>
  date
    ? date.toLocaleDateString(undefined, {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";

// Always 12-hour with AM/PM, whatever the device locale is set to.
const formatTime = (date) =>
  date
    ? date
        .toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
        })
        // Some browsers put a narrow no-break space before AM/PM; use a normal space.
        .replace(/[\u00a0\u202f]/g, " ")
    : "—";

const MetaItem = ({ icon: Icon, children }) => (
  <span className="inline-flex min-w-0 items-center gap-1">
    <Icon sx={{ fontSize: 14 }} className="shrink-0 text-ink-muted" />
    <span className="truncate">{children}</span>
  </span>
);

const TeamRow = ({ name, checkedIn, winner = false }) => (
  <div className="min-w-0">
    <p className="break-words text-[15px] font-semibold leading-snug text-ink">
      {name}
      {winner ? (
        <EmojiEventsIcon
          titleAccess="Winner"
          sx={{ fontSize: 17, ml: 0.5, verticalAlign: "-3px" }}
          className="text-amber-500"
        />
      ) : null}
    </p>
    <p
      className={`mt-0.5 inline-flex items-center gap-0.5 text-[11px] font-medium ${
        checkedIn ? "text-green-700" : "text-ink-muted"
      }`}
    >
      {checkedIn ? <CheckCircleIcon sx={{ fontSize: 13 }} /> : null}
      {checkedIn ? "Checked in" : "Not checked in"}
    </p>
  </div>
);

const actionBase =
  "inline-flex h-9 min-w-0 items-center justify-center gap-1 rounded-lg px-1.5 text-[12.5px] font-semibold";

export default function EventMobileCard({
  event,
  isAdmin = false,
  selected = false,
  onToggleSelect,
  onView,
  onCheckIn,
  onStart,
  onEnd,
  onScore,
  onEdit,
  onDelete,
}) {
  const status = event?.eventEnd
    ? "Ended"
    : event?.eventStarted
      ? "Started"
      : "Scheduled";
  const start = parseDate(event?.eventStartDateTime);
  const sportName =
    typeof event?.sport === "object" ? event.sport?.sportName : event?.sport;
  const winnerId = event?.eventEnd ? teamId(event?.winningTeam) : "";
  const isWinner = (team) => Boolean(winnerId) && teamId(team) === winnerId;
  const showScore = Boolean(event?.eventStarted || event?.eventEnd);

  const actionCount =
    (onCheckIn ? 1 : 0) + (onScore ? 1 : 0) + (isAdmin ? 2 : 0);
  const hasLifecycle = Boolean(onStart || onEnd);
  const selectable = typeof onToggleSelect === "function";
  const eventName = event?.eventName || "Event";
  const clickable = typeof onView === "function";
  return (
    <div
      role={clickable ? "button" : undefined}
      tabIndex={clickable ? 0 : undefined}
      onClick={clickable ? onView : undefined}
      onKeyDown={
        clickable
          ? (e) => {
              if (e.target !== e.currentTarget) return;
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onView?.();
              }
            }
          : undefined
      }
      aria-label={clickable ? `View ${eventName}` : undefined}
      className={`max-w-full min-w-0 overflow-hidden rounded-2xl border bg-white shadow-card ${
        clickable
          ? "cursor-pointer transition-colors active:bg-primary-soft/40"
          : ""
      } ${selected ? "border-primary ring-2 ring-primary/15" : "border-line"}`}
    >
      <div className="p-3">
        <div className="flex items-start gap-2">
          {selectable ? (
            <div className="pt-0.5" onClick={(e) => e.stopPropagation()}>
              <SelectionCheckbox
                checked={selected}
                onChange={onToggleSelect}
                label={`Select ${eventName}`}
              />
            </div>
          ) : null}
          <h3 className="min-w-0 flex-1 break-words text-left text-[17px] font-semibold leading-tight text-ink">
            {eventName}
          </h3>
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_STYLES[status]}`}
          >
            {status}
          </span>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-ink">
          <span className="inline-flex items-center gap-1.5">
            <CalendarMonthOutlinedIcon
              sx={{ fontSize: 16 }}
              className="text-ink-muted"
            />
            {formatDay(start)}
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <AccessTimeOutlinedIcon
              sx={{ fontSize: 16 }}
              className="text-ink-muted"
            />
            {formatTime(start)}
          </span>
        </div>

        <div className="mt-3 flex flex-col gap-2 rounded-xl bg-surface-muted px-3 py-2.5">
          <TeamRow
            name={teamName(event?.team1)}
            checkedIn={Boolean(event?.isTeam1CheckedIn)}
            winner={isWinner(event?.team1)}
          />
          <div className="flex items-center gap-2" aria-hidden="true">
            <span className="h-px flex-1 bg-line" />
            {showScore ? (
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[13px] font-bold tabular-nums text-primary shadow-sm">
                {scoreValue(event?.team1Score)} – {scoreValue(event?.team2Score)}
              </span>
            ) : (
              <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold tracking-wider text-primary shadow-sm">
                VS
              </span>
            )}
            <span className="h-px flex-1 bg-line" />
          </div>
          <TeamRow
            name={teamName(event?.team2)}
            checkedIn={Boolean(event?.isTeam2CheckedIn)}
            winner={isWinner(event?.team2)}
          />
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-ink-muted">
          <MetaItem icon={SportsScoreOutlinedIcon}>{sportName || "—"}</MetaItem>
          <MetaItem icon={PersonOutlineOutlinedIcon}>
            {toPascalCase(event?.eventType) || "—"}
          </MetaItem>
          <MetaItem icon={PlaceOutlinedIcon}>{event?.eventGround || "—"}</MetaItem>
        </div>
      </div>

      {actionCount > 0 || hasLifecycle ? (
        <div
          className="flex flex-col gap-2 border-t border-line px-3 py-2.5"
          onClick={(e) => e.stopPropagation()}
        >
          {hasLifecycle ? (
            <div className="grid grid-cols-1 gap-2">
              {onStart ? (
                <button
                  type="button"
                  onClick={onStart}
                  className={`${actionBase} bg-green-700 text-white`}
                >
                  <PlayCircleOutlinedIcon sx={{ fontSize: 17 }} />
                  Start event
                </button>
              ) : null}
              {onEnd ? (
                <button
                  type="button"
                  onClick={onEnd}
                  className={`${actionBase} border border-red-300 bg-white text-error`}
                >
                  <StopCircleOutlinedIcon sx={{ fontSize: 17 }} />
                  End event
                </button>
              ) : null}
            </div>
          ) : null}
          {actionCount > 0 ? (
            <div
              className="grid gap-2"
              style={{
                gridTemplateColumns: `repeat(${actionCount}, minmax(0, 1fr))`,
              }}
            >
              {onCheckIn ? (
                <button
                  type="button"
                  onClick={onCheckIn}
                  className={`${actionBase} border border-primary/40 bg-white text-primary`}
                >
                  <HowToRegOutlinedIcon sx={{ fontSize: 16 }} />
                  Check-in
                </button>
              ) : null}
              {onScore ? (
                <button
                  type="button"
                  onClick={onScore}
                  className={`${actionBase} border border-primary/40 bg-white text-primary`}
                >
                  <SportsScoreOutlinedIcon sx={{ fontSize: 16 }} />
                  Score
                </button>
              ) : null}
              {isAdmin ? (
                <>
                  <button
                    type="button"
                    onClick={onEdit}
                    className={`${actionBase} border border-line bg-white text-ink`}
                  >
                    <ModeEditOutlineOutlinedIcon sx={{ fontSize: 16 }} />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={onDelete}
                    className={`${actionBase} border border-red-200 bg-white text-error`}
                  >
                    <DeleteOutlineOutlinedIcon sx={{ fontSize: 16 }} />
                    Delete
                  </button>
                </>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
