import { useMemo } from "react";
import Switch from "@mui/material/Switch";
import Button from "./Button";
import CustomSelect from "./CustomSelect";

export default function TeamCaptainControls({
  assignMode,
  onAssignModeChange,
  viceCaptainEnabled,
  onViceCaptainEnabledChange,
  canEnableViceCaptain = false,
  captainName = "",
  viceCaptainName = "",
  onReset,
  disabled = false,
}) {
  const viceCaptainSwitchDisabled = disabled || !canEnableViceCaptain;

  const roleOptions = useMemo(() => {
    const options = [{ value: "captain", label: "Captain" }];
    if (viceCaptainEnabled && canEnableViceCaptain) {
      options.push({ value: "viceCaptain", label: "Vice captain" });
    }
    return options;
  }, [viceCaptainEnabled, canEnableViceCaptain]);

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface-muted/60 p-3">
      <div className="flex flex-wrap items-start gap-3">
        <div className="w-[200px] max-w-full">
          <CustomSelect
            label="Select"
            name="assignMode"
            value={assignMode || ""}
            onChange={(event) =>
              onAssignModeChange?.(event.target.value || null)
            }
            options={roleOptions}
            disabled={disabled}
            placeholder="Select"
            helperText=" "
          />
        </div>
        <Button
          type="button"
          variant="ghost"
          onClick={onReset}
          disabled={disabled}
          className="!px-3 !py-2 !text-sm"
        >
          <span className="md:hidden">Reset</span>
          <span className="hidden md:inline">Reset captain selection</span>
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          className={`inline-flex items-center gap-2 text-sm ${
            viceCaptainSwitchDisabled ? "text-ink-muted" : "text-ink"
          }`}
        >
          <Switch
            checked={viceCaptainEnabled && canEnableViceCaptain}
            onChange={(event) =>
              onViceCaptainEnabledChange?.(event.target.checked)
            }
            disabled={viceCaptainSwitchDisabled}
            size="small"
            color="primary"
          />
          Enable vice captain
          {!canEnableViceCaptain ? (
            <span className="text-xs text-ink-muted">(needs 2+ players)</span>
          ) : null}
        </label>
      </div>

      <div className="flex flex-col gap-1 text-sm text-ink-muted">
        <p>
          Captain:{" "}
          <span className="font-semibold text-ink">
            {captainName || "Not selected"}
          </span>
        </p>
        {viceCaptainEnabled ? (
          <p>
            Vice captain:{" "}
            <span className="font-semibold text-ink">
              {viceCaptainName || "Not selected"}
            </span>
          </p>
        ) : null}
        {assignMode ? (
          <p className="text-primary">
            {assignMode === "captain"
              ? "Click a selected player to set as captain."
              : "Click a selected player to set as vice captain."}
          </p>
        ) : (
          <p>Select Captain or Vice captain, from players below.</p>
        )}
      </div>
    </div>
  );
}
