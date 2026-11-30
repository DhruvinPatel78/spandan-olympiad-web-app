import { TextField } from "@mui/material";

const CustomInput = ({
  label,
  name,
  value,
  onChange,
  onBlur,
  error,
  helperText,
  type = "text",
  placeholder,
  multiline = false,
  rows = 3,
  disabled = false,
  required = false,
}) => (
  <TextField
    label={label}
    name={name}
    value={value ?? ""}
    onChange={onChange}
    onBlur={onBlur}
    error={Boolean(error)}
    helperText={helperText || " "}
    type={type}
    placeholder={placeholder}
    multiline={multiline}
    rows={multiline ? rows : undefined}
    disabled={disabled}
    required={required}
  />
);

export default CustomInput;
