import { listAccommodations } from "../accommodationApi";
import { listEvents } from "../eventApi";
import { listPlayers } from "../playerApi";
import { listTeams } from "../teamApi";
import { listUsers } from "../userApi";
import {
  ACCOMMODATION_EXPORT_COLUMNS,
  ACCOMMODATION_TEAM_COLUMNS,
  TEAM_EXPORT_COLUMNS,
  USER_EXPORT_COLUMNS,
  buildAccommodationReport,
  buildAccommodationSheets,
  buildEventScheduleSections,
  buildEventSheets,
  buildPlayerRecord,
  buildTeamSheets,
  buildTeamSportSections,
  buildUserRow,
  recordsToSheets,
} from "./exportRecords";
import { fetchAllPages, fetchByIds, throwIfAborted } from "./exportService";

/**
 * Registry of every exportable module (the Spandan equivalent of YuvaDarpan's
 * "Yuva List" / "Users" exports).
 *
 * Bulk exports are lists, not one poster per record:
 *  - PDF:   a poster-styled landscape table, one row per record.
 *  - Excel: a styled sheet, one row per record.
 * (The single-record "Export PDF" in a details modal keeps its poster/card design.)
 *
 *  - kind "cards": rows come from the same details-card records the detail modals use,
 *    so the columns match what a record's details show.
 *  - kind "table": rows are built from `columns` / `buildRow`.
 *
 * `maxRecords` protects the browser from enormous in-memory files.
 */
const EXPORT_MODULES = {
  players: {
    label: "Players",
    kind: "cards",
    listFn: listPlayers,
    maxRecords: 5000,
    pdfRowsPerPage: 10,
    pdfHeader: "banner",
    pdfLayout: "playerCards",
    buildRecords: async (rows) => rows.map(buildPlayerRecord),
    excel: {
      sheetName: "Players",
      title: "Players Report",
      nameHeader: "Player Name",
      badgeHeader: null,
      includePhoto: true,
    },
  },
  teams: {
    label: "Teams",
    kind: "teamSections",
    // Team list is light by default; exports need full player docs.
    listFn: (params = {}) => listTeams({ ...params, includePlayers: 1 }),
    maxRecords: 5000,
    buildSections: async (rows) => buildTeamSportSections(rows),
    buildSheets: async (rows) => buildTeamSheets(rows),
  },
  events: {
    label: "Events",
    kind: "eventSections",
    listFn: listEvents,
    maxRecords: 5000,
    buildSections: async (rows) => buildEventScheduleSections(rows),
    buildSheets: async (rows) => buildEventSheets(rows),
  },
  users: {
    label: "Users",
    kind: "table",
    listFn: listUsers,
    maxRecords: 5000,
    columns: USER_EXPORT_COLUMNS,
    buildRow: buildUserRow,
    pdfHeader: "banner",
    excel: { sheetName: "Users", title: "Portal Users Report" },
  },
  accommodations: {
    label: "Accommodations",
    // Accommodations list first, then the teams of each accommodation.
    kind: "accommodationSections",
    listFn: listAccommodations,
    maxRecords: 5000,
  },
};

export const isExportableModule = (module) => Boolean(EXPORT_MODULES[module]);

export const getExportModuleLabel = (module) =>
  EXPORT_MODULES[module]?.label || "Records";

export const hasActiveParams = (params = {}) =>
  Object.values(params || {}).some(
    (value) =>
      value !== undefined &&
      value !== null &&
      value !== "" &&
      value !== false &&
      !(Array.isArray(value) && value.length === 0),
  );

/** Parameters that only shape the list (not user filters). */
const STRUCTURAL_PARAMS = new Set(["staffOnly", "page", "limit"]);

export const hasUserFilters = (params = {}) =>
  hasActiveParams(
    Object.fromEntries(
      Object.entries(params || {}).filter(([key]) => !STRUCTURAL_PARAMS.has(key)),
    ),
  );

/**
 * Runs a bulk export for one module.
 *
 * @param {object} options
 * @param {string} options.module   key of EXPORT_MODULES
 * @param {"selected"|"all"} options.scope
 * @param {"pdf"|"excel"} options.format
 * @param {string[]} [options.ids]   record ids for scope "selected"
 * @param {object} [options.params]  currently applied list params (search + filters) for scope "all"
 * @param {object} [options.user]    signed-in user (shown as "prepared by")
 * @param {(state:{phase:string,done:number,total:number})=>void} [options.onProgress]
 * @param {AbortSignal} [options.signal]
 */
