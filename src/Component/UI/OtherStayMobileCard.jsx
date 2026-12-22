import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import StickyNote2OutlinedIcon from "@mui/icons-material/StickyNote2Outlined";
import HotelOutlinedIcon from "@mui/icons-material/HotelOutlined";
import { VisitorPhoneLink } from "./VisitorMobileCard";
import { getRegionCode, getRegionLabel } from "../../util/locationOptions";
import toPascalCase from "../../util/toPascalCase";

export default function OtherStayMobileCard({ member, onAccommodation }) {
  const name = member?.name || "Member";
  const role = toPascalCase(member?.role || "");
  const regionCode = getRegionCode(member?.region);
  const number = String(member?.number || "").trim();
  const note = String(member?.accommodationNote || "").trim();
  const subline = [toPascalCase(member?.gender || ""), number]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="max-w-full min-w-0 overflow-hidden rounded-2xl border border-line bg-white shadow-card">
      <div className="p-3">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <span className="break-words text-[16px] font-semibold leading-tight text-ink">
                {name}
              </span>
              {role ? (
                <span className="shrink-0 rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary">
                  {role}
                </span>
              ) : null}
            </div>
            {subline ? (
              <div className="mt-1 break-words text-[13px] text-ink-muted">
                {subline}
              </div>
            ) : null}
          </div>
          <VisitorPhoneLink number={number} name={name} />
        </div>

        <div className="mt-3 flex min-w-0 items-center gap-2 rounded-xl bg-primary-soft/50 px-2.5 py-2">
          <GroupsOutlinedIcon sx={{ fontSize: 16 }} className="shrink-0 text-ink-muted" />
          <span className="min-w-0 flex-1 break-words text-[13px] font-semibold text-ink">
            {member?.teamName || "—"}
          </span>
          {regionCode ? (
            <span
              title={getRegionLabel(member?.region)}
              className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-primary"
            >
              {regionCode}
            </span>
          ) : null}
        </div>

        {note ? (
          <div className="mt-2 flex min-w-0 items-start gap-2 rounded-xl border border-line px-2.5 py-2">
            <StickyNote2OutlinedIcon sx={{ fontSize: 16 }} className="mt-px shrink-0 text-ink-muted" />
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-ink-muted">
                Accommodation note
              </div>
              <div className="mt-0.5 whitespace-pre-line break-words text-[13px] font-semibold text-ink">
                {note}
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {onAccommodation ? (
        <div className="border-t border-line px-3 py-2.5">
          <button
            type="button"
            onClick={onAccommodation}
            className="inline-flex h-9 w-full min-w-0 items-center justify-center gap-1.5 rounded-lg border border-primary/40 bg-white px-2 text-[13px] font-semibold text-primary"
          >
            <HotelOutlinedIcon sx={{ fontSize: 16 }} className="shrink-0" />
            <span className="truncate">Accommodation</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
