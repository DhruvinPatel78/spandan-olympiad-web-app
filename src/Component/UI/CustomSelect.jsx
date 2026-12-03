import { MenuItem, TextField } from "@mui/material";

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
}) => (
  <TextField
    select
    label={label}
    name={name}
    value={value ?? ""}
    onChange={onChange}
    onBlur={onBlur}
    error={Boolean(error)}
    helperText={helperText || " "}
    disabled={disabled}
    required={required}
    slotProps={{
      inputLabel: { shrink: true },
      select: {
        displayEmpty: true,
        renderValue: (selected) => {
          if (!selected) {
            return <span className="text-ink-muted">{placeholder}</span>;
          }
          const match = options.find((opt) => opt.value === selected);
          return match?.label || selected;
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
  </TextField>
);

export default CustomSelect;
