import { useEffect, useMemo, useState } from "react";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import { FormModal } from "./AppModal";
import Button from "./Button";
import CustomAutocomplete from "./CustomAutocomplete";
import CustomInput from "./CustomInput";
import { getAllAccommodations } from "../../util/accommodationApi";
import { setTeamAccommodation } from "../../util/teamApi";

const idOf = (value) =>
  value && typeof value === "object"
    ? String(value.id || value._id || "")
    : String(value || "");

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

  useEffect(() => {
    if (!open || !team) return;
    setNeedsAccommodation(Boolean(team?.hasAccommodation));
    setAccommodation(initialAccommodation);
    setNote(initialNote);
    setError("");
    setSubmitting(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, team?.id]);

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
  const changed =
    needsAccommodation !== initialHasAccommodation ||
    effectiveAccommodation !== initialAccommodation ||
    effectiveNote !== initialNote.trim();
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
      maxWidth="480px"
      contentClassName="pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex flex-col gap-3">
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
