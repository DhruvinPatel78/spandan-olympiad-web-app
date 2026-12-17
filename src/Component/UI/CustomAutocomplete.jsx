import {
  Autocomplete,
  TextField,
  createFilterOptions,
  useMediaQuery,
} from "@mui/material";

const filterAutocompleteOptions = createFilterOptions();

const optionText = (option) => {
  if (typeof option === "string") return option;
  return option?.label || option?.name || option?.value || "";
};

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
  creatable = false,
  noOptionsText = "No options",
  multiple = false,
  size = "medium",
  limitTags = 2,
  selectOnlyOnMobile = false,
}) => {
  // On phones, keep the keyboard closed: the input becomes read-only so the
  // user can only pick from the list.
  const isMobile = useMediaQuery("(max-width:767.95px)");
  const selectOnly = selectOnlyOnMobile && isMobile && !freeSolo;
  const withSelectOnly = (params) => ({
    ...params.slotProps?.htmlInput,
    autoComplete: "off",
    ...(selectOnly ? { readOnly: true, inputMode: "none" } : {}),
  });

  if (multiple) {
    const selectedValues = Array.isArray(value) ? value.map(String) : [];
    const selectedOptions = selectedValues
      .map((item) =>
        options.find(
          (opt) => String(opt.value || "").toLowerCase() === item.toLowerCase(),
        ),
      )
      .filter(Boolean);

    return (
      <Autocomplete
        multiple
        size={size}
        limitTags={limitTags}
        disableCloseOnSelect
        options={options}
        value={selectedOptions}
        disabled={disabled}
        noOptionsText={noOptionsText}
        getOptionLabel={(option) => {
          if (typeof option === "string") return option;
          return option?.label || option?.name || option?.value || "";
        }}
        isOptionEqualToValue={(option, selected) =>
          String(option?.value || "") === String(selected?.value || "")
        }
        onChange={(_event, nextOptions) => {
          onChange?.(
            (nextOptions || []).map((option) =>
              typeof option === "string" ? option : option?.value || "",
            ),
          );
        }}
        renderInput={(params) => (
          <TextField
            {...params}
            name={name}
            size={size}
            label={label}
            placeholder={selectedOptions.length ? "" : placeholder}
            required={required}
            error={Boolean(error)}
            helperText={helperText || undefined}
            onBlur={onBlur}
            slotProps={{
              ...params.slotProps,
              inputLabel: { shrink: true },
              htmlInput: withSelectOnly(params),
            }}
          />
        )}
      />
    );
  }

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
      filterOptions={(opts, params) => {
        const filtered = filterAutocompleteOptions(opts, params);
        if (!creatable) return filtered;
        const input = String(params.inputValue || "")
          .trim()
          .replace(/\s+/g, " ");
        if (!input) return filtered;
        const exists = opts.some(
          (option) =>
            optionText(option).trim().toLowerCase() === input.toLowerCase(),
        );
        if (!exists && filtered.length === 0) {
          filtered.push({
            value: input,
            name: input,
            label: `Add "${input}"`,
            custom: true,
          });
        }
        return filtered;
      }}
      getOptionLabel={(option) => {
        if (typeof option === "string") return option;
        if (option?.custom) return option.value || "";
        return optionText(option);
      }}
      isOptionEqualToValue={(option, selected) => {
        const optVal = typeof option === "string" ? option : option?.value;
        const selVal = typeof selected === "string" ? selected : selected?.value;
        return String(optVal || "") === String(selVal || "");
      }}
      renderOption={(props, option) => {
        const { key, ...optionProps } = props;
        return (
          <li key={key} {...optionProps}>
            {typeof option === "string"
              ? option
              : option?.custom
                ? option.label
                : optionText(option)}
          </li>
        );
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
            htmlInput: withSelectOnly(params),
          }}
        />
      )}
    />
  );
};

export default CustomAutocomplete;
