import HotelOutlinedIcon from "@mui/icons-material/HotelOutlined";
import DirectionsOutlinedIcon from "@mui/icons-material/DirectionsOutlined";
import EmojiEventsOutlinedIcon from "@mui/icons-material/EmojiEventsOutlined";
import { VisitorPhoneLink } from "./VisitorMobileCard";
import { getCouncilLabel, getRegionLabel } from "../../util/locationOptions";
import { mapDirectionsUrl } from "../../util/mapLink";
import toPascalCase from "../../util/toPascalCase";

const text = (value) => String(value ?? "").trim();
const joinParts = (parts) => parts.map(text).filter(Boolean).join(" · ");
const tShirt = (size, quantity) =>
  text(size)
    ? `T-shirt ${text(size)} × ${Math.max(1, Math.floor(Number(quantity) || 1))}`
    : "";

const Section = ({ title, children }) => (
  <section className="min-w-0">
    <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
      {title}
    </h3>
    {children}
  </section>
);

const InfoTile = ({ label, value, className = "" }) => (
  <div className={`min-w-0 rounded-xl bg-primary-soft/50 px-3 py-2 ${className}`}>
    <div className="text-[11px] font-semibold text-ink-muted">{label}</div>
    <div className="mt-0.5 break-words text-sm font-semibold text-ink">
      {text(value) || "—"}
    </div>
  </div>
);

const DirectionsLink = ({ mapLocation }) => {
  const href = mapDirectionsUrl(mapLocation);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-primary/40 bg-white px-2.5 text-[12px] font-semibold !text-primary"
    >
      <DirectionsOutlinedIcon sx={{ fontSize: 15 }} />
      Directions
    </a>
  );
};

/** Where someone sleeps, with address, note, and a directions link. */
const StayBlock = ({ stay, note, label = "Stays at" }) => (
  <div
    className={`flex min-w-0 items-start gap-2 rounded-lg px-2.5 py-2 ${
      stay?.name ? "bg-primary-soft/50" : "border border-amber-200 bg-amber-50"
    }`}
  >
    <HotelOutlinedIcon
      sx={{ fontSize: 16 }}
      className={`mt-0.5 shrink-0 ${stay?.name ? "text-primary" : "text-amber-700"}`}
    />
    <div className="min-w-0 flex-1 text-[13px]">
      <div className="text-ink">
        <span className="text-ink-muted">{label} </span>
        <span className={`font-semibold ${stay?.name ? "" : "text-amber-700"}`}>
          {stay?.name || "Not set"}
        </span>
      </div>
      {stay?.address ? (
        <div className="whitespace-pre-line break-words text-ink-muted">
          {stay.address}
        </div>
      ) : null}
      {text(note) ? (
        <div className="mt-0.5 break-words text-ink-muted">Note: {note}</div>
      ) : null}
    </div>
    <DirectionsLink mapLocation={stay?.mapLocation} />
  </div>
);

const PersonCard = ({ role, name, number, details, stay }) => (
  <div className="min-w-0 rounded-xl border border-line p-3">
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
          {role}
        </div>
        <div className="mt-0.5 break-words text-sm font-semibold text-ink">
          {text(name) || "—"}
        </div>
        {joinParts([number, ...details]) ? (
          <div className="mt-0.5 break-words text-[13px] text-ink-muted">
            {joinParts([number, ...details])}
          </div>
        ) : null}
      </div>
      <VisitorPhoneLink number={number} name={name || role} />
    </div>
    {stay ? <div className="mt-2">{stay}</div> : null}
  </div>
);

const playerName = (player) =>
  [player?.firstName, player?.lastName].map(text).filter(Boolean).join(" ") ||
  "Player";

/** Players whose gender differs from a male/female team and stay elsewhere. */
const separatePlayers = (team) => {
  const teamType = text(team?.teamType).toLowerCase();
  if (!team?.hasAccommodation || (teamType !== "male" && teamType !== "female")) {
    return [];
  }
  const stays = new Map(
    (team.playerAccommodations || []).map((entry) => [String(entry.player), entry]),
  );
  return (Array.isArray(team.players) ? team.players : []).filter(
    (player) => {
      const gender = text(player?.gender).toLowerCase();
      return player && typeof player === "object" && gender && gender !== teamType;
    },
  ).map((player) => ({
    player,
    stay: stays.get(String(player.id || player._id)),
  }));
};

