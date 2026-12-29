import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import CloseIcon from "@mui/icons-material/Close";
import PictureAsPdfOutlinedIcon from "@mui/icons-material/PictureAsPdfOutlined";
import TableChartOutlinedIcon from "@mui/icons-material/TableChartOutlined";
import AppModal from "./AppModal";
import Button from "./Button";
import LoadingSpinner from "./LoadingSpinner";

/** Displays a labeled read-only detail field inside DetailModal. */
function DetailItem({ label, value, fullWidth = false, compact = false, className = "" }) {
  const spanClass = fullWidth
    ? compact
      ? "col-span-2 sm:col-span-3"
      : "sm:col-span-2"
    : "";
  return (
    <div className={`min-w-0 ${spanClass} ${className}`}>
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
  fullScreen = false,
  fullScreenOnMobile = false,
  topContent = null,
  // Rendered between the title and the tabs (fixed, not scrolled).
  headerContent = null,
  bottomContent = null,
  scrollBottomOnly = false,
  stickyHeader = false,
  inlineBadge = false,
  tabs = null,
  compact = false,
  exportable = true,
  exportRecordType = "default",
  exportItems = null,
  exportImages = [],
  exportExtraTables = [],
  exportMeta = null,
  prepareExport = null,
  exportPdf = null,
  loading = false,
  loadingText = "Loading...",
  footerActions = null,
  footerNotice = "",
  children,
}) {
  const { user } = useSelector((state) => state.auth);
  const [exporting, setExporting] = useState("");
  const [exportError, setExportError] = useState("");
  const hasTabs = Array.isArray(tabs) && tabs.length > 0;
  const itemsAboveTabs =
    hasTabs &&
    items.length > 0 &&
    tabs.every((tab) => tab.content != null);
  const scrollBottomOnlyDesktop = scrollBottomOnly && !stickyHeader;
  const [activeTab, setActiveTab] = useState(tabs?.[0]?.id || "");

  useEffect(() => {
    if (!open || !hasTabs) return;
    setActiveTab(tabs[0].id);
  }, [open, hasTabs, tabs?.[0]?.id]);

  const handleExport = async (format) => {
    setExporting(format);
    setExportError("");
    try {
      const prepared =
        typeof prepareExport === "function" ? await prepareExport(format) : null;
      const {
        extraTables: preparedExtraTables,
        meta: preparedMeta,
        ...preparedRest
      } = prepared || {};
      const payload = {
        recordType: exportRecordType,
        title: title || "Record Details",
        subtitle,
        badge,
        items: exportItems || items,
        images: exportImages,
        extraTables: Array.isArray(preparedExtraTables)
          ? preparedExtraTables
          : exportExtraTables,
        meta: {
          ...(exportMeta || {}),
          ...(preparedMeta || {}),
          ...preparedRest,
        },
        generatedBy: user?.name || user?.userName || "Portal Staff",
      };
      if (format === "pdf") {
        if (typeof exportPdf === "function") {
          await exportPdf(payload);
        } else {
          const { exportRecordToPDF } = await import(
            "../../util/export/exportPDF"
          );
          await exportRecordToPDF(payload);
        }
      } else {
        const { exportRecordToExcel } = await import(
          "../../util/export/exportExcel"
        );
        await exportRecordToExcel(payload);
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

  const badgePill = badge ? (
    <span
      className={`inline-block rounded-full bg-primary-soft px-2.5 py-1 text-[11px] font-semibold tracking-wide text-primary ${
        inlineBadge ? "shrink-0" : "mt-2"
      }`}
    >
      {badge}
    </span>
  ) : null;

  const titleBlock = (
    <div className={compact && topContent ? "min-w-0 flex-1" : "min-w-0 pr-8"}>
      {inlineBadge ? (
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="break-words text-lg font-semibold leading-snug text-primary">
            {title}
          </h2>
          {badgePill}
        </div>
      ) : (
        <h2 className="break-words text-lg font-semibold leading-snug text-primary">
          {title}
        </h2>
      )}
      {subtitle ? (
        <p className="mt-1 break-words text-sm capitalize text-ink-muted">
          {subtitle}
        </p>
      ) : null}
      {!inlineBadge ? badgePill : null}
    </div>
  );

  const exportSection =
    !loading && exportable && (exportItems || items).length > 0 ? (
      <div
        className={`shrink-0 border-t border-line ${compact ? "pt-3" : "pt-4"}${
          scrollBottomOnlyDesktop ? " md:mt-3" : ""
        }`}
      >
        {footerNotice ? (
          <p className="mb-2 text-right text-sm text-error">{footerNotice}</p>
        ) : null}
        {exportError ? (
          <p className="mb-2 text-right text-xs text-red-600">{exportError}</p>
        ) : null}
        <div className="flex flex-wrap items-center justify-end gap-2">
          {footerActions}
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
    ) : null;

  const infoBody = loading ? (
    <LoadingSpinner label={loadingText} />
  ) : (
    <>
      <div
        className={`grid ${
          compact
            ? "grid-cols-2 gap-x-5 gap-y-2.5 sm:grid-cols-3"
            : "grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2"
        } ${hasTabs ? "pt-1" : compact ? "pt-3" : "pt-4"} ${
          scrollBottomOnlyDesktop ? "md:shrink-0" : ""
        }`}
      >
        {items.map((item) => (
          <DetailItem
            key={item.label}
            label={item.label}
            value={item.value || "—"}
            fullWidth={item.fullWidth}
            compact={compact}
          />
        ))}
        {children}
      </div>

      {bottomContent ? (
        <div
          className={`border-t border-line ${
            compact ? "mt-3 pt-3" : "mt-5 pt-5"
          } ${
            scrollBottomOnlyDesktop
              ? "md:flex md:min-h-0 md:flex-auto md:flex-col"
              : ""
          }`}
        >
          {bottomContent}
        </div>
      ) : null}
    </>
  );

  const activeTabConfig = hasTabs
    ? tabs.find((tab) => tab.id === activeTab) || tabs[0]
    : null;
  const detailsBody = hasTabs
    ? activeTabConfig?.content != null
      ? activeTabConfig.content
      : infoBody
    : infoBody;

  return (
    <AppModal
      open={Boolean(open)}
      onClose={onClose}
      maxWidth={maxWidth}
      fullScreen={fullScreen}
      fullScreenOnMobile={fullScreenOnMobile}
      className={`min-h-0 flex-1 overflow-hidden overscroll-contain ${
        compact ? "p-4 pt-5 sm:p-5" : "p-4 pt-6 sm:p-6 sm:pt-7"
      }`}
    >
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute right-3 top-3 z-10 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md p-2 text-primary hover:bg-primary-soft md:right-4 md:top-4 md:min-h-0 md:min-w-0 md:p-1"
      >
        <CloseIcon fontSize="small" />
      </button>

      {compact && topContent ? (
        <div className="flex shrink-0 items-center gap-4 pr-8">
          <div className="shrink-0">{topContent}</div>
          {titleBlock}
        </div>
      ) : (
        <>
          {topContent ? (
            <div className="mb-4 shrink-0 pr-8">{topContent}</div>
          ) : null}
          <div className="shrink-0">{titleBlock}</div>
        </>
      )}
      {itemsAboveTabs ? (
        <div className="mt-3 grid shrink-0 grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-3">
          {items.map((item) => (
            <DetailItem
              key={item.label}
              label={item.label}
              value={item.value || "—"}
              compact
            />
          ))}
        </div>
      ) : null}
      {headerContent ? (
        <div className="mt-3 min-w-0 shrink-0">{headerContent}</div>
      ) : null}

      {hasTabs ? (
        <div
          className="mt-4 flex min-w-0 shrink-0 flex-wrap gap-1 border-b border-line"
          role="tablist"
          aria-label="Detail sections"
        >
          {tabs.map((tab) => {
            const selected = (activeTabConfig?.id || "") === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`-mb-px px-3 py-2 text-sm font-semibold transition ${
                  selected
                    ? "border-b-2 border-primary text-primary"
                    : "border-b-2 border-transparent text-ink-muted hover:text-primary"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      ) : null}

          <div
            className={`min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain ${
              hasTabs
                ? "mt-0"
                : `${compact ? "mt-3" : "mt-4"} border-t border-line`
            } ${
              scrollBottomOnlyDesktop
                ? "md:flex md:flex-col md:overflow-hidden"
                : ""
            }`}
          >
            {scrollBottomOnlyDesktop ? (
              <div className="min-w-0 pb-4 md:flex md:min-h-0 md:flex-1 md:flex-col md:pb-0">
                {detailsBody}
              </div>
            ) : (
              <div className={hasTabs ? "min-w-0 py-4" : "min-w-0 pb-4"}>{detailsBody}</div>
            )}
          </div>
          {exportSection}
    </AppModal>
  );
}
