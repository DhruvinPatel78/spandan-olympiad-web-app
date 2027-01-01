import { listAccommodations } from "../accommodationApi";
import { listSportsConvenors } from "../sportsConvenorApi";
import { listEvents } from "../eventApi";
import { getAllMeetingLocations } from "../meetingLocationApi";
import { listPlayers } from "../playerApi";
import { listOtherMembers, listTeams } from "../teamApi";
import { listUsers } from "../userApi";
import { listVisitors } from "../visitorApi";
import { listPaidVisitors } from "../paidVisitorApi";
import { listTravel } from "../travelApi";
import { listTshirts } from "../tshirtApi";
import {
  ACCOMMODATION_EXPORT_COLUMNS,
  ACCOMMODATION_TEAM_COLUMNS,
  ACCOMMODATION_OTHER_COLUMNS,
  ACCOMMODATION_VISITOR_COLUMNS,
  ACCOMMODATION_ROOM_COLUMNS,
  ACCOMMODATION_ROOM_SUMMARY_COLUMNS,
  ACCOMMODATION_REGION_COLUMNS,
  ACCOMMODATION_REGION_TEAM_COLUMNS,
  ACCOMMODATION_REGION_OTHER_COLUMNS,
  ACCOMMODATION_REGION_VISITOR_COLUMNS,
  SPORTS_CONVENOR_EXPORT_COLUMNS,
  OTHER_MEMBER_EXPORT_COLUMNS,
  TEAM_EXPORT_COLUMNS,
  USER_EXPORT_COLUMNS,
  TRAVEL_EXPORT_COLUMNS,
  travelExportColumns,
  VISITOR_EXPORT_COLUMNS,
  visitorExportColumns,
  PAID_VISITOR_EXPORT_COLUMNS,
  PAID_VISITOR_PDF_COLUMNS,
  buildPaidVisitorRow,
  buildAccommodationReport,
  buildAccommodationSheets,
  buildAccommodationRoomReport,
  buildAccommodationRoomSheets,
  buildAccommodationRegionReport,
  buildAccommodationRegionSheets,
  buildEventScheduleSections,
  buildEventSheets,
  buildMeetingSheets,
  buildPlayerRecord,
  buildTeamSheets,
  buildTeamSportSections,
  buildSportsConvenorRow,
  buildOtherMemberRow,
  buildTshirtSheets,
  buildTeamDataSheets,
  buildTeamTshirtSheets,
  buildUserRow,
  buildVisitorPdfSheets,
  buildVisitorRow,
  sortVisitorsByArrivalAsc,
  sortVisitorsByDepartureAsc,
  buildTravelRow,
  recordsToSheets,
} from "./exportRecords";
import { fetchAllPages, fetchByIds, throwIfAborted } from "./exportService";

