import { MenuItem, TextField } from "@mui/material";

const ACTION_VALUE = "__custom_select_action__";

const CustomSelect = ({
  label,
  name,
  value,
  onChange,
  onBlur,
  error,
  helperText,
  options = [],
  disabled = false,
  required = false,
  placeholder = "Select",
  actionLabel,
  onAction,
}) => (
  <TextField
    select
    label={label}
    name={name}
    value={value ?? ""}
    onChange={(event) => {
      if (onAction && event.target.value === ACTION_VALUE) {
        onAction();
        return;
      }
      onChange?.(event);
    }}
    onBlur={onBlur}
    error={Boolean(error)}
    helperText={helperText === undefined ? " " : helperText || undefined}
    disabled={disabled}
    required={required}
    slotProps={{
      inputLabel: { shrink: true },
      select: {
        displayEmpty: true,
        MenuProps: {
          slotProps: {
            paper: {
              sx: { maxHeight: "min(280px, 45vh)" },
            },
          },
        },
        renderValue: (selected) => {
          if (!selected || selected === ACTION_VALUE) {
            return <span className="text-ink-muted">{placeholder}</span>;
          }
          const selectedId = String(selected);
          const match = options.find(
            (opt) => String(opt.value) === selectedId,
          );
          return match?.label || selectedId;
        },
      },
    }}
  >
    <MenuItem value="">
      <em>{placeholder}</em>
    </MenuItem>
    {options.map((opt) => (
      <MenuItem key={opt.value} value={opt.value}>
        {opt.label}
      </MenuItem>
    ))}
    {onAction && actionLabel ? (
      <MenuItem value={ACTION_VALUE} sx={{ fontWeight: 600, color: "primary.main" }}>
        {actionLabel}
      </MenuItem>
    ) : null}
  </TextField>
);

export default CustomSelect;
