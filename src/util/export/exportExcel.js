import XLSX from "xlsx-js-style";
import { EXCEL_COLORS, EXPORT_BRAND } from "./exportConfig";
import { buildFileName, formatDateTime } from "./exportHelpers";
import { throwIfAborted } from "./exportService";

const THIN_BORDER = {
  top: { style: "thin", color: { rgb: EXCEL_COLORS.border } },
  bottom: { style: "thin", color: { rgb: EXCEL_COLORS.border } },
  left: { style: "thin", color: { rgb: EXCEL_COLORS.border } },
  right: { style: "thin", color: { rgb: EXCEL_COLORS.border } },
};

const STYLES = {
  titleBanner: {
    font: { bold: true, sz: 15, color: { rgb: EXCEL_COLORS.white }, name: "Calibri" },
    fill: { fgColor: { rgb: EXCEL_COLORS.maroon } },
    alignment: { horizontal: "center", vertical: "center" },
  },
  subBanner: {
    font: { bold: true, sz: 10.5, color: { rgb: EXCEL_COLORS.maroonDark }, name: "Calibri" },
    fill: { fgColor: { rgb: EXCEL_COLORS.goldSoft } },
    alignment: { horizontal: "center", vertical: "center" },
    border: {
      bottom: { style: "medium", color: { rgb: EXCEL_COLORS.gold } },
    },
  },
  sectionHeading: {
    font: { bold: true, sz: 11.5, color: { rgb: EXCEL_COLORS.maroon }, name: "Calibri" },
    fill: { fgColor: { rgb: EXCEL_COLORS.goldSoft } },
    alignment: { horizontal: "left", vertical: "center" },
    border: THIN_BORDER,
  },
  tableHeader: {
    font: { bold: true, sz: 10.5, color: { rgb: EXCEL_COLORS.white }, name: "Calibri" },
    fill: { fgColor: { rgb: EXCEL_COLORS.maroon } },
    alignment: { horizontal: "center", vertical: "center", wrapText: true },
    border: THIN_BORDER,
  },
  cell: {
    font: { sz: 10, color: { rgb: EXCEL_COLORS.ink }, name: "Calibri" },
    alignment: { horizontal: "left", vertical: "center", wrapText: true },
    border: THIN_BORDER,
  },
  cellAlt: {
    font: { sz: 10, color: { rgb: EXCEL_COLORS.ink }, name: "Calibri" },
    fill: { fgColor: { rgb: EXCEL_COLORS.rowAlt } },
    alignment: { horizontal: "left", vertical: "center", wrapText: true },
    border: THIN_BORDER,
  },
  cellCenter: {
    font: { sz: 10, color: { rgb: EXCEL_COLORS.ink }, name: "Calibri" },
    alignment: { horizontal: "center", vertical: "center", wrapText: true },
    border: THIN_BORDER,
  },
  cellCenterAlt: {
    font: { sz: 10, color: { rgb: EXCEL_COLORS.ink }, name: "Calibri" },
    fill: { fgColor: { rgb: EXCEL_COLORS.rowAlt } },
    alignment: { horizontal: "center", vertical: "center", wrapText: true },
    border: THIN_BORDER,
  },
  totalRow: {
    font: { bold: true, sz: 10.5, color: { rgb: EXCEL_COLORS.maroonDark }, name: "Calibri" },
    fill: { fgColor: { rgb: EXCEL_COLORS.goldSoft } },
    alignment: { horizontal: "center", vertical: "center" },
    border: {
      top: { style: "medium", color: { rgb: EXCEL_COLORS.gold } },
      bottom: { style: "medium", color: { rgb: EXCEL_COLORS.maroon } },
      left: { style: "thin", color: { rgb: EXCEL_COLORS.border } },
      right: { style: "thin", color: { rgb: EXCEL_COLORS.border } },
    },
  },
  metaLabel: {
    font: { bold: true, sz: 10, color: { rgb: EXCEL_COLORS.maroonDark }, name: "Calibri" },
    fill: { fgColor: { rgb: EXCEL_COLORS.rowAlt } },
    alignment: { horizontal: "left", vertical: "center" },
    border: THIN_BORDER,
  },
  metaValue: {
    font: { sz: 10, color: { rgb: EXCEL_COLORS.ink }, name: "Calibri" },
    alignment: { horizontal: "left", vertical: "center", wrapText: true },
    border: THIN_BORDER,
  },
  kpiValue: {
    font: { bold: true, sz: 12, color: { rgb: EXCEL_COLORS.maroon }, name: "Calibri" },
    alignment: { horizontal: "center", vertical: "center" },
    border: THIN_BORDER,
  },
};