export const runBulkExport = async ({
  module,
  scope,
  format,
  ids = [],
  params = {},
  user = null,
  onProgress,
  signal,
}) => {
  const config = EXPORT_MODULES[module];
  if (!config) throw new Error("This page cannot be exported.");
  if (scope !== "selected" && scope !== "all") throw new Error("Choose what to export.");
  if (format !== "pdf" && format !== "excel") throw new Error("Choose PDF or Excel.");

  const isPdf = format === "pdf";
  const { maxRecords } = config;
  const report = (phase, done = 0, total = 0) => {
    if (typeof onProgress === "function") onProgress({ phase, done, total });
  };

  // 1. Load the records
  report("Fetching records");
  let rows;
  if (scope === "selected") {
    if (!ids.length) throw new Error("Select at least one row to export.");
    if (ids.length > maxRecords) {
      throw new Error(
        `You can export up to ${maxRecords} selected ${config.label.toLowerCase()} as ${isPdf ? "PDF" : "Excel"}.`,
      );
    }
    rows = await fetchByIds(config.listFn, ids, {
      signal,
      onProgress: (done, total) => report("Fetching records", done, total),
    });
    if (!rows.length) {
      throw new Error("The selected records could not be found. They may have been deleted.");
    }
  } else {
    rows = await fetchAllPages(config.listFn, params, {
      maxRecords,
      signal,
      onProgress: (done, total) => report("Fetching records", done, total),
    });
    if (!rows.length) {
      throw new Error(`There are no ${config.label.toLowerCase()} to export.`);
    }
  }
  throwIfAborted(signal);

  // 2. Build the file
  const generatedBy = user?.name || user?.userName || "Portal Staff";
  const filtered = scope === "all" && hasUserFilters(params);
  const fileBase = `${config.label}_${scope === "selected" ? "Selected" : "All"}`;
  const scopeLabel =
    scope === "selected"
      ? "Selected records"
      : filtered
        ? "Filtered records"
        : "All records";

  if (config.kind === "accommodationSections") {
    report("Fetching teams");
    const teams = await fetchAllPages(
      (params = {}) => listTeams({ ...params, includePlayers: 1 }),
      {},
      { signal, onProgress: (done, total) => report("Fetching teams", done, total) },
    );
    throwIfAborted(signal);
    const accommodationReport = buildAccommodationReport(rows, teams);

    if (isPdf) {
      const { exportAccommodationReportToPDF } = await import("./exportPDF");
      const fileName = await exportAccommodationReportToPDF({
        listColumns: ACCOMMODATION_EXPORT_COLUMNS,
        listRows: accommodationReport.listRows,
        teamColumns: ACCOMMODATION_TEAM_COLUMNS,
        sections: accommodationReport.sections,
        subtitle: `${scopeLabel} • ${rows.length} ${config.label}`,
        fileBase,
        filtered,
        generatedBy,
        signal,
        onProgress: (done, total) => report("Building PDF", done, total),
      });
      return { fileName, count: rows.length };
    }

    const { exportSheetsToExcel } = await import("./exportExcel");
    const fileName = await exportSheetsToExcel({
      sheets: buildAccommodationSheets(accommodationReport),
      fileBase,
      filtered,
      generatedBy,
      scopeLabel,
      signal,
      onProgress: (done, total) => report("Building Excel", done, total),
    });
    return { fileName, count: rows.length };
  }

  // One sheet definition drives both formats: the PDF lists the main sheet's rows,
  // the Excel gets every sheet (e.g. the teams' "Players" child sheet as well).
  if (config.kind === "teamSections" && isPdf) {
    const sections = await config.buildSections(rows);
    const { exportTeamSectionsToPDF } = await import("./exportPDF");
    const fileName = await exportTeamSectionsToPDF({
      sections,
      columns: TEAM_EXPORT_COLUMNS,
      fileBase,
      filtered,
      generatedBy,
      signal,
      onProgress: (done, total) => report("Building PDF", done, total),
    });
    return { fileName, count: rows.length };
  }

  if (config.kind === "eventSections" && isPdf) {
    const sections = await config.buildSections(rows);
    const { exportEventSectionsToPDF } = await import("./exportPDF");
    const fileName = await exportEventSectionsToPDF({
      sections,
      title: "Events & Fixtures Report",
      subtitle: `${scopeLabel} • ${rows.length} ${rows.length === 1 ? "Event" : "Events"}`,
      fileBase,
      filtered,
      generatedBy,
      signal,
      onProgress: (done, total) => report("Building PDF", done, total),
    });
    return { fileName, count: rows.length };
  }

  if (isPdf && config.pdfLayout === "playerCards") {
    const { exportPlayerCardsToPDF } = await import("./exportPDF");
    const fileName = await exportPlayerCardsToPDF({
      players: rows,
      title: config.excel?.title || "Players Report",
      subtitle: `${scopeLabel} • ${rows.length} ${config.label}`,
      fileBase,
      filtered,
      generatedBy,
      signal,
      onProgress: (done, total) => report("Building PDF", done, total),
    });
    return { fileName, count: rows.length };
  }

  let sheets;
  if (
    config.kind === "teamSections" ||
    config.kind === "eventSections" ||
    config.kind === "sheets"
  ) {
    sheets = await config.buildSheets(rows);
  } else if (config.kind === "cards") {
    const records = await config.buildRecords(rows);
    sheets = recordsToSheets({ records, ...config.excel });
  } else {
    sheets = [
      {
        name: config.excel.sheetName,
        title: config.excel.title,
        columns: config.columns,
        rows: rows.map((row, index) => config.buildRow(row, index)),
        centerCols: [0],
      },
    ];
  }
  const mainSheet = sheets[0];
  const count = rows.length;

  if (isPdf) {
    const { exportRowsToPDF } = await import("./exportPDF");
    const fileName = await exportRowsToPDF({
      title: mainSheet.title,
      subtitle: `${scopeLabel} • ${count} ${config.label}`,
      columns: mainSheet.columns,
      rows: mainSheet.rows,
      rowsPerPage: config.pdfRowsPerPage || 0,
      headerVariant: config.pdfHeader || "stadium",
      fileBase,
      filtered,
      generatedBy,
      signal,
      onProgress: (done, total) => report("Building PDF", done, total),
    });
    return { fileName, count };
  }

  const { exportSheetsToExcel } = await import("./exportExcel");
  const fileName = await exportSheetsToExcel({
    sheets,
    fileBase,
    filtered,
    generatedBy,
    scopeLabel,
    signal,
    onProgress: (done, total) => report("Loading photos", done, total),
  });
  return { fileName, count };
};
