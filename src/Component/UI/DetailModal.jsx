import { useState } from "react";
import { useSelector } from "react-redux";
import CloseIcon from "@mui/icons-material/Close";
import PictureAsPdfOutlinedIcon from "@mui/icons-material/PictureAsPdfOutlined";
import TableChartOutlinedIcon from "@mui/icons-material/TableChartOutlined";
import AppModal from "./AppModal";
import Button from "./Button";

/** Displays a labeled read-only detail field inside DetailModal. */
function DetailItem({ label, value, fullWidth = false, className = "" }) {
  return (
    <div className={`min-w-0 ${fullWidth ? "sm:col-span-2" : ""} ${className}`}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
        {label}
      </p>
      <div className="mt-0.5 break-words text-sm text-primary">
        {value ?? "—"}
      </div>
    </div>
  );
}

/** Read-only record detail modal with name on left, close on right, details in body, and PDF/Excel export. */
export default function DetailModal({
  open,
  onClose,
  title,
  subtitle = "",
  badge,
  items = [],
  maxWidth = "560px",
  fullScreenOnMobile = false,
  topContent = null,
  bottomContent = null,
  exportable = true,
  exportRecordType = "default",
  exportImages = [],
  exportExtraTables = [],
  exportMeta = null,
  prepareExport = null,
  children,
}) {
  const { user } = useSelector((state) => state.auth);
  const [exporting, setExporting] = useState("");
  const [exportError, setExportError] = useState("");

  const handleExport = async (format) => {
    setExporting(format);
    setExportError("");
    try {
      const prepared =
        typeof prepareExport === "function" ? await prepareExport(format) : null;
      const payload = {
        recordType: exportRecordType,
        title: title || "Record Details",
        subtitle,
        badge,
        items,
        images: exportImages,
        extraTables: exportExtraTables,
        meta: {
          ...(exportMeta || {}),
          ...(prepared || {}),
        },
        generatedBy: user?.name || user?.userName || "Portal Staff",
      };
      if (format === "pdf") {
        const { exportRecordToPDF } = await import(
          "../../util/export/exportPDF"
        );
        await exportRecordToPDF(payload);
      } else {
        const { exportRecordToExcel } = await import(
          "../../util/export/exportExcel"
        );
        exportRecordToExcel(payload);
      }
    } catch (err) {
      console.error("record-export-failed", err);
      setExportError(
        err?.message || "Could not export file. Please try again.",
      );
    } finally {
      setExporting("");
    }
  };

  return (
    <AppModal
      open={Boolean(open)}
      onClose={onClose}
      maxWidth={maxWidth}
      fullScreenOnMobile={fullScreenOnMobile}
      className={`${
        fullScreenOnMobile
          ? "min-h-0 flex-1 overflow-y-auto overscroll-contain"
          : "max-h-[min(90dvh,90vh)] overflow-auto"
      } p-4 pt-6 sm:p-6 sm:pt-7`}
    >
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute right-3 top-3 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md p-2 text-primary hover:bg-primary-soft md:right-4 md:top-4 md:min-h-0 md:min-w-0 md:p-1"
      >
        <CloseIcon fontSize="small" />
      </button>

      {topContent ? <div className="mb-4 pr-8">{topContent}</div> : null}

      <div className="min-w-0 pr-8">
        <h2 className="break-words text-lg font-semibold leading-snug text-primary">
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-1 break-words text-sm capitalize text-ink-muted">
            {subtitle}
          </p>
        ) : null}
        {badge ? (
          <span className="mt-2 inline-block rounded-full bg-primary-soft px-2.5 py-1 text-[11px] font-semibold tracking-wide text-primary">
            {badge}
          </span>
        ) : null}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-x-8 gap-y-4 border-t border-line pt-4 sm:grid-cols-2">
        {items.map((item) => (
          <DetailItem
            key={item.label}
            label={item.label}
            value={item.value || "—"}
            fullWidth={item.fullWidth}
          />
        ))}
        {children}
      </div>

      {bottomContent ? (
        <div className="mt-5 border-t border-line pt-5">{bottomContent}</div>
      ) : null}

      {exportable && items.length > 0 ? (
        <div className="mt-5 border-t border-line pt-4">
          {exportError ? (
            <p className="mb-2 text-right text-xs text-red-600">
              {exportError}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              variant="secondary"
              loading={exporting === "pdf"}
              disabled={Boolean(exporting)}
              icon={<PictureAsPdfOutlinedIcon fontSize="small" />}
              onClick={() => handleExport("pdf")}
            >
              Export PDF
            </Button>
            <Button
              variant="secondary"
              loading={exporting === "excel"}
              disabled={Boolean(exporting)}
              icon={<TableChartOutlinedIcon fontSize="small" />}
              onClick={() => handleExport("excel")}
            >
              Export Excel
            </Button>
          </div>
        </div>
      ) : null}
    </AppModal>
  );
}
