import { useEffect, useMemo, useState } from "react";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import { FormModal } from "./AppModal";
import Button from "./Button";
import CustomAutocomplete from "./CustomAutocomplete";
import CustomInput from "./CustomInput";
import SelectionCheckbox from "./SelectionCheckbox";
import { getAllAccommodations } from "../../util/accommodationApi";
import { getTeam, setTeamAccommodation } from "../../util/teamApi";
import { listTeamStayPeople } from "../../util/teamAccommodation";
import toPascalCase from "../../util/toPascalCase";

const stayLabel = (person) => {
  if (!person?.hasAccommodation) return "No accommodation";
  return person.accommodation?.name || "Needs accommodation";
};

/** Select team people and assign one accommodation to them. */
export default function TeamAccommodationModal({
  open,
  team,
  onClose,
  onSuccess,
}) {
  const [detailTeam, setDetailTeam] = useState(null);
  const [peopleLoading, setPeopleLoading] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState([]);
  const [accommodations, setAccommodations] = useState([]);
  const [needsAccommodation, setNeedsAccommodation] = useState(true);
  const [accommodation, setAccommodation] = useState("");
  const [note, setNote] = useState("");
  const [loadingList, setLoadingList] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [savedMessage, setSavedMessage] = useState("");

  const people = useMemo(
    () => listTeamStayPeople(detailTeam || team),
    [detailTeam, team],
  );
  const selectedPeople = people.filter((person) => selectedKeys.includes(person.key));

  useEffect(() => {
    if (!open || !team) return;
    setSelectedKeys([]);
    setNeedsAccommodation(true);
    setAccommodation("");
    setNote("");
    setError("");
    setSavedMessage("");
    setSubmitting(false);
  }, [open, team?.id]);

  useEffect(() => {
    if (!open || !team?.id) return undefined;
    const players = Array.isArray(team.players) ? team.players : [];
    const hasPlayerDetails =
      players.length > 0 &&
      players.every((player) => player && typeof player === "object" && player.firstName);
    setDetailTeam(hasPlayerDetails ? team : null);
    if (hasPlayerDetails) return undefined;
    let cancelled = false;
    setPeopleLoading(true);
    getTeam(team.id)
      .then((res) => {
        const full = res?.data && res?.data?.id ? res.data : res;
        if (!cancelled && full?.id) setDetailTeam(full);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.response?.data?.message || "Could not load team members.");
        }
      })
      .finally(() => {
        if (!cancelled) setPeopleLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, team]);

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
          setError(err.response?.data?.message || "Could not load accommodations.");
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

  const options = useMemo(
    () =>
      accommodations.map((item) => ({
        value: String(item.id),
        label: item.name,
      })),
    [accommodations],
  );

  const selectedAddress = accommodation
    ? accommodations.find((item) => String(item.id) === accommodation)?.address || ""
    : "";

  const allSelected = people.length > 0 && selectedKeys.length === people.length;
  const canSave = selectedPeople.length > 0;
  const canReset = Boolean(accommodation) || Boolean(note.trim());

  const togglePerson = (key) => {
    setSavedMessage("");
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    );
  };

  const handleSubmit = async () => {
    if (!team?.id || !canSave) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await setTeamAccommodation(team.id, {
        members: selectedPeople.map((person) => ({
          kind: person.kind,
          player: person.playerId,
          index: person.index,
        })),
        hasAccommodation: needsAccommodation,
        accommodation: needsAccommodation ? accommodation || null : null,
        accommodationNote: needsAccommodation ? note.trim() : "",
      });
      const updated = res?.data && res.data.id ? res.data : res;
      if (updated?.id) setDetailTeam(updated);
      setSelectedKeys([]);
      setNeedsAccommodation(true);
      setAccommodation("");
      setNote("");
      setSavedMessage("Accommodation saved. Select the next people.");
      onSuccess?.(updated);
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
        {savedMessage ? (
          <p className="text-sm font-semibold text-primary">{savedMessage}</p>
        ) : null}

        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-ink">
            Select players, manager, coach, and caretakers
          </p>
          <button
            type="button"
            className="text-xs font-semibold text-primary"
            disabled={submitting || peopleLoading || !people.length}
            onClick={() => {
              setSavedMessage("");
              setSelectedKeys(allSelected ? [] : people.map((person) => person.key));
            }}
          >
            {allSelected ? "Clear" : "Select all"}
          </button>
        </div>

        {peopleLoading ? (
          <p className="text-xs text-ink-muted">Loading team members...</p>
        ) : null}

        <div className="grid gap-2 md:grid-cols-2">
          {people.map((person) => {
            const selected = selectedKeys.includes(person.key);
            return (
              <div
                key={person.key}
                role="button"
                tabIndex={0}
                onClick={() => togglePerson(person.key)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    togglePerson(person.key);
                  }
                }}
                className={`flex cursor-pointer items-start gap-2 rounded-xl border p-3 ${
                  selected ? "border-primary bg-primary-soft/40" : "border-line bg-white"
                }`}
              >
                <SelectionCheckbox
                  checked={selected}
                  onChange={() => togglePerson(person.key)}
                  label={`Select ${person.name}`}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary">
                      {person.roleLabel}
                    </span>
                    <span className="text-sm font-semibold text-ink">{person.name}</span>
                    {person.gender ? (
                      <span className="text-xs text-ink-muted">
                        {toPascalCase(person.gender)}
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-1 block text-xs text-ink-muted">
                    {stayLabel(person)}
                    {person.accommodationNote ? ` · ${person.accommodationNote}` : ""}
                  </span>
                </span>
              </div>
            );
          })}
        </div>

        {!peopleLoading && !people.length ? (
          <p className="text-sm text-ink-muted">No people found on this team.</p>
        ) : null}

        <div>
          <p className="mb-2 text-sm font-semibold text-ink">
            Do the selected people need accommodation?
          </p>
          <div
            className="grid grid-cols-2 gap-2"
            role="radiogroup"
            aria-label="Needs accommodation"
          >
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
                onClick={() => {
                  setAccommodation("");
                  setNote("");
                }}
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
          </>
        ) : selectedPeople.length ? (
          <p className="text-xs text-ink-muted">
            Saving will remove accommodation from the selected people.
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
