import Button from "./Button";
import CustomSelect from "./CustomSelect";

const roleOptions = [
  { value: "captain", label: "Captain" },
  { value: "viceCaptain", label: "Vice captain" },
];

export default function TeamCaptainControls({
  assignMode,
  onAssignModeChange,
  captainName = "",
  viceCaptainName = "",
  onReset,
  disabled = false,
}) {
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

      <div className="flex flex-col gap-1 text-sm text-ink-muted">
        <p>
          Captain:{" "}
          <span className="font-semibold text-ink">
            {captainName || "Not selected"}
          </span>
        </p>
        <p>
          Vice captain:{" "}
          <span className="font-semibold text-ink">
            {viceCaptainName || "Not selected"}
          </span>
        </p>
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
