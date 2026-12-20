import { useEffect, useMemo, useState } from "react";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import { FormModal } from "./AppModal";
import Button from "./Button";
import CustomAutocomplete from "./CustomAutocomplete";
import CustomInput from "./CustomInput";
import { getAllAccommodations } from "../../util/accommodationApi";
import { setTeamAccommodation } from "../../util/teamApi";
import toPascalCase from "../../util/toPascalCase";

/**
 * Change the separate stay of one manager, coach, caretaker, or player whose
 * gender differs from their team. `member` is a row from the accommodation
 * "Others" list.
 */
export default function OtherAccommodationModal({
  open,
  member = null,
  onClose,
  onSuccess,
}) {
  const [accommodations, setAccommodations] = useState([]);
  const [accommodation, setAccommodation] = useState("");
  const [note, setNote] = useState("");
  const [loadingList, setLoadingList] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const initialAccommodation = String(member?.accommodation || "");
  const initialNote = member?.accommodationNote || "";

  useEffect(() => {
    if (!open || !member) return;
    setAccommodation(initialAccommodation);
    setNote(initialNote);
    setError("");
    setSubmitting(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, member?.id]);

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

  const options = useMemo(
    () =>
      accommodations.map((item) => ({
        value: String(item.id),
        label: item.name,
      })),
    [accommodations],
  );

  const selectedAddress = useMemo(() => {
    if (!accommodation) return "";
    const match = accommodations.find(
      (item) => String(item.id) === accommodation,
    );
    return match?.address || "";
  }, [accommodation, accommodations]);

  const changed =
    accommodation !== initialAccommodation ||
    note.trim() !== initialNote.trim();
  const canSave = Boolean(member?.teamId) && changed;

  const handleSubmit = async () => {
    if (!canSave) return;
    setSubmitting(true);
    setError("");
    const stay = {
      accommodation: accommodation || null,
      accommodationNote: accommodation ? note.trim() : "",
    };
    // The endpoint also rewrites the team's own stay, so resend it unchanged.
    const payload = {
      hasAccommodation: Boolean(member.teamHasAccommodation),
      accommodation: member.teamAccommodation || null,
      accommodationNote: member.teamAccommodationNote || "",
      ...(member.role === "caretaker"
        ? { caretakerAccommodations: [{ index: member.index, ...stay }] }
        : member.role === "player"
          ? { playerAccommodations: [{ player: member.playerId, ...stay }] }
          : { staffAccommodations: { [member.role]: stay } }),
    };
    try {
      const res = await setTeamAccommodation(member.teamId, payload);
      onSuccess?.(res?.data);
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
          {toPascalCase(member?.role) || "Member"}:{" "}
          <span className="font-semibold text-ink">{member?.name || "—"}</span>
          {member?.teamName ? ` · ${member.teamName}` : ""}
        </p>

        {error ? <p className="text-sm text-error">{error}</p> : null}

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
            disabled={submitting || (!accommodation && !note.trim())}
            className="mb-[21px] shrink-0"
          >
            Reset
          </Button>
        </div>

        {accommodation ? (
          <>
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
        ) : (
          <p className="text-xs text-ink-muted">
            Saving without an accommodation removes this separate stay.
          </p>
        )}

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
