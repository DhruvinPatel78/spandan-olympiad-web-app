import XLSX from "xlsx-js-style";
import {
  EXCEL_COLORS,
  EXPORT_BRAND,
  MODULE_TITLES,
} from "./exportConfig";
import {
  buildExportRelations,
  buildFileName,
  deriveEventMetadata,
  formatDateTime,
} from "./exportHelpers";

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

const buildSummarySheet = ({
  reportTitle,
  meta,
  summary,
  sportRows,
  filterLabel,
  generatedAt,
  generatedBy,
}) => {
  const aoa = [
    [EXPORT_BRAND.organizationTop, "", "", "", "", ""],
    [EXPORT_BRAND.eventTitle, "", "", "", "", ""],
    [`${reportTitle} — ${EXPORT_BRAND.organizer} (${EXPORT_BRAND.region})`, "", "", "", "", ""],
    ["", "", "", "", "", ""],
    ["Report Information", "", "", "Event Overview", "", ""],
    ["Event Dates", meta.dateRange, "", "Total Registered Teams", summary.totalTeams, ""],
    ["Location / Grounds", meta.location, "", "Total Registered Players", summary.totalPlayers, ""],
    ["Filter Scope", filterLabel, "", "Total Sports", summary.totalSports, ""],
    ["Generated On", generatedAt, "", "Total Events / Fixtures", summary.totalEvents, ""],
    ["Prepared By", generatedBy || "Portal Staff", "", "Completed Events", summary.completedEvents, ""],
    ["Live Events", summary.liveEvents, "", "Winners Declared", summary.winnersDeclared, ""],
    ["Male Players", summary.malePlayers, "", "Female Players", summary.femalePlayers, ""],
    ["", "", "", "", "", ""],
    ["Sport-wise Breakdown", "", "", "", "", ""],
    ["#", "Sport Name", "Grounds", "Teams", "Events", "Status"],
    ...(sportRows.length
      ? sportRows.map((s) => [
          s.srNo,
          s.sportName,
          s.grounds,
          s.teamsCount,
          s.eventsCount,
          s.status,
        ])
      : [["—", "No sports configured yet.", "—", 0, 0, "—"]]),
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 5 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 5 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 5 } },
    { s: { r: 4, c: 0 }, e: { r: 4, c: 2 } },
    { s: { r: 4, c: 3 }, e: { r: 4, c: 5 } },
    { s: { r: 13, c: 0 }, e: { r: 13, c: 5 } },
  ];

  for (let c = 0; c < 6; c += 1) {
    if (ws[XLSX.utils.encode_cell({ r: 0, c })])
      ws[XLSX.utils.encode_cell({ r: 0, c })].s = STYLES.subBanner;
    if (ws[XLSX.utils.encode_cell({ r: 1, c })])
      ws[XLSX.utils.encode_cell({ r: 1, c })].s = STYLES.titleBanner;
    if (ws[XLSX.utils.encode_cell({ r: 2, c })])
      ws[XLSX.utils.encode_cell({ r: 2, c })].s = STYLES.subBanner;
    if (ws[XLSX.utils.encode_cell({ r: 4, c })])
      ws[XLSX.utils.encode_cell({ r: 4, c })].s = STYLES.sectionHeading;
    if (ws[XLSX.utils.encode_cell({ r: 13, c })])
      ws[XLSX.utils.encode_cell({ r: 13, c })].s = STYLES.sectionHeading;
    if (ws[XLSX.utils.encode_cell({ r: 14, c })])
      ws[XLSX.utils.encode_cell({ r: 14, c })].s = STYLES.tableHeader;
  }

  for (let r = 5; r <= 11; r += 1) {
    if (ws[XLSX.utils.encode_cell({ r, c: 0 })])
      ws[XLSX.utils.encode_cell({ r, c: 0 })].s = STYLES.metaLabel;
    if (ws[XLSX.utils.encode_cell({ r, c: 1 })])
      ws[XLSX.utils.encode_cell({ r, c: 1 })].s = STYLES.metaValue;
    if (ws[XLSX.utils.encode_cell({ r, c: 3 })])
      ws[XLSX.utils.encode_cell({ r, c: 3 })].s = STYLES.metaLabel;
    if (ws[XLSX.utils.encode_cell({ r, c: 4 })])
      ws[XLSX.utils.encode_cell({ r, c: 4 })].s = STYLES.kpiValue;
  }

  const sportStart = 15;
  const sportCount = Math.max(1, sportRows.length);
  for (let r = sportStart; r < sportStart + sportCount; r += 1) {
    const isAlt = (r - sportStart) % 2 === 1;
    for (let c = 0; c < 6; c += 1) {
      const ref = XLSX.utils.encode_cell({ r, c });
      if (!ws[ref]) continue;
      const center = c === 0 || c >= 3;
      ws[ref].s = center
        ? isAlt
          ? STYLES.cellCenterAlt
          : STYLES.cellCenter
        : isAlt
          ? STYLES.cellAlt
          : STYLES.cell;
    }
  }

  ws["!cols"] = [
    { wch: 22 },
    { wch: 32 },
    { wch: 28 },
    { wch: 26 },
    { wch: 16 },
    { wch: 14 },
  ];
  ws["!rows"] = [
    { hpt: 20 },
    { hpt: 30 },
    { hpt: 22 },
    { hpt: 10 },
    { hpt: 24 },
  ];

  return ws;
};

