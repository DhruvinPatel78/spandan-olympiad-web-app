import { useEffect, useMemo, useState } from "react";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import { FormModal } from "./AppModal";
import Button from "./Button";
import CustomAutocomplete from "./CustomAutocomplete";
import CustomInput from "./CustomInput";
import { getAllAccommodations } from "../../util/accommodationApi";
import {
  setVisitorAccommodation,
  setVisitorsAccommodation,
} from "../../util/visitorApi";

const idOf = (value) =>
  value && typeof value === "object"
    ? String(value.id || value._id || "")
    : String(value || "");

/**
 * Assign (or clear) accommodation for one visitor or many selected visitors.
 * Open to admins and managers.
 *
 * Pass `visitor` for a single row, or `visitors` (array) for bulk selection.
 * `saveOne` / `saveMany` / `noun` let other visitor lists (paid visitors) reuse it.
 */
export default function VisitorAccommodationModal({
  open,
  visitor = null,
  visitors = null,
  onClose,
  onSuccess,
  saveOne = setVisitorAccommodation,
  saveMany = setVisitorsAccommodation,
  noun = "karykarta",
}) {
  const targets = useMemo(() => {
    if (Array.isArray(visitors) && visitors.length) return visitors;
    if (visitor?.id) return [visitor];
    return [];
  }, [visitor, visitors]);

  const isBulk = targets.length > 1;
  const primary = targets[0] || null;

  const [accommodations, setAccommodations] = useState([]);
  const [needsAccommodation, setNeedsAccommodation] = useState(false);
  const [accommodation, setAccommodation] = useState("");
  const [note, setNote] = useState("");
  const [loadingList, setLoadingList] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const initialHasAccommodation =
    !isBulk && Boolean(primary?.hasAccommodation);
  const initialAccommodation = initialHasAccommodation
    ? idOf(primary?.accommodation)
    : "";
  const initialNote = initialHasAccommodation
    ? primary?.accommodationNote || ""
    : "";

  useEffect(() => {
    if (!open || !targets.length) return;
    if (isBulk) {
      setNeedsAccommodation(true);
      setAccommodation("");
      setNote("");
    } else {
      setNeedsAccommodation(Boolean(primary?.hasAccommodation));
      setAccommodation(initialAccommodation);
      setNote(initialNote);
    }
    setError("");
    setSubmitting(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, targets.map((row) => row.id).join(",")]);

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
    if (
      initialAccommodation &&
      !list.some((option) => option.value === initialAccommodation)
    ) {
      list.unshift({
        value: initialAccommodation,
        label: primary?.accommodation?.name || "Current accommodation",
      });
    }
    return list;
  }, [accommodations, initialAccommodation, primary?.accommodation?.name]);

  const selectedAddress = useMemo(() => {
    if (!accommodation) return "";
    const fromList = accommodations.find(
      (item) => String(item.id) === accommodation,
    );
    if (fromList) return fromList.address || "";
    return idOf(primary?.accommodation) === accommodation
      ? primary?.accommodation?.address || ""
      : "";
  }, [accommodation, accommodations, primary?.accommodation]);

  const effectiveAccommodation = needsAccommodation ? accommodation : "";
  const effectiveNote = needsAccommodation ? note.trim() : "";
  const changed = isBulk
    ? true
    : needsAccommodation !== initialHasAccommodation ||
      effectiveAccommodation !== initialAccommodation ||
      effectiveNote !== initialNote.trim();
  const canSave = changed && targets.length > 0;

  const canReset = Boolean(accommodation) || Boolean(note.trim());

  const handleReset = () => {
    setAccommodation("");
    setNote("");
  };

  const handleSubmit = async () => {
    if (!canSave) return;
    setSubmitting(true);
    setError("");
    const payload = {
      hasAccommodation: needsAccommodation,
      accommodation: effectiveAccommodation || null,
      accommodationNote: effectiveNote,
    };
    try {
      if (isBulk) {
        const ids = targets.map((row) => row.id).filter(Boolean);
        const res = await saveMany(ids, payload);
        onSuccess?.(res.data || [], { bulk: true, ids });
      } else {
        const res = await saveOne(primary.id, payload);
        onSuccess?.(res.data, { bulk: false });
      }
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

  const targetLabel = isBulk
    ? `${targets.length} selected ${noun}s`
    : primary?.memberName || primary?.name || "—";
  const nounLabel = noun.charAt(0).toUpperCase() + noun.slice(1);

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
          {isBulk ? `${nounLabel}s: ` : `${nounLabel}: `}
          <span className="font-semibold text-ink">{targetLabel}</span>
        </p>

        {error ? <p className="text-sm text-error">{error}</p> : null}

        <div>
          <p className="mb-2 text-sm font-semibold text-ink">
            {isBulk
              ? `Do these ${noun}s need accommodation?`
              : `Does this ${noun} need accommodation?`}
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
        ) : !isBulk && initialAccommodation ? (
          <p className="text-xs text-ink-muted">
            Saving will remove the current accommodation from this {noun}.
          </p>
        ) : isBulk && !needsAccommodation ? (
          <p className="text-xs text-ink-muted">
            Saving will remove accommodation from all selected {noun}s.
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
