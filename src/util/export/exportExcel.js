import ExcelJS from "exceljs";
import { EXCEL_COLORS, EXPORT_BRAND } from "./exportConfig";
import {
  buildFileName,
  formatDateTime,
  imageRefKey,
  preloadThumbnails,
  withRemarksColumn,
} from "./exportHelpers";
import { excelItemParts } from "./exportRecords";
import { throwIfAborted } from "./exportService";

const ExcelWorkbook = ExcelJS?.Workbook || ExcelJS?.default?.Workbook;

const argb = (hex) => {
  const clean = String(hex || "").replace(/^#/, "").toUpperCase();
  return clean.length === 8 ? clean : `FF${clean}`;
};

const THIN_BORDER = {
  top: { style: "thin", color: { argb: argb(EXCEL_COLORS.border) } },
  bottom: { style: "thin", color: { argb: argb(EXCEL_COLORS.border) } },
  left: { style: "thin", color: { argb: argb(EXCEL_COLORS.border) } },
  right: { style: "thin", color: { argb: argb(EXCEL_COLORS.border) } },
};

const solidFill = (hex) => ({
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: argb(hex) },
});

const STYLES = {
  titleBanner: {
    font: { bold: true, size: 15, color: { argb: argb(EXCEL_COLORS.white) }, name: "Calibri" },
    fill: solidFill(EXCEL_COLORS.primary),
    alignment: { horizontal: "center", vertical: "middle" },
  },
  subBanner: {
    font: { bold: true, size: 10.5, color: { argb: argb(EXCEL_COLORS.primaryDark) }, name: "Calibri" },
    fill: solidFill(EXCEL_COLORS.softTint),
    alignment: { horizontal: "center", vertical: "middle" },
    border: {
      bottom: { style: "medium", color: { argb: argb(EXCEL_COLORS.primary) } },
    },
  },
  sectionBanner: {
    font: { bold: true, size: 10.5, color: { argb: argb(EXCEL_COLORS.primaryDark) }, name: "Calibri" },
    fill: solidFill(EXCEL_COLORS.softTint),
    alignment: { horizontal: "left", vertical: "middle" },
    border: {
      top: { style: "thin", color: { argb: argb(EXCEL_COLORS.primary) } },
      bottom: { style: "thin", color: { argb: argb(EXCEL_COLORS.primary) } },
      left: THIN_BORDER.left,
      right: THIN_BORDER.right,
    },
  },
  tableHeader: {
    font: { bold: true, size: 10.5, color: { argb: argb(EXCEL_COLORS.white) }, name: "Calibri" },
    fill: solidFill(EXCEL_COLORS.primary),
    alignment: { horizontal: "center", vertical: "middle", wrapText: true },
    border: THIN_BORDER,
  },
  cell: {
    font: { size: 10, color: { argb: argb(EXCEL_COLORS.ink) }, name: "Calibri" },
    alignment: { horizontal: "left", vertical: "middle", wrapText: true },
    border: THIN_BORDER,
  },
  cellAlt: {
    font: { size: 10, color: { argb: argb(EXCEL_COLORS.ink) }, name: "Calibri" },
    fill: solidFill(EXCEL_COLORS.rowAlt),
    alignment: { horizontal: "left", vertical: "middle", wrapText: true },
    border: THIN_BORDER,
  },
  cellCenter: {
    font: { size: 10, color: { argb: argb(EXCEL_COLORS.ink) }, name: "Calibri" },
    alignment: { horizontal: "center", vertical: "middle", wrapText: true },
    border: THIN_BORDER,
  },
  cellCenterAlt: {
    font: { size: 10, color: { argb: argb(EXCEL_COLORS.ink) }, name: "Calibri" },
    fill: solidFill(EXCEL_COLORS.rowAlt),
    alignment: { horizontal: "center", vertical: "middle", wrapText: true },
    border: THIN_BORDER,
  },
};

const IMAGE_CELL_WIDTH_CHARS = 11.5;
const IMAGE_BOX_PX = 52;
const IMAGE_ROW_PT = 46;

const applyStyle = (cell, style) => {
  if (style.font) cell.font = style.font;
  if (style.fill) cell.fill = style.fill;
  if (style.alignment) cell.alignment = style.alignment;
  if (style.border) cell.border = style.border;
};

const longestLineLength = (value) =>
  String(value ?? "")
    .split("\n")
    .reduce((max, line) => Math.max(max, line.length), 0);

