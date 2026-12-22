import { formatTravelTime } from "../../util/travelUtils";

/** Arrival/departure table cell: date · time, mode · station, optional detail tag. */
export default function VisitorTravelCell({ date, time, mode, station, details }) {
  const timeLabel = formatTravelTime(time) || String(time || "").trim();
  const route = [mode, station].filter(Boolean).join(" · ");
  if (!date && !timeLabel && !route && !details) {
    return <span className="text-ink-muted">—</span>;
  }
  return (
    <div className="space-y-1">
      {date || timeLabel ? (
        <div className="whitespace-nowrap font-semibold text-ink">
          {date}
          {date && timeLabel ? (
            <span className="mx-1 text-ink-muted">·</span>
          ) : null}
          {timeLabel}
        </div>
      ) : null}
      {route ? (
        <div className="text-xs leading-snug text-ink-muted">{route}</div>
      ) : null}
      {details ? (
        <div className="inline-block max-w-full whitespace-pre-line rounded-md bg-primary-soft/60 px-1.5 py-0.5 text-[11px] font-medium leading-snug text-primary">
          {details}
        </div>
      ) : null}
    </div>
  );
}