const computeColWidths = (headers, rows, minWidths = []) =>
  headers.map((header, colIdx) => {
    let maxLen = String(header || "").length;
    rows.forEach((row) => {
      const len = String(row[colIdx] ?? "").length;
      if (len > maxLen) maxLen = len;
    });
    const minW = minWidths[colIdx] || 10;
    return { wch: Math.min(42, Math.max(minW, maxLen + 4)) };
  });

/**
 * Builds a styled data worksheet with maroon/gold title banner, frozen header row,
 * Excel AutoFilter, alternating rows, and optional totals footer.
 */
const buildDataSheet = ({
  sheetTitle,
  subtitle,
  columns,
  rows,
  centerCols = new Set([0]),
  totalsRow = null,
}) => {
  const colCount = columns.length;
  const headers = columns.map((c) => c.header);
  const dataMatrix = rows.length
    ? rows.map((row) => columns.map((c) => row[c.key] ?? "—"))
    : [columns.map((_, idx) => (idx === 1 ? "No records available" : "—"))];

  const aoa = [
    [EXPORT_BRAND.eventTitle, ...Array(colCount - 1).fill("")],
    [subtitle || sheetTitle, ...Array(colCount - 1).fill("")],
    headers,
    ...dataMatrix,
  ];
  if (totalsRow && rows.length) {
    aoa.push(totalsRow);
  }

  const ws = XLSX.utils.aoa_to_sheet(aoa);

  // Merge banner rows across all columns
  ws["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: colCount - 1 } },
  ];

  // Style banner & header rows
  for (let c = 0; c < colCount; c += 1) {
    const titleCell = XLSX.utils.encode_cell({ r: 0, c });
    const subCell = XLSX.utils.encode_cell({ r: 1, c });
    const headCell = XLSX.utils.encode_cell({ r: 2, c });
    if (ws[titleCell]) ws[titleCell].s = STYLES.titleBanner;
    if (ws[subCell]) ws[subCell].s = STYLES.subBanner;
    if (ws[headCell]) ws[headCell].s = STYLES.tableHeader;
  }

  // Style data rows
  const dataEndRow = 3 + dataMatrix.length;
  for (let r = 3; r < dataEndRow; r += 1) {
    const isAlt = (r - 3) % 2 === 1;
    for (let c = 0; c < colCount; c += 1) {
      const ref = XLSX.utils.encode_cell({ r, c });
      if (!ws[ref]) continue;
      if (centerCols.has(c)) {
        ws[ref].s = isAlt ? STYLES.cellCenterAlt : STYLES.cellCenter;
      } else {
        ws[ref].s = isAlt ? STYLES.cellAlt : STYLES.cell;
      }
    }
  }

  // Style optional totals row
  if (totalsRow && rows.length) {
    const totalRowIdx = dataEndRow;
    for (let c = 0; c < colCount; c += 1) {
      const ref = XLSX.utils.encode_cell({ r: totalRowIdx, c });
      if (ws[ref]) ws[ref].s = STYLES.totalRow;
    }
  }

  ws["!cols"] = computeColWidths(
    headers,
    dataMatrix,
    columns.map((c) => c.minWidth || 10),
  );
  ws["!rows"] = [
    { hpt: 28 },
    { hpt: 21 },
    { hpt: 24 },
    ...dataMatrix.map(() => ({ hpt: 20 })),
    ...(totalsRow && rows.length ? [{ hpt: 23 }] : []),
  ];

  // Enable AutoFilter on the table header + data rows
  const lastColLetter = XLSX.utils.encode_col(colCount - 1);
  ws["!autofilter"] = { ref: `A3:${lastColLetter}${dataEndRow}` };

  // Freeze top 3 rows (banners + column headers)
  ws["!views"] = [{ state: "frozen", ySplit: 3 }];

  return ws;
};

/**
 * Generates and downloads a styled single-record Excel workbook from any DetailModal.
 */