const computeColWidths = (headers, rows, columns = [], extraHeaderPad = 0) =>
  headers.map((header, colIdx) => {
    if (columns[colIdx]?.type === "image") {
      return IMAGE_CELL_WIDTH_CHARS;
    }
    let maxLen = longestLineLength(header) + extraHeaderPad;
    rows.forEach((row) => {
      const len = longestLineLength(row[colIdx]);
      if (len > maxLen) maxLen = len;
    });
    const minW = columns[colIdx]?.minWidth || 10;
    return Math.min(42, Math.max(minW, maxLen + 4));
  });

const collectSheetImageRefs = (sheets = []) => {
  const refs = [];
  sheets.forEach((sheet) => {
    const imgCols = (sheet.columns || []).filter((col) => col.type === "image");
    if (!imgCols.length) return;
    (sheet.rows || []).forEach((row) => {
      imgCols.forEach((col) => {
        if (row?.[col.key]) refs.push(row[col.key]);
      });
    });
  });
  return refs;
};

const addImageToCell = (wb, ws, imageIdCache, imgInfo, rowIdxZeroBased, colIdxZeroBased) => {
  if (!imgInfo?.dataUrl) return;
  const base64 = imgInfo.dataUrl.replace(/^data:image\/\w+;base64,/, "");
  if (!base64) return;

  let imageId = imageIdCache.get(imgInfo.dataUrl);
  if (imageId === undefined) {
    imageId = wb.addImage({ base64, extension: "jpeg" });
    imageIdCache.set(imgInfo.dataUrl, imageId);
  }

  const iw = imgInfo.width || IMAGE_BOX_PX;
  const ih = imgInfo.height || IMAGE_BOX_PX;
  const ratio = Math.min(IMAGE_BOX_PX / iw, IMAGE_BOX_PX / ih);
  const width = Math.max(12, Math.round(iw * ratio));
  const height = Math.max(12, Math.round(ih * ratio));

  ws.addImage(imageId, {
    tl: { col: colIdxZeroBased + 0.16, row: rowIdxZeroBased + 0.08 },
    ext: { width, height },
    editAs: "oneCell",
  });
};

/**
 * Builds a styled ExcelJS worksheet with primary title banner, frozen header row,
 * alternating rows, and embedded images.
 */
