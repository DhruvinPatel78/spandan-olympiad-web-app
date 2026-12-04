import { useState } from "react";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import AppModal from "./AppModal";
import Button from "./Button";

export const getDeleteDescription = (name) =>
  name
    ? `Are you sure you want to delete "${name}"? This action cannot be undone.`
    : "Are you sure you want to delete this? This action cannot be undone.";

/** Confirmation modal for destructive actions such as deleting a record. */
export default function ConfirmModal({
  open,
  title = "Are you sure?",
  description = "Are you sure you want to delete this? This action cannot be undone.",
  confirmText = "Delete",
  confirmVariant = "danger",
  cancelText = "Cancel",
  onClose,
  onConfirm,
}) {
  const [busy, setBusy] = useState(false);

  const handleClose = () => {
    if (busy) return;
    onClose?.();
  };

  const handleConfirm = async () => {
    try {
      setBusy(true);
      await onConfirm?.();
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppModal open={Boolean(open)} onClose={handleClose}>
      <div className="p-4 sm:p-5">
        <div className="flex flex-col items-center gap-3 text-center">
          <WarningAmberRoundedIcon
            className="text-primary"
            sx={{ fontSize: 36 }}
          />
          <span className="break-words text-xl font-semibold text-primary">
            {title}
          </span>
          <p className="break-words text-sm text-ink-muted">{description}</p>
        </div>
        <div className="mt-6 flex flex-col-reverse justify-center gap-3 md:flex-row">
          <Button
            variant="secondary"
            className="w-full"
            onClick={handleClose}
            disabled={busy}
          >
            {cancelText}
          </Button>
          <Button
            variant={confirmVariant}
            className="w-full"
            onClick={handleConfirm}
            disabled={busy}
            loading={busy}
          >
            {confirmText}
          </Button>
        </div>
      </div>
    </AppModal>
  );
}