/** `includeTeamPlayers` value for the team players only export (no team list). */
export const TEAM_PLAYERS_ONLY = "playersOnly";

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
    buildSections: async (rows, { includeTeamPlayers = true } = {}) =>
      buildTeamSportSections(rows, { includePlayers: Boolean(includeTeamPlayers) }),
    buildSheets: async (rows, { includeTeamPlayers = true } = {}) =>
      buildTeamSheets(rows, {
        includePlayers: Boolean(includeTeamPlayers),
        playersOnly: includeTeamPlayers === TEAM_PLAYERS_ONLY,
      }),
  },
  events: {
    label: "Events",
    kind: "eventSections",
    listFn: listEvents,
    maxRecords: 5000,
    buildSections: async (rows) => buildEventScheduleSections(rows),
    buildSheets: async (rows) => buildEventSheets(rows),
  },
  sportsConvenors: {
    label: "Members",
    kind: "table",
    listFn: listSportsConvenors,
    maxRecords: 5000,
    columns: SPORTS_CONVENOR_EXPORT_COLUMNS,
    buildRow: buildSportsConvenorRow,
    pdfHeader: "bar",
    pdfOrientation: "landscape",
    excel: { sheetName: "Members", title: "Members Report" },
  },
  otherMembers: {
    label: "Other Members",
    kind: "table",
    listFn: listOtherMembers,
    maxRecords: 5000,
    columns: OTHER_MEMBER_EXPORT_COLUMNS,
    buildRow: buildOtherMemberRow,
    pdfHeader: "bar",
    pdfOrientation: "landscape",
    excel: { sheetName: "Other Members", title: "Other Members Report" },
  },
  tshirts: {
    label: "Tshirts",
    kind: "sheets",
    listFn: listTshirts,
    maxRecords: 5000,
    buildSheets: async (rows) => buildTshirtSheets(rows),
    pdfHeader: "bar",
    pdfOrientation: "landscape",
  },
  teamData: {
    label: "Team Data",
    kind: "sheets",
    listFn: (params = {}) => listTeams({ ...params, includePlayers: 1 }),
    maxRecords: 5000,
    buildSheets: async (rows) => buildTeamDataSheets(rows),
    pdfHeader: "bar",
    pdfOrientation: "landscape",
  },
  teamTshirts: {
    label: "Team Tshirts",
    kind: "sheets",
    listFn: (params = {}) => listTeams({ ...params, includePlayers: 1 }),
    maxRecords: 5000,
    buildSheets: async (rows) => buildTeamTshirtSheets(rows),
    pdfHeader: "bar",
    pdfOrientation: "landscape",
  },
  users: {
    label: "Users",
    kind: "table",
    listFn: listUsers,
    maxRecords: 5000,
    columns: USER_EXPORT_COLUMNS,
    buildRow: buildUserRow,
    pdfHeader: "bar",
    pdfOrientation: "landscape",
    excel: { sheetName: "Users", title: "Portal Users Report" },
  },
  visitors: {
    label: "Karykartas",
    kind: "table",
    listFn: listVisitors,
    maxRecords: 5000,
    columns: VISITOR_EXPORT_COLUMNS,
    buildRow: buildVisitorRow,
    pdfHeader: "bar",
    excel: { sheetName: "Karykartas", title: "Karykartas Report" },
  },
  paidVisitors: {
    label: "Paid Karykartas",
    kind: "table",
    listFn: listPaidVisitors,
    maxRecords: 5000,
    columns: PAID_VISITOR_EXPORT_COLUMNS,
    pdfColumns: PAID_VISITOR_PDF_COLUMNS,
    buildRow: buildPaidVisitorRow,
    pdfHeader: "bar",
    pdfOrientation: "landscape",
    excel: { sheetName: "Paid Karykartas", title: "Paid Karykartas Report" },
  },
  travel: {
    label: "Travel",
    kind: "table",
    listFn: listTravel,
    maxRecords: 5000,
    columns: TRAVEL_EXPORT_COLUMNS,
    buildRow: buildTravelRow,
    pdfHeader: "bar",
    pdfOrientation: "landscape",
    excel: { sheetName: "Travel", title: "Travel Report" },
  },
  meeting: {
    label: "Meeting",
    kind: "sheets",
    listFn: listVisitors,
    maxRecords: 5000,
    buildSheets: async (rows, { params = {} } = {}) => {
      const res = await getAllMeetingLocations();
      const allLocations = Array.isArray(res) ? res : res?.data || [];
      const selectedId = params?.meetingLocation
        ? String(params.meetingLocation)
        : "";
      const locations = selectedId
        ? allLocations.filter(
            (loc) => String(loc?.id || loc?._id || "") === selectedId,
          )
        : allLocations;
      return buildMeetingSheets(rows, locations);
    },
    pdfHeader: "bar",
    pdfOrientation: "landscape",
    hideEventTitle: true,
  },
  accommodations: {
    label: "Accommodations",
    // Accommodations list first, then teams and visitors of each place.
    kind: "accommodationSections",
    listFn: listAccommodations,
    maxRecords: 5000,
    pdfHeader: "bar",
    pdfOrientation: "landscape",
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
const STRUCTURAL_PARAMS = new Set([
  "staffOnly",
  "page",
  "limit",
  "sortArrival",
  "sortTravel",
  "sortDate",
  "travel",
  "direction",
  "meetingLocation",
]);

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
  includeTeamPlayers = true,
  accommodationGrouping = "accommodation",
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
    const visitorTravelTab =
      module === "visitors" &&
      ["arrival", "departure"].includes(
        String(params?.travel || "").toLowerCase(),
      )
        ? String(params.travel).toLowerCase()
        : "";
    const listParams =
      module === "visitors"
        ? visitorTravelTab
          ? { ...params, travel: visitorTravelTab, sortTravel: "asc" }
          : { ...params, sortArrival: "asc" }
        : params;
    rows = await fetchAllPages(config.listFn, listParams, {
      maxRecords,
      signal,
      onProgress: (done, total) => report("Fetching records", done, total),
    });
    if (!rows.length) {
      throw new Error(`There are no ${config.label.toLowerCase()} to export.`);
    }
  }
  throwIfAborted(signal);
  const visitorTravelTab =
    module === "visitors" &&
    ["arrival", "departure"].includes(String(params?.travel || "").toLowerCase())
      ? String(params.travel).toLowerCase()
      : "";
  if (module === "visitors") {
    rows =
      visitorTravelTab === "departure"
        ? sortVisitorsByDepartureAsc(rows)
        : sortVisitorsByArrivalAsc(rows);
  }
  if (typeof config.expandRows === "function") {
    rows = config.expandRows(rows);
    if (!rows.length) {
      throw new Error(`There are no ${config.label.toLowerCase()} to export.`);
    }
  }

  // 2. Build the file
  const generatedBy = user?.name || user?.userName || "Portal Staff";
  const filtered = scope === "all" && hasUserFilters(params);
  const travelTab =
    module === "travel" &&
    String(params?.travel || "arrival").toLowerCase() === "departure"
      ? "departure"
      : "arrival";
  const teamPlayersOnly =
    module === "teams" && includeTeamPlayers === TEAM_PLAYERS_ONLY;
  const travelLabel =
    module === "travel"
      ? `Travel ${travelTab === "departure" ? "Departure" : "Arrival"}`
      : teamPlayersOnly
        ? "Team Players"
        : config.label;
  const fileBase = `${travelLabel.replace(/\s+/g, "_")}_${scope === "selected" ? "Selected" : "All"}`;
  const scopeLabel =
    scope === "selected"
      ? "Selected records"
      : filtered
        ? "Filtered records"
        : "All records";

  if (config.kind === "accommodationSections") {
    const regionParams = params?.region ? { region: params.region } : {};
    report("Fetching teams");
    const teams = await fetchAllPages(
      (params = {}) => listTeams({ ...params, includePlayers: 1 }),
      regionParams,
      { signal, onProgress: (done, total) => report("Fetching teams", done, total) },
    );
    throwIfAborted(signal);
    report("Fetching karykartas");
    const visitors = await fetchAllPages(
      (params = {}) => listVisitors(params),
      regionParams,
      {
        signal,
        onProgress: (done, total) => report("Fetching karykartas", done, total),
      },
    );
    throwIfAborted(signal);

    if (accommodationGrouping === "room") {
      const roomReport = buildAccommodationRoomReport(rows, teams, visitors);
      const roomFileBase = `Accommodations_Room_Wise_${
        scope === "selected" ? "Selected" : "All"
      }`;
      if (isPdf) {
        const { exportAccommodationReportToPDF } = await import("./exportPDF");
        const fileName = await exportAccommodationReportToPDF({
          listColumns: ACCOMMODATION_EXPORT_COLUMNS,
          listRows: roomReport.listRows,
          teamColumns: ACCOMMODATION_TEAM_COLUMNS,
          otherColumns: ACCOMMODATION_OTHER_COLUMNS,
          visitorColumns: ACCOMMODATION_VISITOR_COLUMNS,
          roomColumns: ACCOMMODATION_ROOM_COLUMNS,
          roomSummaryColumns: ACCOMMODATION_ROOM_SUMMARY_COLUMNS,
          roomSummaryRows: roomReport.roomSummaryRows,
          roomSummaries: roomReport.roomSummaries,
          sections: roomReport.sections,
          subtitle: `${scopeLabel} • ${rows.length} ${config.label}`,
          listTitle: "Accommodations Room Wise",
          sectionTitlePrefix: "Accommodation",
          headerVariant: config.pdfHeader || "banner",
          orientation: config.pdfOrientation || "portrait",
          fileBase: roomFileBase,
          filtered,
          signal,
          onProgress: (done, total) => report("Building PDF", done, total),
        });
        return { fileName, count: rows.length };
      }
      const { exportSheetsToExcel } = await import("./exportExcel");
      const fileName = await exportSheetsToExcel({
        sheets: buildAccommodationRoomSheets(roomReport),
        fileBase: roomFileBase,
        filtered,
        generatedBy,
        scopeLabel,
        signal,
        onProgress: (done, total) => report("Building Excel", done, total),
      });
      return { fileName, count: rows.length };
    }

    if (accommodationGrouping === "region") {
      const regionReport = buildAccommodationRegionReport(rows, teams, visitors);
      if (!regionReport.listRows.length) {
        throw new Error(
          "No players, members, or karykartas are staying at these accommodations.",
        );
      }
      const regionFileBase = `Accommodations_Region_Wise_${
        scope === "selected" ? "Selected" : "All"
      }`;
      const regionCount = regionReport.listRows.length;
      if (isPdf) {
        const { exportAccommodationReportToPDF } = await import("./exportPDF");
        const fileName = await exportAccommodationReportToPDF({
          listColumns: ACCOMMODATION_REGION_COLUMNS,
          listRows: regionReport.listRows,
          teamColumns: ACCOMMODATION_REGION_TEAM_COLUMNS,
          otherColumns: ACCOMMODATION_REGION_OTHER_COLUMNS,
          visitorColumns: ACCOMMODATION_REGION_VISITOR_COLUMNS,
          sections: regionReport.sections,
          subtitle: `${scopeLabel} • ${rows.length} ${config.label} • ${regionCount} ${
            regionCount === 1 ? "Region" : "Regions"
          }`,
          listTitle: "Accommodations Region Wise",
          sectionTitlePrefix: "Region",
          headerVariant: config.pdfHeader || "banner",
          orientation: config.pdfOrientation || "portrait",
          fileBase: regionFileBase,
          filtered,
          signal,
          onProgress: (done, total) => report("Building PDF", done, total),
        });
        return { fileName, count: rows.length };
      }
      const { exportSheetsToExcel } = await import("./exportExcel");
      const fileName = await exportSheetsToExcel({
        sheets: buildAccommodationRegionSheets(regionReport),
        fileBase: regionFileBase,
        filtered,
        generatedBy,
        scopeLabel,
        signal,
        onProgress: (done, total) => report("Building Excel", done, total),
      });
      return { fileName, count: rows.length };
    }

    const accommodationReport = buildAccommodationReport(rows, teams, visitors);

    if (isPdf) {
      const { exportAccommodationReportToPDF } = await import("./exportPDF");
      const fileName = await exportAccommodationReportToPDF({
        listColumns: ACCOMMODATION_EXPORT_COLUMNS,
        listRows: accommodationReport.listRows,
        teamColumns: ACCOMMODATION_TEAM_COLUMNS,
        otherColumns: ACCOMMODATION_OTHER_COLUMNS,
        visitorColumns: ACCOMMODATION_VISITOR_COLUMNS,
        sections: accommodationReport.sections,
        subtitle: `${scopeLabel} • ${rows.length} ${config.label}`,
        headerVariant: config.pdfHeader || "banner",
        orientation: config.pdfOrientation || "portrait",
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
    const sections = await config.buildSections(rows, { includeTeamPlayers });
    const { exportTeamSectionsToPDF } = await import("./exportPDF");
    const fileName = await exportTeamSectionsToPDF({
      sections,
      columns: TEAM_EXPORT_COLUMNS,
      fileBase,
      filtered,
      includePlayers: Boolean(includeTeamPlayers),
      playersOnly: teamPlayersOnly,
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

  if (isPdf && module === "visitors") {
    const { exportSheetSectionsToPDF } = await import("./exportPDF");
    const fileName = await exportSheetSectionsToPDF({
      sheets: buildVisitorPdfSheets(rows, visitorTravelTab),
      subtitle: scopeLabel,
      headerVariant: config.pdfHeader || "bar",
      orientation: "landscape",
      fileBase,
      filtered,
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
    sheets = await config.buildSheets(rows, {
      params,
      scope,
      includeTeamPlayers,
    });
  } else if (config.kind === "cards") {
    const records = await config.buildRecords(rows);
    sheets = recordsToSheets({ records, ...config.excel });
  } else {
    sheets = [
      {
        name:
          module === "travel"
            ? travelTab === "departure"
              ? "Departure"
              : "Arrival"
            : config.excel.sheetName,
        title:
          module === "travel" ? `${travelLabel} Report` : config.excel.title,
        columns:
          module === "travel"
            ? travelExportColumns(travelTab)
            : module === "visitors"
              ? visitorExportColumns(visitorTravelTab)
              : isPdf && config.pdfColumns
                ? config.pdfColumns
                : config.columns,
        rows: rows.map((row, index) => config.buildRow(row, index)),
        centerCols: [0],
      },
    ];
  }
  if (!sheets.length) {
    throw new Error(`There are no ${config.label.toLowerCase()} to export.`);
  }

  const mainSheet = sheets[0];
  const count = rows.length;

  if (isPdf) {
    if (sheets.length > 1 || config.kind === "sheets") {
      const { exportSheetSectionsToPDF } = await import("./exportPDF");
      const fileName = await exportSheetSectionsToPDF({
        sheets,
        subtitle: `${scopeLabel} • ${count} ${config.label}`,
        headerVariant: config.pdfHeader || "banner",
        orientation:
          config.pdfOrientation ||
          (module === "travel" ? "landscape" : "portrait"),
        hideEventTitle: Boolean(config.hideEventTitle),
        fileBase,
        filtered,
        signal,
        onProgress: (done, total) => report("Building PDF", done, total),
      });
      return { fileName, count };
    }
    const { exportRowsToPDF } = await import("./exportPDF");
    const fileName = await exportRowsToPDF({
      title: mainSheet.title,
      subtitle: `${scopeLabel} • ${count} ${config.label}`,
      // Picked Up is Excel-only.
      columns: mainSheet.columns.filter((column) => column.key !== "pickedUp"),
      rows: mainSheet.rows,
      rowsPerPage: config.pdfRowsPerPage || 0,
      headerVariant: config.pdfHeader || "stadium",
      orientation:
        config.pdfOrientation ||
        (module === "travel" ? "landscape" : "portrait"),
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
    hideEventTitle: Boolean(config.hideEventTitle),
    signal,
    onProgress: (done, total) => report("Loading photos", done, total),
  });
  return { fileName, count };
};
