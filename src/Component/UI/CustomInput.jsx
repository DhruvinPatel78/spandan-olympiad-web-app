import { useState } from "react";
import { IconButton, InputAdornment, TextField } from "@mui/material";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";

const FieldLabel = ({ htmlFor, label, required, error }) => (
  <label
    htmlFor={htmlFor}
    className={`mb-1.5 block text-[13px] font-medium ${
      error ? "text-error" : "text-ink-muted"
    }`}
  >
    {label}
    {required ? <span className="text-error"> *</span> : null}
  </label>
);

const FieldHint = ({ error, helperText }) => (
  <p
    className={`mt-1 min-h-[20px] text-xs ${
      error ? "text-error" : "text-ink-muted"
    }`}
  >
    {helperText || " "}
  </p>
);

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
  success = false,
  autoComplete,
  inputMode,
  onKeyDown,
  min,
  max,
  maxLength,
}) => {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === "password";
  const isDate = type === "date" || type === "datetime-local";
  const isFile = type === "file";

  if (isFile) {
    const fileName = typeof value === "string" ? value : value?.name || "";
    return (
      <div className="w-full">
        <FieldLabel
          htmlFor={name}
          label={label}
          required={required}
          error={error}
        />
        <label
          htmlFor={name}
          className={`flex min-h-[40px] cursor-pointer items-center justify-between gap-3 rounded-[10px] border bg-white px-3 py-2 text-sm transition hover:border-primary ${
            error ? "border-error" : "border-line"
          } ${disabled ? "pointer-events-none opacity-60" : ""}`}
        >
          <span className={`truncate ${fileName ? "text-ink" : "text-ink-muted"}`}>
            {fileName || "No file chosen"}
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
        <FieldHint error={error} helperText={helperText} />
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
      onKeyDown={onKeyDown}
      error={Boolean(error)}
      helperText={helperText || " "}
      type={isPassword ? (showPassword ? "text" : "password") : type}
      placeholder={placeholder}
      multiline={multiline}
      rows={multiline ? rows : undefined}
      disabled={disabled}
      required={required}
      autoComplete={autoComplete}
      InputLabelProps={isDate ? { shrink: true } : undefined}
      slotProps={{
        inputLabel: isDate ? { shrink: true } : undefined,
        htmlInput: {
          ...(inputMode ? { inputMode } : {}),
          ...(min !== undefined ? { min } : {}),
          ...(max !== undefined ? { max } : {}),
          ...(maxLength !== undefined ? { maxLength } : {}),
        },
        formHelperText:
          success && !error
            ? { sx: { color: "var(--color-success)", fontWeight: 600 } }
            : undefined,
        input: isPassword
          ? {
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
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
          : undefined,
      }}
    />
  );
};

export default CustomInput;
