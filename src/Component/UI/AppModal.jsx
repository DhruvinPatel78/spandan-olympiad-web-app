import { Modal, Paper } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";

export default function AppModal({
  open,
  onClose,
  children,
  className = "",
  maxWidth = "480px",
  width,
  height,
  fullScreen = false,
  fullScreenOnMobile = false,
  paperClassName = "",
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
      className={`flex justify-center p-0 ${
        fullScreen
          ? "items-stretch"
          : `md:items-center md:px-4 md:py-8 ${
              fullScreenOnMobile ? "items-stretch" : "items-end"
            }`
      }`}
      sx={{
        "& .MuiModal-backdrop": {
          background: "rgba(107, 26, 120, 0.32) !important",
          backdropFilter: "blur(4px)",
        },
      }}
    >
      <Paper
        elevation={0}
        className={`app-modal-paper flex w-full flex-col overflow-hidden outline-none ${
          fullScreen
            ? "!rounded-none !max-h-[100dvh]"
            : fullScreenOnMobile
              ? `!rounded-none !max-h-[100dvh] md:!rounded-xl ${
                  height ? "" : "md:!max-h-[calc(100dvh-4rem)]"
                }`
              : `!rounded-t-2xl md:!rounded-xl ${
                  height
                    ? ""
                    : "!max-h-[min(92dvh,92vh)] md:!max-h-[calc(100dvh-4rem)]"
                }`
        } ${paperClassName}`}
        sx={{
          maxWidth: fullScreen ? "100%" : maxWidth,
          width: fullScreen ? "100%" : width || undefined,
          height: fullScreen ? "100dvh" : height || undefined,
          maxHeight: fullScreen ? "100dvh" : height || undefined,
          boxShadow: "0 16px 48px rgba(107, 26, 120, 0.18)",
          "@media (max-width: 767.95px)": fullScreen || fullScreenOnMobile
            ? {
                maxWidth: "100%",
                width: "100%",
                height: "100dvh",
                maxHeight: "100dvh",
                borderRadius: 0,
              }
            : {
                maxWidth: width ? width : "100%",
                width: width || "100%",
                height: height || undefined,
                maxHeight: height || undefined,
                borderBottomLeftRadius: 0,
                borderBottomRightRadius: 0,
              },
        }}
      >
        <div className={`relative flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden ${className}`}>
          {children}
        </div>
      </Paper>
    </Modal>
  );
}

export function FormModal({
  open,
  onClose,
  title,
  children,
  footer = null,
  maxWidth = "600px",
  width,
  height,
  fullScreen = false,
  fullScreenOnMobile = false,
  className = "",
  contentClassName = "",
  disableAutoFocus = false,
}) {
  return (
    <AppModal
      open={Boolean(open)}
      onClose={onClose}
      maxWidth={maxWidth}
      width={width}
      height={height}
      fullScreen={fullScreen}
      fullScreenOnMobile={fullScreenOnMobile}
      disableAutoFocus={disableAutoFocus}
      className={`flex min-h-0 flex-1 flex-col overflow-hidden p-4 pb-5 ${className}`}
    >
      <div className="flex shrink-0 items-start justify-between gap-3">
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
      <div
        className={`mt-3 pt-3 min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain ${contentClassName}`}
      >
        {children}
      </div>
      {footer ? (
        <div className="mt-3 flex shrink-0 flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
          {footer}
        </div>
      ) : null}
    </AppModal>
  );
}