const buildDataSheet = ({
  wb,
  sheetName,
  sheetTitle,
  subtitle,
  columns,
  rows,
  centerCols = new Set([0]),
  thumbMap = new Map(),
  imageIdCache = new Map(),
  hideEventTitle = false,
  enableAutoFilter = true,
}) => {
  const activeColumns = withRemarksColumn(columns);
  const colCount = activeColumns.length;
  const headers = activeColumns.map((c) => c.header);
  const hasImageColumn = activeColumns.some((c) => c.type === "image");
  const applyAutoFilter = enableAutoFilter && colCount > 0;

  const hasDataRows = rows.some((row) => !row?.__sectionTitle);
  const dataMatrix = hasDataRows
    ? rows.map((row) => {
        if (row?.__sectionTitle) {
          return [row.__sectionTitle, ...Array(Math.max(0, colCount - 1)).fill("")];
        }
        return activeColumns.map((c) => {
          if (c.type === "image") {
            const info = thumbMap.get(imageRefKey(row?.[c.key]));
            return info?.dataUrl ? "" : "—";
          }
          if (row?._imageRef && c.key === "value") {
            const info = thumbMap.get(imageRefKey(row._imageRef));
            return info?.dataUrl ? "" : "—";
          }
          if (c.blank) {
            const value = row?.[c.key];
            return value == null || value === "" ? "" : value;
          }
          return row?.[c.key] ?? "—";
        });
      })
    : [activeColumns.map((_, idx) => (idx === 1 ? "No records available" : "—"))];

  const hasGroupedHeaders = activeColumns.some((col) => Boolean(col.group));
  const frozenRows = (hideEventTitle ? 2 : 3) + (hasGroupedHeaders ? 1 : 0);
  const ws = wb.addWorksheet(sheetName, {
    views: [{ state: "frozen", ySplit: frozenRows }],
  });

  let titleRow = null;
  if (!hideEventTitle) {
    titleRow = ws.addRow([EXPORT_BRAND.eventTitle]);
    titleRow.height = 28;
    ws.mergeCells(1, 1, 1, colCount);
  }

  const subRow = ws.addRow([subtitle || sheetTitle]);
  subRow.height = 21;
  ws.mergeCells(subRow.number, 1, subRow.number, colCount);

  // Column headers (supports optional 2-row grouped headers via `col.group`)
  let headRow;
  if (hasGroupedHeaders) {
    const groupRow = ws.addRow(activeColumns.map((c) => c.group || c.header));
    groupRow.height = 22;
    const subHeadRow = ws.addRow(activeColumns.map((c) => (c.group ? c.header : "")));
    subHeadRow.height = 20;
    for (let i = 0; i < colCount; i += 1) {
      const col = activeColumns[i];
      if (!col.group) {
        ws.mergeCells(groupRow.number, i + 1, subHeadRow.number, i + 1);
      } else {
        let span = 1;
        while (i + span < colCount && activeColumns[i + span].group === col.group) {
          span += 1;
        }
        if (span > 1) {
          ws.mergeCells(groupRow.number, i + 1, groupRow.number, i + span);
        }
        i += span - 1;
      }
    }
    for (let c = 1; c <= colCount; c += 1) {
      applyStyle(groupRow.getCell(c), STYLES.tableHeader);
      applyStyle(subHeadRow.getCell(c), STYLES.tableHeader);
    }
    headRow = subHeadRow;
  } else {
    headRow = ws.addRow(headers);
    headRow.height = 24;
  }

  for (let c = 1; c <= colCount; c += 1) {
    if (titleRow) applyStyle(titleRow.getCell(c), STYLES.titleBanner);
    applyStyle(subRow.getCell(c), hideEventTitle ? STYLES.titleBanner : STYLES.subBanner);
    if (!hasGroupedHeaders) applyStyle(headRow.getCell(c), STYLES.tableHeader);
  }

  // 4. Data rows + section dividers + embedded images
  let dataRowParity = 0;
  dataMatrix.forEach((matrixRow, idx) => {
    const excelRow = ws.addRow(matrixRow);
    const sourceRow = rows[idx];

    if (sourceRow?.__sectionTitle) {
      excelRow.height = 22;
      if (colCount > 1) ws.mergeCells(excelRow.number, 1, excelRow.number, colCount);
      for (let c = 1; c <= colCount; c += 1) {
        applyStyle(excelRow.getCell(c), STYLES.sectionBanner);
      }
      dataRowParity = 0;
      return;
    }

    const isAlt = dataRowParity % 2 === 1;
    dataRowParity += 1;
    const rowHasInlineRef = Boolean(
      sourceRow?._imageRef && thumbMap.get(imageRefKey(sourceRow._imageRef))?.dataUrl,
    );

    const maxLines = matrixRow.reduce(
      (max, cellVal) => Math.max(max, String(cellVal ?? "").split("\n").length),
      1,
    );
    const minHeight = hasImageColumn || rowHasInlineRef ? IMAGE_ROW_PT : 20;
    excelRow.height = Math.max(minHeight, maxLines * 14 + 8);

    for (let c = 0; c < colCount; c += 1) {
      const cell = excelRow.getCell(c + 1);
      const isCentered = centerCols.has(c) || activeColumns[c]?.type === "image";
      applyStyle(
        cell,
        isCentered
          ? isAlt
            ? STYLES.cellCenterAlt
            : STYLES.cellCenter
          : isAlt
            ? STYLES.cellAlt
            : STYLES.cell,
      );

      if (activeColumns[c]?.type === "image" && sourceRow) {
        const info = thumbMap.get(imageRefKey(sourceRow[activeColumns[c].key]));
        addImageToCell(wb, ws, imageIdCache, info, excelRow.number - 1, c);
      } else if (activeColumns[c]?.key === "value" && sourceRow?._imageRef) {
        const info = thumbMap.get(imageRefKey(sourceRow._imageRef));
        addImageToCell(wb, ws, imageIdCache, info, excelRow.number - 1, c);
      }
    }
  });

  const widthMatrix = dataMatrix.filter((_, idx) => !rows[idx]?.__sectionTitle);
  const colWidths = computeColWidths(
    headers,
    widthMatrix,
    activeColumns,
    applyAutoFilter ? 3 : 0,
  );
  colWidths.forEach((width, idx) => {
    ws.getColumn(idx + 1).width = width;
  });

  if (applyAutoFilter) {
    ws.autoFilter = {
      from: { row: headRow.number, column: 1 },
      to: { row: ws.rowCount, column: colCount },
    };
  }

  return ws;
};

