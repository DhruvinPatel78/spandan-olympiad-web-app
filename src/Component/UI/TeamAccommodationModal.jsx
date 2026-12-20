import { useEffect, useMemo, useState } from "react";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import { FormModal } from "./AppModal";
import Button from "./Button";
import CustomAutocomplete from "./CustomAutocomplete";
import CustomInput from "./CustomInput";
import { getAllAccommodations } from "../../util/accommodationApi";
import { getTeam, setTeamAccommodation } from "../../util/teamApi";

const idOf = (value) =>
  value && typeof value === "object"
    ? String(value.id || value._id || "")
    : String(value || "");

const genderLabel = (value) => {
  const text = String(value || "").trim().toLowerCase();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : "";
};

/**
 * Manager, coach, and caretakers whose gender differs from a male/female team
 * (mixed teams never mismatch).
 */
const mismatchedPeople = (team) => {
  const teamType = String(team?.teamType || "").trim().toLowerCase();
  if (teamType !== "male" && teamType !== "female") return [];
  const differs = (gender) => {
    const text = String(gender || "").trim().toLowerCase();
    return Boolean(text) && text !== teamType;
  };
  const people = [];
  [
    {
      role: "manager",
      label: "Manager",
      name: team?.managerName || team?.contactPersonName,
      number: team?.managerNumber || team?.contactPersonNumber,
    },
    { role: "coach", label: "Coach", name: team?.coachName, number: team?.coachNumber },
  ].forEach(({ role, label, name, number }) => {
    if (!differs(team?.[`${role}Gender`])) return;
    people.push({
      key: role,
      kind: "staff",
      role,
      roleLabel: label,
      name: name || label,
      number: number || "",
      gender: genderLabel(team?.[`${role}Gender`]),
      initialAccommodation: idOf(team?.[`${role}Accommodation`]),
      initialAccommodationName: team?.[`${role}Accommodation`]?.name || "",
      initialNote: team?.[`${role}AccommodationNote`] || "",
    });
  });
  const playerStays = new Map(
    (Array.isArray(team?.playerAccommodations) ? team.playerAccommodations : []).map(
      (entry) => [idOf(entry?.player), entry],
    ),
  );
  (Array.isArray(team?.players) ? team.players : []).forEach((player) => {
    if (!player || typeof player !== "object" || !differs(player.gender)) return;
    const id = idOf(player);
    if (!id) return;
    const stay = playerStays.get(id);
    people.push({
      key: `player-${id}`,
      kind: "player",
      playerId: id,
      roleLabel: "Player",
      name:
        [player.firstName, player.lastName]
          .map((part) => String(part || "").trim())
          .filter(Boolean)
          .join(" ") || "Player",
      number: player.mobile || "",
      gender: genderLabel(player.gender),
      initialAccommodation: idOf(stay?.accommodation),
      initialAccommodationName: stay?.accommodation?.name || "",
      initialNote: stay?.accommodationNote || "",
    });
  });
  (Array.isArray(team?.caretakers) ? team.caretakers : []).forEach(
    (caretaker, index) => {
      if (!differs(caretaker?.gender)) return;
      people.push({
        key: `caretaker-${index}`,
        kind: "caretaker",
        index,
        roleLabel: "Caretaker",
        name: caretaker?.name || `Caretaker ${index + 1}`,
        number: caretaker?.number || "",
        gender: genderLabel(caretaker?.gender),
        initialAccommodation: idOf(caretaker?.accommodation),
        initialAccommodationName: caretaker?.accommodation?.name || "",
        initialNote: caretaker?.accommodationNote || "",
      });
    },
  );
  return people;
};

