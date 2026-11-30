import { useState } from "react";
import { IconButton, InputAdornment, TextField } from "@mui/material";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";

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
}) => {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === "password";
  const isDate = type === "date";
  const isFile = type === "file";

  if (isFile) {
    const fileName = typeof value === "string" ? value : value?.name || "";
    return (
      <div className="mb-[3px] w-full">
        <label
          htmlFor={name}
          className={`mb-1 block text-[13px] font-medium ${
            error ? "text-error" : "text-ink-muted"
          }`}
        >
          {label}
          {required ? " *" : ""}
        </label>
        <label
          htmlFor={name}
          className={`flex min-h-[40px] cursor-pointer items-center justify-between gap-3 rounded-[10px] border bg-white px-3 py-2 text-sm transition hover:border-primary ${
            error ? "border-error" : "border-line"
          } ${disabled ? "pointer-events-none opacity-60" : ""}`}
        >
          <span className="truncate text-ink">
            {fileName || "Choose file"}
          </span>
          <span className="shrink-0 rounded-md bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary">
            Browse
          </span>
          <input
            id={name}
            name={name}
            type="file"
            accept="image/*,.pdf"
            disabled={disabled}
            className="sr-only"
            onChange={onChange}
            onBlur={onBlur}
          />
        </label>
        <p
          className={`mt-1 min-h-[20px] text-xs ${
            error ? "text-error" : "text-ink-muted"
          }`}
        >
          {helperText || " "}
        </p>
      </div>
    );
  }

  return (
    <TextField
      label={label}
      name={name}
      value={value ?? ""}
      onChange={onChange}
      onBlur={onBlur}
      error={Boolean(error)}
      helperText={helperText || " "}
      type={isPassword ? (showPassword ? "text" : "password") : type}
      placeholder={placeholder}
      multiline={multiline}
      rows={multiline ? rows : undefined}
      disabled={disabled}
      required={required}
      InputLabelProps={isDate ? { shrink: true } : undefined}
      InputProps={
        isPassword
          ? {
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((prev) => !prev)}
                    edge="end"
                    size="small"
                    tabIndex={-1}
                  >
                    {showPassword ? (
                      <VisibilityOffOutlinedIcon fontSize="small" />
                    ) : (
                      <VisibilityOutlinedIcon fontSize="small" />
                    )}
                  </IconButton>
                </InputAdornment>
              ),
            }
          : undefined
      }
    />
  );
};

export default CustomInput;
