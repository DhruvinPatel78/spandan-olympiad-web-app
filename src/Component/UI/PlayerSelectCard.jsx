import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PhoneOutlinedIcon from "@mui/icons-material/PhoneOutlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import TagOutlinedIcon from "@mui/icons-material/TagOutlined";
import CakeOutlinedIcon from "@mui/icons-material/CakeOutlined";
import CheckroomOutlinedIcon from "@mui/icons-material/CheckroomOutlined";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import CloseIcon from "@mui/icons-material/Close";
import ModeEditIcon from "@mui/icons-material/ModeEdit";
import PhotoPreviewModal from "./PhotoPreviewModal";
import { getCouncilLabel, getRegionLabel } from "../../util/locationOptions";
import { formatTShirtLabel } from "../../util/export/exportRecords";
import { formatDisplayDate } from "../../util/formatDate";
import { playerFullName } from "../../util/teamCaptain";
import toPascalCase from "../../util/toPascalCase";

const initialsFromName = (firstName = "", lastName = "") => {
  const first = String(firstName).trim().charAt(0);
  const last = String(lastName).trim().charAt(0);
  const value = `${first}${last}`.toUpperCase();
  return value || "?";
};

const MetaItem = ({ icon: Icon, children }) => (
  <span className="inline-flex items-center gap-1 whitespace-nowrap">
    <Icon sx={{ fontSize: 14 }} className="text-ink-muted" />
    <span>{children}</span>
  </span>
);

const Dot = () => <span className="text-ink-muted/70">·</span>;

export default function PlayerSelectCard({
  player,
  selected = false,
  onToggle,
  onView,
  onRemove,
  onEdit,
  showRemove = false,
  role = null,
  assignMode = null,
  onAssign,
}) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const fullName = playerFullName(player) || "Player";
  const photoUrl = player?.photo?.url || "";
  const genderLabel = player?.gender
    ? toPascalCase(String(player.gender))
    : "—";
  const isInteractive = Boolean(onToggle || onAssign || onView);
  const handleActivate = () => {
    if (assignMode && onAssign) {
      onAssign(player);
      return;
    }
    if (onView) {
      onView(player);
      return;
    }
    onToggle?.();
  };

  return (
    <>
      <div
        role={isInteractive ? "button" : undefined}
        tabIndex={isInteractive ? 0 : undefined}
        onClick={isInteractive ? handleActivate : undefined}
        onKeyDown={
          isInteractive
            ? (event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  handleActivate();
                }
              }
            : undefined
        }
        className={`relative isolate flex min-h-[148px] overflow-hidden rounded-2xl border bg-white transition ${
          role === "captain"
            ? "border-primary bg-primary-soft/40 shadow-none"
            : role === "viceCaptain"
              ? "border-amber-500 bg-amber-50 shadow-none"
              : selected
                ? "border-primary bg-primary-soft/30 shadow-none"
                : "border-line shadow-sm hover:border-primary/50"
        } ${
          assignMode
            ? "cursor-pointer ring-2 ring-offset-1 " +
              (assignMode === "captain"
                ? "ring-primary/40"
                : "ring-amber-400/50")
            : isInteractive
              ? "cursor-pointer"
              : ""
        }`}
      >
        {role === "captain" ? (
          <span className="absolute left-2 top-2 z-10 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
            Captain
          </span>
        ) : null}
        {role === "viceCaptain" ? (
          <span className="absolute left-2 top-2 z-10 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
            Vice captain
          </span>
        ) : null}
        {selected && !role && !onEdit && !(showRemove && onRemove) ? (
          <CheckCircleIcon
            className="absolute right-2 top-2 z-10 text-primary"
            fontSize="small"
          />
        ) : null}
        {onEdit || (showRemove && onRemove) ? (
          <div className="absolute right-2 top-2 z-10 flex items-center gap-1">
            {onEdit ? (
              <button
                type="button"
                aria-label={`Edit ${fullName}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onEdit();
                }}
                className="flex h-7 w-7 items-center justify-center rounded-full border border-line bg-white/95 text-ink-muted shadow-sm hover:border-primary hover:text-primary"
              >
                <ModeEditIcon sx={{ fontSize: 15 }} />
              </button>
            ) : null}
            {showRemove && onRemove ? (
              <button
                type="button"
                aria-label={`Remove ${fullName}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onRemove();
                }}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-white text-ink-muted hover:border-error hover:text-error"
              >
                <CloseIcon fontSize="small" />
              </button>
            ) : null}
          </div>
        ) : null}

        <button
          type="button"
          disabled={!photoUrl}
          onClick={(event) => {
            event.stopPropagation();
            if (!photoUrl) return;
            setPreviewOpen(true);
          }}
          className={`relative w-[108px] shrink-0 self-stretch overflow-hidden ${
            photoUrl ? "cursor-zoom-in" : "cursor-default"
          }`}
          aria-label={photoUrl ? "View player photo full screen" : "No player photo"}
        >
          {photoUrl ? (
            <img
              src={photoUrl}
              alt={fullName}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full min-h-[148px] w-full items-center justify-center bg-primary-soft">
              <span className="text-2xl font-bold tracking-wide text-primary">
                {initialsFromName(player?.firstName, player?.lastName)}
              </span>
            </div>
          )}
        </button>

        <div
          className={`min-w-0 flex-1 p-3 ${
            onEdit && showRemove ? "pr-20" : "pr-8"
          }`}
        >
          <div className="min-w-0">
            <h3 className="truncate text-[15px] font-semibold leading-tight text-ink">
              {fullName}
            </h3>
            {player?.region ? (
              <span
                title={getRegionLabel(player.region)}
                className="mt-1 inline-flex rounded-full bg-primary-soft px-2 py-0.5 text-[10px] font-semibold text-primary"
              >
                {player.region}
              </span>
            ) : null}
          </div>

          <div className="mt-1 flex items-center gap-1.5 text-[12px] text-ink-muted">
            <PhoneOutlinedIcon sx={{ fontSize: 14 }} />
            <span>{player?.mobile || "—"}</span>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-ink">
            <span className="inline-flex items-center gap-1">
              <GroupsOutlinedIcon
                sx={{ fontSize: 14 }}
                className="text-ink-muted"
              />
              <span>
                Fam{" "}
                <span className="font-semibold">{player?.familyId || "—"}</span>
              </span>
            </span>
            <span className="inline-flex items-center gap-1">
              <TagOutlinedIcon
                sx={{ fontSize: 14 }}
                className="text-ink-muted"
              />
              <span>
                YSK <span className="font-semibold">{player?.yskNo || "—"}</span>
              </span>
            </span>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-ink-muted">
            <MetaItem icon={CakeOutlinedIcon}>
              {formatDisplayDate(player?.dateOfBirth) || "—"}
            </MetaItem>
            <Dot />
            <MetaItem icon={CheckroomOutlinedIcon}>
              {formatTShirtLabel(player?.tShirtSize, player?.tShirtQuantity)}
            </MetaItem>
            <Dot />
            <MetaItem icon={PersonOutlineOutlinedIcon}>{genderLabel}</MetaItem>
            <Dot />
            <MetaItem icon={PlaceOutlinedIcon}>
              {getCouncilLabel(player?.council) || "—"}
            </MetaItem>
          </div>
        </div>
      </div>

      <PhotoPreviewModal
        image={
          previewOpen && photoUrl
            ? {
                url: photoUrl,
                awsId: player?.photo?.awsId || "",
                alt: fullName,
              }
            : null
        }
        onClose={() => setPreviewOpen(false)}
      />
    </>
  );
}
