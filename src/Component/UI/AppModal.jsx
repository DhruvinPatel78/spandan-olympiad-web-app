import { Modal, Paper } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";

export default function AppModal({
  open,
  onClose,
  children,
  className = "",
  maxWidth = "480px",
  disableAutoFocus = false,
}) {
  const handleClose = (_event, reason) => {
    if (reason === "backdropClick") return;
    onClose?.();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      disableAutoFocus={disableAutoFocus}
      className="flex items-end justify-center p-0 md:items-center md:p-4"
      sx={{
        "& .MuiModal-backdrop": {
          background: "rgba(107, 26, 120, 0.32) !important",
          backdropFilter: "blur(4px)",
        },
      }}
    >
      <Paper
        elevation={0}
        className="app-modal-paper !max-h-[min(92dvh,92vh)] w-full overflow-hidden !rounded-t-2xl outline-none md:!rounded-xl"
        sx={{
          maxWidth,
          boxShadow: "0 16px 48px rgba(107, 26, 120, 0.18)",
          "@media (max-width: 767.95px)": {
            maxWidth: "100%",
            width: "100%",
          },
        }}
      >
        <div className={`relative ${className}`}>{children}</div>
      </Paper>
    </Modal>
  );
}

export function FormModal({
  open,
  onClose,
  title,
  children,
  maxWidth = "600px",
  className = "",
  disableAutoFocus = false,
}) {
  return (
    <AppModal
      open={Boolean(open)}
      onClose={onClose}
      maxWidth={maxWidth}
      disableAutoFocus={disableAutoFocus}
      className={`max-h-[min(92dvh,92vh)] overflow-y-auto p-4 pb-5 ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="min-w-0 break-words pr-2 text-lg font-semibold leading-snug text-primary">
          {title}
        </h2>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-md p-2 text-primary hover:bg-primary-soft md:min-h-0 md:min-w-0 md:p-1"
        >
          <CloseIcon fontSize="small" />
        </button>
      </div>
      <div className="mt-3">{children}</div>
    </AppModal>
  );
}
