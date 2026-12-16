import { useEffect, useMemo, useState } from "react";
import { TextField } from "@mui/material";
import { FormModal } from "./AppModal";
import Button from "./Button";
import PlayerSelectCard from "./PlayerSelectCard";
import { listPlayers } from "../../util/playerApi";
import { getCouncilLabel, getRegionLabel } from "../../util/locationOptions";
import { validateTeamPlayers } from "../../util/validateTeamPlayers";

export default function TeamPlayerPickerModal({
  open,
  onClose,
  region = "",
  council = "",
  selectedPlayers = [],
  onSave,
}) {
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [options, setOptions] = useState([]);
  const [draftSelected, setDraftSelected] = useState([]);

  useEffect(() => {
    if (!open) return;
    setQ("");
    setDraftSelected(selectedPlayers || []);
    setError("");
  }, [open, selectedPlayers]);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;

    const load = async () => {
      if (!region.trim() || !council.trim()) {
        setOptions([]);
        setError("Set team region and council before adding players.");
        return;
      }
      setLoading(true);
      setError("");
      try {
        const res = await listPlayers({
          region: region.trim(),
          council: council.trim(),
          q: q.trim() || undefined,
          limit: 100,
        });
        if (!cancelled) {
          setOptions(res.data || []);
        }
      } catch (err) {
        if (!cancelled) {
          setOptions([]);
          setError(err.response?.data?.message || "Could not load players.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    const timer = setTimeout(load, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, region, council, q]);

  const selectedIds = useMemo(
    () => new Set(draftSelected.map((player) => String(player.id))),
    [draftSelected],
  );

  const draftValidation = useMemo(
    () => validateTeamPlayers(draftSelected, region, council),
    [draftSelected, region, council],
  );

  const togglePlayer = (player) => {
    const id = String(player.id);
    setDraftSelected((prev) => {
      if (prev.some((row) => String(row.id) === id)) {
        return prev.filter((row) => String(row.id) !== id);
      }
      return [...prev, player];
    });
  };

  const handleReset = () => {
    setDraftSelected([]);
    setQ("");
    setError("");
  };

  const handleSave = () => {
    if (!draftValidation.valid) {
      setError(draftValidation.message);
      return;
    }
    onSave?.(draftSelected);
    onClose?.();
  };

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title="Add players"
      maxWidth="80vw"
      width="80vw"
      height="80vh"
      fullScreenOnMobile
      contentClassName="flex flex-col !overflow-hidden"
    >
      <div className="flex h-full min-h-0 flex-col gap-3">
        <p className="shrink-0 text-sm text-ink-muted">
          Showing players from{" "}
          <span className="font-semibold text-primary">
            {getRegionLabel(region) || "—"} / {getCouncilLabel(council) || "—"}
          </span>
        </p>

        <TextField
          size="small"
          label="Search players"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          fullWidth
          className="shrink-0"
        />

        {error ? (
          <p className="shrink-0 text-sm text-error">{error}</p>
        ) : null}

        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden pr-1">
          {loading ? (
            <p className="py-10 text-center text-sm text-ink-muted">
              Loading players...
            </p>
          ) : options.length === 0 ? (
            <p className="py-10 text-center text-sm text-ink-muted">
              No players found for this region and council.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {options.map((player) => (
                <PlayerSelectCard
                  key={player.id}
                  player={player}
                  selected={selectedIds.has(String(player.id))}
                  onToggle={() => togglePlayer(player)}
                />
              ))}
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-line pt-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ink-muted">
            {draftSelected.length} selected
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="secondary" onClick={handleReset}>
              Reset
            </Button>
            <Button onClick={handleSave} disabled={!draftValidation.valid}>
              Save players
            </Button>
          </div>
        </div>
      </div>
    </FormModal>
  );
}
