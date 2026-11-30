import { CircularProgress, IconButton } from "@mui/material";

const variants = {
  primary:
    "bg-primary text-white hover:bg-primary-hover border border-transparent",
  secondary:
    "bg-white text-primary border border-line hover:border-primary hover:bg-primary-soft",
  ghost:
    "bg-transparent text-primary border border-transparent hover:bg-primary-soft",
  danger: "bg-error text-white hover:bg-[#b91c1c] border border-transparent",
};

export default function Button({
  children,
  variant = "primary",
  type = "button",
  className = "",
  disabled = false,
  loading = false,
  icon = null,
  fullWidth = false,
  ...rest
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 disabled:cursor-not-allowed disabled:opacity-50 md:h-10 ${
        fullWidth ? "w-full" : ""
      } ${variants[variant] || variants.primary} ${className}`}
      {...rest}
    >
      {loading ? <CircularProgress size={16} color="inherit" /> : icon}
      {loading ? null : children}
    </button>
  );
}

export function IconBtn({ className = "", children, ...rest }) {
  return (
    <IconButton
      className={`!h-11 !w-11 !rounded-lg !border !border-solid !border-line !bg-surface-muted !text-primary hover:!bg-line md:!h-9 md:!w-9 ${className}`}
      {...rest}
    >
      {children}
    </IconButton>
  );
}

export function FilterActions({
  onSubmit,
  onReset,
  showReset = false,
  submitLabel = "Apply",
  resetLabel = "Reset",
  loading = false,
}) {
  return (
    <div className="flex w-full flex-col-reverse items-stretch gap-2 md:w-auto md:flex-row md:flex-wrap md:items-center">
      <Button
        type="button"
        onClick={onSubmit}
        loading={loading}
        className="max-md:w-full"
      >
        {submitLabel}
      </Button>
      {showReset ? (
        <Button
          type="button"
          variant="secondary"
          onClick={onReset}
          className="max-md:w-full"
        >
          {resetLabel}
        </Button>
      ) : null}
    </div>
  );
}