const downloadWorkbook = async (wb, fileName) => {
  const buffer = await wb.xlsx.writeBuffer();
  if (typeof document !== "undefined" && typeof URL?.createObjectURL === "function") {
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return { fileName, buffer };
};

export const exportWorkbookWriter = {
  write: downloadWorkbook,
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
 * Generates and downloads a styled single-record Excel workbook from any DetailModal,
 * embedding any non-Aadhaar photo and extra table images cleanly.
 */
export const exportRecordToExcel = async ({
  recordType = "default",
  title = "Record Details",
  subtitle = "",
  badge = "",
  items = [],
  images = [],
  extraTables = [],
  generatedBy = "",
}) => {
  const wb = new ExcelWorkbook();
  const generatedAt = formatDateTime(new Date());
  const usedNames = new Set();
  const imageIdCache = new Map();

  const headerImage =
    (Array.isArray(images) ? images : []).find(
      (img) =>
        !(recordType === "player" && /aadhaa?r/i.test(String(img?.label || ""))) &&
        (img?.url || img?.awsId),
    ) || null;

  const detailsName = uniqueSheetName("Details", usedNames);
  const extraSheets = extraTables.map((tbl, idx) => ({
    name: uniqueSheetName(tbl.sheetName || tbl.title || `Sheet ${idx + 2}`, usedNames),
    title: `${title} — ${tbl.title || tbl.sheetName || `Sheet ${idx + 2}`}`,
    subtitle: tbl.subtitle || "",
    columns: tbl.columns || [],
    rows: tbl.rows || [],
    centerCols: tbl.centerCols || [0],
  }));

  const refs = [
    ...(headerImage ? [headerImage] : []),
    ...collectSheetImageRefs(extraSheets),
  ];
  const thumbMap = refs.length ? await preloadThumbnails(refs) : new Map();

  const detailRows = items.flatMap((item) =>
    excelItemParts(item).map((part) => ({
      field: String(part.label || "—"),
      value: String(part.value ?? "—") || "—",
    })),
  );
  if (badge) {
    detailRows.unshift({ field: "Status", value: String(badge) });
  }
  if (subtitle) {
    detailRows.unshift({ field: "Summary", value: String(subtitle) });
  }
  if (headerImage) {
    detailRows.unshift({
      field: headerImage.label || "Photo",
      value: "",
      _imageRef: headerImage,
    });
  }
  detailRows.unshift({ field: "Record", value: String(title || "—") });
  if (generatedBy) {
    detailRows.push({ field: "Prepared By", value: generatedBy });
  }
  detailRows.push({ field: "Generated On", value: generatedAt });

  buildDataSheet({
    wb,
    sheetName: detailsName,
    sheetTitle: "Details",
    subtitle: `${title}`,
    columns: [
      { header: "Field", key: "field", minWidth: 24 },
      { header: "Details", key: "value", minWidth: 42 },
    ],
    rows: detailRows,
    centerCols: new Set([]),
    thumbMap,
    imageIdCache,
  });

  extraSheets.forEach((sheet) => {
    const rowCount = (sheet.rows || []).filter((r) => !r?.__sectionTitle).length;
    buildDataSheet({
      wb,
      sheetName: sheet.name,
      sheetTitle: sheet.name,
      subtitle: sheet.subtitle || `${sheet.name} Records - [Total - ${rowCount}]`,
      columns: sheet.columns,
      rows: sheet.rows,
      centerCols: new Set(sheet.centerCols || [0]),
      thumbMap,
      imageIdCache,
    });
  });

  const fileName = buildFileName(title || "Details", "xlsx", false);
  await exportWorkbookWriter.write(wb, fileName);
  return fileName;
};

/**
 * Bulk export: builds one styled workbook (embedding photos for any image columns)
 * from any number of record sheets.
 */
export const exportSheetsToExcel = async ({
  sheets = [],
  fileBase = "Records",
  filtered = false,
  hideEventTitle = false,
  onProgress,
  signal,
}) => {
  if (!sheets.length || !sheets.some((sheet) => sheet.rows?.length)) {
    throw new Error("There are no records to export.");
  }
  throwIfAborted(signal);

  const refs = collectSheetImageRefs(sheets);
  const thumbMap = refs.length
    ? await preloadThumbnails(refs, { signal, onProgress })
    : new Map();
  throwIfAborted(signal);

  const wb = new ExcelWorkbook();
  const usedNames = new Set();
  const imageIdCache = new Map();

  sheets.forEach((sheet) => {
    const sheetName = uniqueSheetName(sheet.name || sheet.title, usedNames);
    const labelBase = sheet.name || sheetName;
    const columns = sheet.columns || [];
    const rows = sheet.rows || [];
    const rowCount =
      typeof sheet.totalCount === "number"
        ? sheet.totalCount
        : rows.filter((row) => !row?.__sectionTitle).length;

    buildDataSheet({
      wb,
      sheetName,
      sheetTitle: sheetName,
      subtitle: sheet.subtitle || `${labelBase} Records - [Total - ${rowCount}]`,
      columns,
      rows,
      centerCols: new Set(sheet.centerCols || [0]),
      thumbMap,
      imageIdCache,
      hideEventTitle,
      enableAutoFilter: true,
    });
  });

  const fileName = buildFileName(fileBase, "xlsx", filtered);
  await exportWorkbookWriter.write(wb, fileName);
  if (typeof onProgress === "function") {
    const total = sheets[0]?.rows?.length || 0;
    onProgress(total, total);
  }
  return fileName;
};
