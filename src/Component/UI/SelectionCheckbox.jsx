const CheckMark = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path
      d="M2.4 6.2 4.8 8.5 9.6 3.6"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export default function SelectionCheckbox({
  checked = false,
  indeterminate = false,
  onChange,
  label = "Select",
  className = "",
}) {
  const active = checked || indeterminate;

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={indeterminate ? "mixed" : checked}
      aria-label={label}
      onClick={(event) => {
        event.stopPropagation();
        onChange?.();
      }}
      className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-[6px] border-2 transition ${
        active
          ? "border-primary bg-primary text-white"
          : "border-[#cbbdce] bg-white text-transparent"
      } ${className}`}
    >
      {indeterminate ? (
        <span className="block h-0.5 w-2.5 rounded-full bg-white" />
      ) : (
        <CheckMark />
      )}
    </button>
  );
}