/**
 * Generates and downloads a styled Microsoft Excel (.xlsx) workbook
 * using xlsx-js-style.
 */
export const exportToExcel = ({
  module = "all",
  dataset,
  filters = {},
  generatedBy = "",
}) => {
  const wb = XLSX.utils.book_new();
  const relations = buildExportRelations(dataset);
  const meta = deriveEventMetadata(dataset);
  const generatedAt = formatDateTime(new Date());
  const reportTitle = MODULE_TITLES[module] || "Official Event Report";
  const hasFilter = Boolean(filters?.q && String(filters.q).trim());
  const filterLabel = hasFilter
    ? `Filtered (Search: "${String(filters.q).trim()}")`
    : "All Available Records";

  // 1. Event Summary sheet (always included on comprehensive export)
  if (module === "all") {
    const summaryWs = buildSummarySheet({
      reportTitle,
      meta,
      summary: relations.summary,
      sportRows: relations.sportRows,
      filterLabel,
      generatedAt,
      generatedBy,
    });
    XLSX.utils.book_append_sheet(wb, summaryWs, "Event Summary");
  }

  // 2. Teams sheet
  if (module === "all" || module === "teams") {
    const totalPlayersInTeams = relations.teamRows.reduce(
      (acc, r) => acc + (Number(r.playersCount) || 0),
      0,
    );
    const teamsWs = buildDataSheet({
      sheetTitle: "Teams",
      subtitle: `Teams Report • ${filterLabel} • Generated ${generatedAt}`,
      columns: [
        { header: "#", key: "srNo", minWidth: 6 },
        { header: "Team Name", key: "teamName", minWidth: 20 },
        { header: "Category", key: "teamType", minWidth: 12 },
        { header: "Sport", key: "sport", minWidth: 14 },
        { header: "Captain", key: "captain", minWidth: 18 },
        { header: "Vice Captain", key: "viceCaptain", minWidth: 18 },
        { header: "Sponsor", key: "sponsor", minWidth: 16 },
        { header: "Region", key: "region", minWidth: 14 },
        { header: "Council", key: "council", minWidth: 14 },
        { header: "Contact Person", key: "contactPerson", minWidth: 18 },
        { header: "Contact Phone", key: "contactNumber", minWidth: 15 },
        { header: "Players Count", key: "playersCount", minWidth: 14 },
        { header: "Registered Events", key: "events", minWidth: 22 },
        { header: "Status", key: "status", minWidth: 11 },
      ],
      rows: relations.teamRows,
      centerCols: new Set([0, 2, 11, 13]),
      totalsRow: [
        "",
        `Total Teams: ${relations.teamRows.length}`,
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "Total Players:",
        totalPlayersInTeams,
        "",
        "",
      ],
    });
    XLSX.utils.book_append_sheet(wb, teamsWs, "Teams");
  }

  // 3. Players sheet
  if (module === "all" || module === "players") {
    const playersWs = buildDataSheet({
      sheetTitle: "Players",
      subtitle: `Players Report • ${filterLabel} • Generated ${generatedAt}`,
      columns: [
        { header: "#", key: "srNo", minWidth: 6 },
        { header: "Player Name", key: "playerName", minWidth: 20 },
        { header: "YSK No", key: "yskNo", minWidth: 14 },
        { header: "Family ID", key: "familyId", minWidth: 14 },
        { header: "Mobile", key: "mobile", minWidth: 14 },
        { header: "Gender", key: "gender", minWidth: 10 },
        { header: "Date of Birth", key: "dateOfBirth", minWidth: 14 },
        { header: "T-Shirt Size", key: "tShirtSize", minWidth: 12 },
        { header: "Team", key: "teamName", minWidth: 18 },
        { header: "Sport", key: "sport", minWidth: 14 },
        { header: "Region", key: "region", minWidth: 14 },
        { header: "Council", key: "council", minWidth: 14 },
        { header: "Status", key: "status", minWidth: 11 },
      ],
      rows: relations.playerRows,
      centerCols: new Set([0, 5, 6, 7, 12]),
      totalsRow: [
        "",
        `Total Players: ${relations.playerRows.length}`,
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
      ],
    });
    XLSX.utils.book_append_sheet(wb, playersWs, "Players");
  }

  // 4. Events & Fixtures sheet
  if (module === "all" || module === "events") {
    const eventsWs = buildDataSheet({
      sheetTitle: "Events & Fixtures",
      subtitle: `Events & Fixtures Report • ${filterLabel} • Generated ${generatedAt}`,
      columns: [
        { header: "#", key: "srNo", minWidth: 6 },
        { header: "Event Name", key: "eventName", minWidth: 20 },
        { header: "Sport", key: "sport", minWidth: 14 },
        { header: "Category", key: "category", minWidth: 12 },
        { header: "Team 1", key: "team1", minWidth: 18 },
        { header: "Team 2", key: "team2", minWidth: 18 },
        { header: "Schedule", key: "schedule", minWidth: 20 },
        { header: "Ground / Venue", key: "ground", minWidth: 16 },
        { header: "Check-In", key: "checkIn", minWidth: 15 },
        { header: "Status", key: "status", minWidth: 12 },
        { header: "Winning Team", key: "winner", minWidth: 18 },
      ],
      rows: relations.eventRows,
      centerCols: new Set([0, 3, 6, 8, 9]),
      totalsRow: [
        "",
        `Total Events: ${relations.eventRows.length}`,
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
      ],
    });
    XLSX.utils.book_append_sheet(wb, eventsWs, "Events");

    // 5. Results & Winners sheet
    const resultsWs = buildDataSheet({
      sheetTitle: "Results & Winners",
      subtitle: `Results & Winners • Generated ${generatedAt}`,
      columns: [
        { header: "#", key: "srNo", minWidth: 6 },
        { header: "Event Name", key: "eventName", minWidth: 20 },
        { header: "Sport", key: "sport", minWidth: 14 },
        { header: "Category", key: "category", minWidth: 12 },
        { header: "Matchup", key: "matchup", minWidth: 26 },
        { header: "Schedule", key: "schedule", minWidth: 20 },
        { header: "Ground", key: "ground", minWidth: 16 },
        { header: "Winning Team", key: "winner", minWidth: 18 },
        { header: "Status", key: "status", minWidth: 12 },
      ],
      rows: relations.resultRows,
      centerCols: new Set([0, 3, 5, 8]),
    });
    XLSX.utils.book_append_sheet(wb, resultsWs, "Results & Winners");
  }

  // 6. Sports sheet (for all or events)
  if (
    (module === "all" || module === "events") &&
    relations.sportRows.length > 0
  ) {
    const sportsWs = buildDataSheet({
      sheetTitle: "Sports",
      subtitle: `Sports & Grounds • Generated ${generatedAt}`,
      columns: [
        { header: "#", key: "srNo", minWidth: 6 },
        { header: "Sport Name", key: "sportName", minWidth: 18 },
        { header: "Grounds", key: "grounds", minWidth: 28 },
        { header: "Grounds Count", key: "groundsCount", minWidth: 14 },
        { header: "Teams", key: "teamsCount", minWidth: 10 },
        { header: "Events", key: "eventsCount", minWidth: 10 },
        { header: "Status", key: "status", minWidth: 11 },
      ],
      rows: relations.sportRows,
      centerCols: new Set([0, 3, 4, 5, 6]),
    });
    XLSX.utils.book_append_sheet(wb, sportsWs, "Sports");
  }

  // 7. Users sheet (when authorized & included)
  if (
    module === "users" ||
    (module === "all" && relations.userRows.length > 0)
  ) {
    const usersWs = buildDataSheet({
      sheetTitle: "Portal Users",
      subtitle: `Portal Users Report • ${filterLabel} • Generated ${generatedAt}`,
      columns: [
        { header: "#", key: "srNo", minWidth: 6 },
        { header: "Full Name", key: "name", minWidth: 20 },
        { header: "Username", key: "userName", minWidth: 16 },
        { header: "Role", key: "role", minWidth: 12 },
        { header: "Mobile", key: "mobile", minWidth: 14 },
        { header: "Email", key: "email", minWidth: 22 },
        { header: "City", key: "city", minWidth: 14 },
        { header: "Status", key: "status", minWidth: 11 },
        { header: "Created On", key: "createdAt", minWidth: 14 },
      ],
      rows: relations.userRows,
      centerCols: new Set([0, 3, 7, 8]),
    });
    XLSX.utils.book_append_sheet(wb, usersWs, "Users");
  }

  const fileName = buildFileName(module, "xlsx", hasFilter);
  XLSX.writeFile(wb, fileName);
  return fileName;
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
