import { useEffect, useState } from "react";
import DetailModal from "./DetailModal";
import PlayerTeamCard from "./PlayerTeamCard";
import { VisitorPhoneLink } from "./VisitorMobileCard";
import { playerFullName } from "../../util/teamCaptain";
import { getCouncilLabel, getRegionLabel } from "../../util/locationOptions";
import { ageInYears, buildPlayerRecord, formatTShirtLabel } from "../../util/export/exportRecords";
import { formatDisplayDate } from "../../util/formatDate";
import toPascalCase from "../../util/toPascalCase";

const text = (value) => String(value ?? "").trim();

const dobWithAge = (dateOfBirth) => {
  const dob = formatDisplayDate(dateOfBirth);
  if (!dob) return "";
  const age = ageInYears(dateOfBirth);
  return age === "" ? dob : `${dob} (${age}y)`;
};

const initialsFromName = (player) => {
  const first = text(player?.firstName).charAt(0);
  const last = text(player?.lastName).charAt(0);
  return `${first}${last}`.toUpperCase() || "?";
};

const InfoTile = ({ label, value, className = "", action = null }) => (
  <div
    className={`flex min-w-0 items-center justify-between gap-2 rounded-xl bg-primary-soft/50 px-3 py-1.5 ${className}`}
  >
    <div className="min-w-0">
      <div className="text-[11px] font-semibold text-ink-muted">{label}</div>
      <div className="mt-0.5 break-words text-sm font-semibold text-ink">
        {text(value) || "—"}
      </div>
    </div>
    {action}
  </div>
);

const PlayerPhoto = ({ player, name, onPreviewPhoto }) => {
  const photoUrl = player?.photo?.url || "";
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [photoUrl]);

  if (!photoUrl || failed) {
    return (
      <div className="flex h-24 w-20 shrink-0 items-center justify-center rounded-xl bg-primary-soft">
        <span className="text-2xl font-bold tracking-wide text-primary">
          {initialsFromName(player)}
        </span>
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={() =>
        onPreviewPhoto?.({
          url: photoUrl,
          awsId: player?.photo?.awsId || "",
          alt: name || "Player photo",
        })
      }
      className="block h-24 w-20 shrink-0 cursor-zoom-in overflow-hidden rounded-xl border border-line bg-surface-muted p-0"
      aria-label="View player photo full screen"
    >
      <img
        src={photoUrl}
        alt=""
        className="h-full w-full object-cover"
        onError={() => setFailed(true)}
      />
    </button>
  );
};

const PlayerInfo = ({ player, name, onPreviewPhoto }) => {
  const mobile = text(player?.mobile);
  const aadhaarUrl = player?.aadharCard?.url || "";
  const remarks = text(player?.remarks);

  return (
    <div className="grid min-w-0 gap-1.5">
      <div className="grid grid-cols-2 gap-1.5">
        <InfoTile
          label="Mobile"
          value={mobile}
          action={<VisitorPhoneLink number={mobile} name={name} />}
        />
        <InfoTile label="Date of birth" value={dobWithAge(player?.dateOfBirth)} />
        <InfoTile label="Family ID" value={player?.familyId} />
        <InfoTile label="YSK No" value={player?.yskNo} />
        <InfoTile
          label="T-shirt"
          value={formatTShirtLabel(player?.tShirtSize, player?.tShirtQuantity)}
        />
        <InfoTile
          label="Council"
          value={getCouncilLabel(player?.council) || player?.council}
        />
        <InfoTile
          label="Region"
          value={getRegionLabel(player?.region) || player?.region}
          className="col-span-2"
        />
        {!aadhaarUrl ? (
          <InfoTile label="Aadhaar" value="No image" className="col-span-2" />
        ) : null}
      </div>

      {remarks ? (
        <div className="rounded-xl border border-line px-3 py-2">
          <div className="text-[11px] font-semibold text-ink-muted">Remarks</div>
          <div className="mt-0.5 whitespace-pre-line break-words text-sm text-ink">
            {remarks}
          </div>
        </div>
      ) : null}

      {aadhaarUrl ? (
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Aadhaar
          </div>
          <button
            type="button"
            onClick={() =>
              onPreviewPhoto?.({
                url: aadhaarUrl,
                awsId: player?.aadharCard?.awsId || "",
                alt: name ? `${name} Aadhaar` : "Aadhaar card",
              })
            }
            className="mt-1.5 block max-h-32 w-full cursor-zoom-in overflow-hidden rounded-xl border border-line bg-surface-muted p-1"
            aria-label="View Aadhaar full screen"
          >
            <img
              src={aadhaarUrl}
              alt=""
              className="mx-auto max-h-28 w-full object-contain"
            />
          </button>
        </div>
      ) : null}
    </div>
  );
};

/** Player details modal shared by Players, Teams, and Accommodations. */
export default function PlayerDetailModal({
  player,
  onClose,
  onPreviewPhoto,
}) {
  const name = player ? playerFullName(player) : "";
  const record = player ? buildPlayerRecord(player) : null;
  const teams = Array.isArray(player?.teams) ? player.teams : [];

  return (
    <DetailModal
      key={player?.id || "player-detail"}
      open={Boolean(player)}
      onClose={onClose}
      title={name || "Player details"}
      badge={toPascalCase(player?.gender)}
      topContent={
        player ? (
          <PlayerPhoto
            player={player}
            name={name}
            onPreviewPhoto={onPreviewPhoto}
          />
        ) : null
      }
      tabs={[
        {
          id: "info",
          label: "Info",
          content: player ? (
            <PlayerInfo
              player={player}
              name={name}
              onPreviewPhoto={onPreviewPhoto}
            />
          ) : null,
        },
        {
          id: "teams",
          label: `Teams (${teams.length})`,
          content: (
            <div className="grid gap-2.5">
              {teams.length ? (
                teams.map((team) => (
                  <PlayerTeamCard
                    key={team.id || team.teamName}
                    team={team}
                    onPreviewPhoto={onPreviewPhoto}
                  />
                ))
              ) : (
                <p className="rounded-xl border border-dashed border-line bg-surface-muted px-3 py-4 text-sm text-ink-muted">
                  No teams linked to this player.
                </p>
              )}
            </div>
          ),
        },
      ]}
      exportRecordType="player"
      exportItems={record?.items || []}
      exportMeta={record?.meta || null}
      exportImages={record?.images || []}
      stickyHeader
      inlineBadge
      compact
      maxWidth="640px"
      fullScreenOnMobile
    />
  );
}