/** Assign (or clear) a team's accommodation and note. Open to admins and managers. */
export default function TeamAccommodationModal({
  open,
  team,
  onClose,
  onSuccess,
}) {
  const [accommodations, setAccommodations] = useState([]);
  const [needsAccommodation, setNeedsAccommodation] = useState(false);
  const [accommodation, setAccommodation] = useState("");
  const [note, setNote] = useState("");
  const [loadingList, setLoadingList] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const initialHasAccommodation = Boolean(team?.hasAccommodation);
  const initialAccommodation = initialHasAccommodation
    ? idOf(team?.accommodation)
    : "";
  const initialNote = initialHasAccommodation
    ? team?.accommodationNote || ""
    : "";
  // List rows don't include player genders, so load the full team when needed.
  const [detailTeam, setDetailTeam] = useState(null);
  const [playersLoading, setPlayersLoading] = useState(false);
  const separatePeople = useMemo(
    () => mismatchedPeople(detailTeam || team),
    [detailTeam, team],
  );
  const [separateStays, setSeparateStays] = useState({});

  useEffect(() => {
    if (!open || !team) return;
    setNeedsAccommodation(Boolean(team?.hasAccommodation));
    setAccommodation(initialAccommodation);
    setNote(initialNote);
    setSeparateStays({});
    setError("");
    setSubmitting(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, team?.id]);

  useEffect(() => {
    if (!open || !team?.id) return undefined;
    const players = Array.isArray(team.players) ? team.players : [];
    const hasGenders =
      players.length > 0 &&
      players.every((player) => player && typeof player === "object" && player.gender);
    setDetailTeam(team);
    if (hasGenders) return undefined;
    let cancelled = false;
    setPlayersLoading(true);
    getTeam(team.id)
      .then((res) => {
        const full = res?.data && res?.data?.id ? res.data : res;
        if (!cancelled && full?.id) setDetailTeam(full);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setPlayersLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, team?.id]);

  useEffect(() => {
    if (!open) return;
    setSeparateStays((prev) =>
      Object.fromEntries(
        separatePeople.map((item) => [
          item.key,
          prev[item.key] || {
            accommodation: item.initialAccommodation,
            note: item.initialNote,
          },
        ]),
      ),
    );
  }, [open, separatePeople]);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    const load = async () => {
      setLoadingList(true);
      try {
        const res = await getAllAccommodations();
        if (!cancelled) {
          setAccommodations(Array.isArray(res) ? res : res?.data || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message || "Could not load accommodations.",
          );
        }
      } finally {
        if (!cancelled) setLoadingList(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [open]);

  const options = useMemo(() => {
    const list = accommodations.map((item) => ({
      value: String(item.id),
      label: item.name,
    }));
    // Keep a currently-assigned accommodation selectable even if it is no longer
    // in the active list.
    if (
      initialAccommodation &&
      !list.some((option) => option.value === initialAccommodation)
    ) {
      list.unshift({
        value: initialAccommodation,
        label: team?.accommodation?.name || "Current accommodation",
      });
    }
    return list;
  }, [accommodations, initialAccommodation, team?.accommodation?.name]);

  const separateOptions = useMemo(() => {
    const list = accommodations.map((item) => ({
      value: String(item.id),
      label: item.name,
    }));
    separatePeople.forEach((item) => {
      if (
        item.initialAccommodation &&
        !list.some((option) => option.value === item.initialAccommodation)
      ) {
        list.unshift({
          value: item.initialAccommodation,
          label: item.initialAccommodationName || "Current accommodation",
        });
      }
    });
    return list;
  }, [accommodations, separatePeople]);

  const addressOf = (id) =>
    id
      ? accommodations.find((item) => String(item.id) === id)?.address || ""
      : "";

  const updateSeparateStay = (key, patch) =>
    setSeparateStays((prev) => ({
      ...prev,
      [key]: { ...(prev[key] || { accommodation: "", note: "" }), ...patch },
    }));

  // Address of whatever is currently selected (shown under the dropdown).
  const selectedAddress = useMemo(() => {
    if (!accommodation) return "";
    const fromList = accommodations.find(
      (item) => String(item.id) === accommodation,
    );
    if (fromList) return fromList.address || "";
    return idOf(team?.accommodation) === accommodation
      ? team?.accommodation?.address || ""
      : "";
  }, [accommodation, accommodations, team?.accommodation]);

  // "No" clears accommodation. "Yes" can keep the status and clear the location and note.
  const effectiveAccommodation = needsAccommodation ? accommodation : "";
  const effectiveNote = needsAccommodation ? note.trim() : "";
  const separatePayload = separatePeople.map((item) => {
    const stay = separateStays[item.key] || {};
    return {
      item,
      accommodation: needsAccommodation ? stay.accommodation || null : null,
      accommodationNote: needsAccommodation ? String(stay.note || "").trim() : "",
    };
  });
  const separateChanged = separatePayload.some(
    ({ item, accommodation: nextAccommodation, accommodationNote }) =>
      (nextAccommodation || "") !== item.initialAccommodation ||
      accommodationNote !== item.initialNote.trim(),
  );
  const changed =
    needsAccommodation !== initialHasAccommodation ||
    effectiveAccommodation !== initialAccommodation ||
    effectiveNote !== initialNote.trim() ||
    separateChanged;
  const canSave = changed;
  const canReset = Boolean(accommodation) || Boolean(note.trim());

  const handleReset = () => {
    setAccommodation("");
    setNote("");
  };

  const handleSubmit = async () => {
    if (!team?.id || !canSave) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await setTeamAccommodation(team.id, {
        hasAccommodation: needsAccommodation,
        accommodation: effectiveAccommodation || null,
        accommodationNote: effectiveNote,
        caretakerAccommodations: separatePayload
          .filter(({ item }) => item.kind === "caretaker")
          .map(({ item, accommodation: stayId, accommodationNote }) => ({
            index: item.index,
            accommodation: stayId,
            accommodationNote,
          })),
        playerAccommodations: separatePayload
          .filter(({ item }) => item.kind === "player")
          .map(({ item, accommodation: stayId, accommodationNote }) => ({
            player: item.playerId,
            accommodation: stayId,
            accommodationNote,
          })),
        staffAccommodations: Object.fromEntries(
          separatePayload
            .filter(({ item }) => item.kind === "staff")
            .map(({ item, accommodation: stayId, accommodationNote }) => [
              item.role,
              { accommodation: stayId, accommodationNote },
            ]),
        ),
      });
      onSuccess?.(res.data);
      onClose?.();
    } catch (err) {
      setError(err.response?.data?.message || "Could not save accommodation.");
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
      title="Set accommodation"
      fullScreen
      contentClassName="pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-3">
        <p className="text-sm text-ink-muted">
          Team:{" "}
          <span className="font-semibold text-ink">{team?.teamName || "—"}</span>
        </p>

        {error ? <p className="text-sm text-error">{error}</p> : null}

        <div>
          <p className="mb-2 text-sm font-semibold text-ink">
            Does this team need accommodation?
          </p>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Needs accommodation">
            {[
              { value: true, label: "Yes" },
              { value: false, label: "No" },
            ].map((option) => {
              const selected = needsAccommodation === option.value;
              return (
                <button
                  key={option.label}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={submitting}
                  onClick={() => setNeedsAccommodation(option.value)}
                  className={`inline-flex h-11 items-center justify-center rounded-xl border text-sm font-semibold transition-colors ${
                    selected
                      ? "border-primary bg-primary text-white"
                      : "border-line bg-white text-ink hover:border-primary/50"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        {needsAccommodation ? (
          <>
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <CustomAutocomplete
                  label="Accommodation"
                  name="accommodation"
                  placeholder={loadingList ? "Loading..." : "Select accommodation"}
                  value={accommodation}
                  options={options}
                  disabled={submitting}
                  onChange={(next) => setAccommodation(next || "")}
                  noOptionsText="No accommodations available."
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                onClick={handleReset}
                disabled={submitting || !canReset}
                className="mb-[21px] shrink-0"
              >
                Reset
              </Button>
            </div>

            {accommodation ? (
              <div className="-mt-1 flex items-start gap-2 rounded-xl bg-surface-muted px-3 py-2.5 text-sm">
                <PlaceOutlinedIcon
                  sx={{ fontSize: 18 }}
                  className="mt-0.5 shrink-0 text-primary"
                />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-ink-muted">Address</p>
                  <p className="break-words text-ink">
                    {selectedAddress || "No address available."}
                  </p>
                </div>
              </div>
            ) : null}

            <CustomInput
              label="Accommodation note"
              name="accommodationNote"
              placeholder="Room details, instructions..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={submitting}
              multiline
              rows={3}
            />

            {playersLoading ? (
              <p className="text-xs text-ink-muted">Checking player genders...</p>
            ) : null}

            {separatePeople.length ? (
              <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/60 p-3">
                <div>
                  <p className="text-sm font-semibold text-ink">
                    Different gender from team
                  </p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    This is a {genderLabel(team?.teamType)} team. Set a separate
                    accommodation for these people.
                  </p>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                {separatePeople.map((item) => {
                  const stay = separateStays[item.key] || {};
                  const address = addressOf(stay.accommodation || "");
                  return (
                    <div
                      key={item.key}
                      className="flex flex-col gap-2 rounded-lg border border-line bg-white p-3"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary">
                          {item.roleLabel}
                        </span>
                        <span className="text-sm font-semibold text-ink">
                          {item.name}
                        </span>
                        {item.gender ? (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                            {item.gender}
                          </span>
                        ) : null}
                        {item.number ? (
                          <span className="text-xs text-ink-muted">
                            {item.number}
                          </span>
                        ) : null}
                      </div>
                      <CustomAutocomplete
                        label={`${item.roleLabel} accommodation`}
                        name={`separateAccommodation-${item.key}`}
                        placeholder={
                          loadingList ? "Loading..." : "Select accommodation"
                        }
                        value={stay.accommodation || ""}
                        options={separateOptions}
                        disabled={submitting}
                        onChange={(next) =>
                          updateSeparateStay(item.key, {
                            accommodation: next || "",
                          })
                        }
                        noOptionsText="No accommodations available."
                      />
                      {stay.accommodation ? (
                        <p className="-mt-1 flex items-start gap-1.5 text-xs text-ink-muted">
                          <PlaceOutlinedIcon
                            sx={{ fontSize: 15 }}
                            className="mt-px shrink-0 text-primary"
                          />
                          <span className="break-words">
                            {address || "No address available."}
                          </span>
                        </p>
                      ) : null}
                      <CustomInput
                        label={`${item.roleLabel} accommodation note`}
                        name={`separateAccommodationNote-${item.key}`}
                        placeholder="Room details, instructions..."
                        value={stay.note || ""}
                        onChange={(e) =>
                          updateSeparateStay(item.key, { note: e.target.value })
                        }
                        disabled={submitting}
                        multiline
                        rows={2}
                      />
                    </div>
                  );
                })}
                </div>
              </div>
            ) : null}
          </>
        ) : initialAccommodation ? (
          <p className="text-xs text-ink-muted">
            Saving will remove the current accommodation from this team.
          </p>
        ) : null}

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
            onClick={handleSubmit}
            disabled={!canSave}
            loading={submitting}
          >
            Save
          </Button>
        </div>
      </div>
    </FormModal>
  );
}