export const exportRecordToExcel = ({
  title = "Record Details",
  subtitle = "",
  badge = "",
  items = [],
  extraTables = [],
  generatedBy = "",
}) => {
  const wb = XLSX.utils.book_new();
  const generatedAt = formatDateTime(new Date());

  const detailRows = items.map((item) => ({
    field: String(item.label || "—"),
    value: String(item.value ?? "—") || "—",
  }));
  if (badge) {
    detailRows.unshift({ field: "Status", value: String(badge) });
  }
  if (subtitle) {
    detailRows.unshift({ field: "Summary", value: String(subtitle) });
  }
  detailRows.unshift({ field: "Record", value: String(title || "—") });
  if (generatedBy) {
    detailRows.push({ field: "Prepared By", value: generatedBy });
  }
  detailRows.push({ field: "Generated On", value: generatedAt });

  const detailsWs = buildDataSheet({
    sheetTitle: "Details",
    subtitle: `${title} • Generated ${generatedAt}`,
    columns: [
      { header: "Field", key: "field", minWidth: 24 },
      { header: "Details", key: "value", minWidth: 42 },
    ],
    rows: detailRows,
    centerCols: new Set([]),
  });
  XLSX.utils.book_append_sheet(wb, detailsWs, "Details");

  extraTables.forEach((tbl, idx) => {
    const safeName = String(tbl.sheetName || tbl.title || `Sheet ${idx + 2}`)
      .replace(/[\\/?*[\]:]/g, "")
      .slice(0, 31);
    const excelColumns = tbl.columns.filter((c) => c.type !== "image");
    const ws = buildDataSheet({
      sheetTitle: safeName,
      subtitle: `${title} — ${tbl.title || safeName} • Generated ${generatedAt}`,
      columns: excelColumns,
      rows: tbl.rows,
      centerCols: new Set([0]),
    });
    XLSX.utils.book_append_sheet(wb, ws, safeName);
  });

  const fileName = buildFileName(title || "Details", "xlsx", false);
  XLSX.writeFile(wb, fileName);
  return fileName;
};

const uniqueSheetName = (name, used) => {
  const base =
    String(name || "Sheet")
      .replace(/[\\/?*[\]:]/g, "")
      .slice(0, 31) || "Sheet";
  let candidate = base;
  let counter = 2;
  while (used.has(candidate.toLowerCase())) {
    const suffix = ` ${counter}`;
    candidate = `${base.slice(0, 31 - suffix.length)}${suffix}`;
    counter += 1;
  }
  used.add(candidate.toLowerCase());
  return candidate;
};

/**
 * Bulk export: builds one styled workbook (same maroon/gold design as the single
 * details-card Excel) from any number of record sheets.
 *
 * sheets: [{ name, title, columns: [{ header, key, minWidth }], rows: [{...}],
 *            centerCols?: number[], totalLabel?: string }]
 */
export const exportSheetsToExcel = ({
  sheets = [],
  fileBase = "Records",
  filtered = false,
  generatedBy = "",
  scopeLabel = "",
  onProgress,
  signal,
}) => {
  if (!sheets.length || !sheets.some((sheet) => sheet.rows?.length)) {
    throw new Error("There are no records to export.");
  }
  throwIfAborted(signal);

  const wb = XLSX.utils.book_new();
  const generatedAt = formatDateTime(new Date());
  const usedNames = new Set();

  sheets.forEach((sheet) => {
    const sheetName = uniqueSheetName(sheet.name || sheet.title, usedNames);
    const columns = sheet.columns || [];
    const rows = sheet.rows || [];
    const totalsRow =
      sheet.totalLabel && rows.length
        ? columns.map((_, idx) =>
            idx === 1 ? `${sheet.totalLabel}: ${rows.length}` : "",
          )
        : null;

    const ws = buildDataSheet({
      sheetTitle: sheetName,
      subtitle: [
        sheet.title || sheetName,
        scopeLabel,
        `Generated ${generatedAt}`,
        generatedBy ? `By ${generatedBy}` : "",
      ]
        .filter(Boolean)
        .join(" • "),
      columns,
      rows,
      centerCols: new Set(sheet.centerCols || [0]),
      totalsRow,
    });
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  });

  const fileName = buildFileName(fileBase, "xlsx", filtered);
  XLSX.writeFile(wb, fileName);
  if (typeof onProgress === "function") {
    const total = sheets[0]?.rows?.length || 0;
    onProgress(total, total);
  }
  return fileName;
};
