import HotelOutlinedIcon from "@mui/icons-material/HotelOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import DirectionsOutlinedIcon from "@mui/icons-material/DirectionsOutlined";
import MapLinkButton from "../../Component/UI/MapLinkButton";
import { mapDirectionsUrl } from "../../util/mapLink";
import toPascalCase from "../../util/toPascalCase";
import { getRegionShortName } from "../../util/locationOptions";

export const genderLabel = (row) =>
  row?.gender ? toPascalCase(row.gender) : "N/A";

export const regionLabel = (row) =>
  getRegionShortName(row?.region) || row?.region || "—";

export const familyIdLabel = (row) => String(row?.familyId || "").trim() || "N/A";

export const stayInfo = (row) => {
  const stay = row?.accommodation || {};
  const assigned = Boolean(row?.hasAccommodation || stay.id);
  const locationName = String(stay.name || "").trim();
  const room = String(stay.accommodationNote || "").trim();
  const address = String(stay.address || "").trim();
  const mapLocation = String(stay.mapLocation || "").trim();
  return {
    assigned,
    locationName,
    room,
    address,
    mapLocation,
    directionsUrl: mapDirectionsUrl(mapLocation),
    pendingLocation: assigned && !locationName,
  };
};

export function TypeChip({ type, className = "" }) {
  return (
    <span
      className={`inline-flex max-w-full items-center rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold leading-snug text-primary ${className}`}
    >
      <span className="min-w-0 break-words">{type || "—"}</span>
    </span>
  );
}

export function AccommodationStay({ row, compact = false }) {
  const stay = stayInfo(row);

  if (!stay.assigned) {
    return (
      <span className="inline-flex items-center rounded-full bg-surface-muted px-2 py-0.5 text-xs font-medium text-ink-muted">
        Not assigned
      </span>
    );
  }

  if (stay.pendingLocation) {
    return (
      <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-warning">
        Location pending
      </span>
    );
  }

  const meta = [stay.room ? `Room ${stay.room}` : "", stay.address]
    .filter(Boolean)
    .join(" · ");

  if (compact) {
    return (
      <div className="flex min-w-0 items-start gap-2">
        <HotelOutlinedIcon
          sx={{ fontSize: 18 }}
          className="mt-0.5 shrink-0 text-primary"
        />
        <div className="min-w-0">
          <p className="font-semibold leading-snug text-ink">{stay.locationName}</p>
          {meta ? (
            <p className="mt-0.5 text-xs leading-snug text-ink-muted">{meta}</p>
          ) : null}
        </div>
        {stay.mapLocation ? (
          <div className="ml-auto shrink-0">
            <MapLinkButton mapLocation={stay.mapLocation} fallback="" />
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-primary-soft/60 px-3 py-2.5">
      <div className="flex items-start gap-2">
        <HotelOutlinedIcon
          sx={{ fontSize: 18 }}
          className="mt-0.5 shrink-0 text-primary"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
            Stay
          </p>
          <p className="mt-0.5 break-words text-sm font-semibold leading-snug text-ink">
            {stay.locationName}
          </p>
          {stay.room ? (
            <p className="mt-0.5 text-[13px] text-ink">Room {stay.room}</p>
          ) : null}
          {stay.address ? (
            <p className="mt-1 flex items-start gap-1 text-[13px] text-ink-muted">
              <PlaceOutlinedIcon sx={{ fontSize: 15 }} className="mt-px shrink-0" />
              <span className="min-w-0 break-words">{stay.address}</span>
            </p>
          ) : null}
        </div>
      </div>
      {stay.directionsUrl ? (
        <a
          href={stay.directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2.5 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-primary/30 bg-white px-3 text-[13px] font-semibold !text-primary"
        >
          <DirectionsOutlinedIcon sx={{ fontSize: 16 }} />
          Directions
        </a>
      ) : null}
    </div>
  );
}
