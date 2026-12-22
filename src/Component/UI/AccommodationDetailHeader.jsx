import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";
import DirectionsOutlinedIcon from "@mui/icons-material/DirectionsOutlined";
import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";
import { VisitorPhoneLink } from "./VisitorMobileCard";
import { mapDirectionsUrl } from "../../util/mapLink";

const text = (value) => String(value ?? "").trim();

/** Address, contact, directions, and active region filter for an accommodation view. */
export default function AccommodationDetailHeader({ accommodation, regions = [] }) {
  if (!accommodation) return null;
  const address = text(accommodation.address);
  const contactName = text(accommodation.contactPersonName);
  const contactNumber = text(accommodation.contactPersonNumber);
  const directionsUrl = mapDirectionsUrl(accommodation.mapLocation);

  return (
    <div className="grid min-w-0 gap-2">
      <div className="grid min-w-0 gap-2 sm:grid-cols-2">
        <div className="flex min-w-0 items-start gap-2.5 rounded-xl border border-line px-3 py-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
            <PlaceOutlinedIcon sx={{ fontSize: 17 }} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold text-ink-muted">Address</div>
            <div className="whitespace-pre-line break-words text-sm font-semibold text-ink">
              {address || "—"}
            </div>
          </div>
          {directionsUrl ? (
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 shrink-0 items-center gap-1 self-center rounded-lg bg-primary px-2.5 text-[12px] font-semibold !text-white"
            >
              <DirectionsOutlinedIcon sx={{ fontSize: 15 }} />
              Directions
            </a>
          ) : null}
        </div>

        <div className="flex min-w-0 items-center gap-2.5 rounded-xl border border-line px-3 py-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
            <PersonOutlineOutlinedIcon sx={{ fontSize: 17 }} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold text-ink-muted">Contact person</div>
            {contactName || contactNumber ? (
              <div className="break-words text-sm text-ink">
                <span className="font-semibold">{contactName || contactNumber}</span>
                {contactName && contactNumber ? (
                  <span className="text-ink-muted"> · {contactNumber}</span>
                ) : null}
              </div>
            ) : (
              <div className="text-sm text-ink-muted">Not added</div>
            )}
          </div>
          <VisitorPhoneLink number={contactNumber} name={contactName || "contact person"} />
        </div>
      </div>

      {regions.length ? (
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-1.5 text-[12px] text-amber-800">
          <FilterAltOutlinedIcon sx={{ fontSize: 15 }} className="shrink-0" />
          <span>Showing only region</span>
          {regions.map((code) => (
            <span
              key={code}
              className="rounded-full bg-white px-2 py-0.5 font-semibold text-amber-800"
            >
              {code}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