/** Grouped, read-only team details for the team view's Info tab. */
export default function TeamDetailInfo({ team }) {
  if (!team) return null;
  const hasCoach = Boolean(text(team.coachName) || text(team.coachNumber));
  const caretakers = Array.isArray(team.caretakers) ? team.caretakers : [];
  const playersApart = separatePlayers(team);
  const staffStay = (role) =>
    team.hasAccommodation && team[`${role}GenderMismatch`] ? (
      <StayBlock
        stay={team[`${role}Accommodation`]}
        note={team[`${role}AccommodationNote`]}
        label="Stays separately at"
      />
    ) : null;

  return (
    <div className="grid min-w-0 gap-5">
      <Section title="Overview">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <InfoTile label="Team type" value={toPascalCase(team.teamType)} />
          <InfoTile label="Sport" value={team.sport?.sportName} />
          <InfoTile label="Sponsor" value={team.sponsor} />
          <InfoTile
            label="Council"
            value={getCouncilLabel(team.council) || team.council}
          />
          <InfoTile
            label="Region"
            value={getRegionLabel(team.region) || team.region}
            className="col-span-2"
          />
        </div>
      </Section>

      <Section title="Leadership">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {[
            ["Captain", team.captain],
            ["Vice captain", team.viceCaptain],
          ].map(([label, value]) => (
            <div
              key={label}
              className="flex min-w-0 items-center gap-2.5 rounded-xl border border-line px-3 py-2"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                <EmojiEventsOutlinedIcon sx={{ fontSize: 17 }} />
              </span>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-ink-muted">{label}</div>
                <div className="break-words text-sm font-semibold text-ink">
                  {text(value) || "—"}
                </div>
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Accommodation">
        {team.hasAccommodation ? (
          <div className="grid gap-2">
            <StayBlock
              stay={team.accommodation}
              note={team.accommodationNote}
              label="Team stays at"
            />
            {text(team.accommodation?.contactPersonName) ||
            text(team.accommodation?.contactPersonNumber) ? (
              <div className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-line px-2.5 py-2 text-[13px]">
                <div className="min-w-0">
                  <span className="text-ink-muted">Contact </span>
                  <span className="font-semibold text-ink">
                    {joinParts([
                      team.accommodation?.contactPersonName,
                      team.accommodation?.contactPersonNumber,
                    ])}
                  </span>
                </div>
                <VisitorPhoneLink
                  number={team.accommodation?.contactPersonNumber}
                  name={team.accommodation?.contactPersonName || "accommodation"}
                />
              </div>
            ) : null}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-line bg-surface-muted px-3 py-2.5 text-sm text-ink-muted">
            No accommodation needed.
          </p>
        )}
      </Section>

      <Section title="Staff">
        <div className="grid gap-2 sm:grid-cols-2">
          <PersonCard
            role="Manager"
            name={team.managerName || team.contactPersonName}
            number={text(team.managerNumber || team.contactPersonNumber)}
            details={[
              toPascalCase(team.managerGender),
              tShirt(team.managerTShirtSize, team.managerTShirtQuantity),
            ]}
            stay={staffStay("manager")}
          />
          {hasCoach ? (
            <PersonCard
              role="Coach"
              name={team.coachName}
              number={text(team.coachNumber)}
              details={[
                toPascalCase(team.coachGender),
                tShirt(team.coachTShirtSize || "M", team.coachTShirtQuantity),
              ]}
              stay={staffStay("coach")}
            />
          ) : null}
          {caretakers.map((caretaker, index) => (
            <PersonCard
              key={`caretaker-${index}`}
              role={caretakers.length > 1 ? `Caretaker ${index + 1}` : "Caretaker"}
              name={caretaker?.name}
              number={text(caretaker?.number)}
              details={[
                toPascalCase(caretaker?.gender),
                tShirt(caretaker?.tShirtSize, caretaker?.tShirtQuantity),
              ]}
              stay={
                caretaker?.genderMismatch && team.hasAccommodation ? (
                  <StayBlock
                    stay={caretaker.accommodation}
                    note={caretaker.accommodationNote}
                    label="Stays separately at"
                  />
                ) : null
              }
            />
          ))}
        </div>
        {!hasCoach ? (
          <p className="mt-2 text-[13px] text-ink-muted">No coach added.</p>
        ) : null}
      </Section>

      {playersApart.length ? (
        <Section title={`Players staying separately (${playersApart.length})`}>
          <div className="grid gap-2">
            {playersApart.map(({ player, stay }) => (
              <div
                key={player.id || player._id}
                className="min-w-0 rounded-xl border border-line p-3"
              >
                <div className="mb-2 text-sm font-semibold text-ink">
                  {playerName(player)}
                  <span className="ml-1.5 text-[12px] font-normal text-ink-muted">
                    {toPascalCase(player.gender)} player
                  </span>
                </div>
                <StayBlock
                  stay={stay?.accommodation}
                  note={stay?.accommodationNote}
                />
              </div>
            ))}
          </div>
        </Section>
      ) : null}
    </div>
  );
}
