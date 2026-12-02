import { Autocomplete, TextField } from "@mui/material";

const CustomAutocomplete = ({
  label,
  name,
  value,
  onChange,
  onBlur,
  error,
  helperText,
  options = [],
  disabled = false,
  readOnly = false,
  required = false,
  placeholder = "Select",
  freeSolo = false,
  noOptionsText = "No options",
}) => {
  const stringValue = String(value ?? "").trim();
  const matchedOption =
    options.find(
      (opt) =>
        opt.value === value ||
        String(opt.value || "").toLowerCase() === stringValue.toLowerCase(),
    ) || null;

  const currentValue = freeSolo
    ? matchedOption || (value ? String(value) : null)
    : matchedOption ||
      (stringValue
        ? { value: stringValue, name: stringValue, label: stringValue }
        : null);

  return (
    <Autocomplete
      freeSolo={freeSolo}
      autoHighlight
      options={options}
      value={currentValue}
      disabled={disabled}
      readOnly={readOnly}
      open={readOnly ? false : undefined}
      forcePopupIcon={!readOnly}
      noOptionsText={noOptionsText}
      getOptionLabel={(option) => {
        if (typeof option === "string") return option;
        return option?.label || option?.name || option?.value || "";
      }}
      isOptionEqualToValue={(option, selected) => {
        const optVal = typeof option === "string" ? option : option?.value;
        const selVal = typeof selected === "string" ? selected : selected?.value;
        return String(optVal || "") === String(selVal || "");
      }}
      onChange={(_event, nextOption) => {
        if (readOnly) return;
        if (typeof nextOption === "string") {
          onChange?.(nextOption);
          return;
        }
        onChange?.(nextOption?.value || "");
      }}
      onInputChange={(_event, nextInput, reason) => {
        if (freeSolo && (reason === "input" || reason === "clear")) {
          onChange?.(nextInput);
        }
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          name={name}
          label={label}
          placeholder={placeholder}
          required={required}
          error={Boolean(error)}
          helperText={helperText || " "}
          onBlur={onBlur}
          slotProps={{
            ...params.slotProps,
            inputLabel: { shrink: true },
          }}
        />
      )}
    />
  );
};

export default CustomAutocomplete;
