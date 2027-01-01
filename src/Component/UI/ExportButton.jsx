import { useState } from "react";
import { CircularProgress, Divider, ListItemIcon, ListItemText, Menu, MenuItem } from "@mui/material";
import DownloadOutlinedIcon from "@mui/icons-material/DownloadOutlined";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import PictureAsPdfOutlinedIcon from "@mui/icons-material/PictureAsPdfOutlined";
import TableChartOutlinedIcon from "@mui/icons-material/TableChartOutlined";
import CancelOutlinedIcon from "@mui/icons-material/CancelOutlined";
import RadioButtonCheckedIcon from "@mui/icons-material/RadioButtonChecked";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import {
  TEAM_PLAYERS_ONLY,
  getExportModuleLabel,
  hasUserFilters,
  isExportableModule,
} from "../../util/export/bulkExport";
import { useExportActions, useExportState } from "../../util/export/exportContext";

const FORMATS = [
  { id: "pdf", label: "PDF", Icon: PictureAsPdfOutlinedIcon },
  { id: "excel", label: "Excel", Icon: TableChartOutlinedIcon },
];

const SectionTitle = ({ title, caption }) => (
  <div className="px-4 pb-1 pt-2">
    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">{title}</p>
    {caption ? <p className="mt-0.5 text-xs text-ink-muted">{caption}</p> : null}
  </div>
);

const exportButtonClass = (className = "") =>
  `inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-semibold text-primary transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 md:h-10 ${className}`;

const exportMenuSx = {
  mt: 1,
  "& .MuiPaper-root": {
    borderRadius: "10px",
    boxShadow: "0 8px 24px rgba(107, 26, 120, 0.12)",
    minWidth: 260,
    border: "1px solid #e8dde9",
  },
};

/**
 * Export control for a fixed module (does not use page registration).
 * Used for secondary exports on a page, e.g. Team Tshirts on the Teams list.
 */
export function StandaloneExportButton({
  module,
  params = {},
  total = null,
  buttonLabel = "Export",
  caption,
  className = "",
}) {
  const { job } = useExportState();
  const { startExport, cancelExport } = useExportActions();
  const [anchorEl, setAnchorEl] = useState(null);

  if (!isExportableModule(module)) return null;

  const label = getExportModuleLabel(module);
  const knownTotal = total == null ? null : Number(total) || 0;
  const filtered = hasUserFilters(params);
  const ownsJob = Boolean(job) && job.module === module;
  const busy = ownsJob;
  const percent =
    busy && job?.total ? Math.min(100, Math.round((job.done / job.total) * 100)) : null;

  const run = (format) => {
    setAnchorEl(null);
    startExport({
      registration: {
        module,
        selectedIds: [],
        selectedRows: [],
        params,
        total: knownTotal ?? 1,
      },
      scope: "all",
      format,
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={(event) => setAnchorEl(event.currentTarget)}
        disabled={Boolean(job) && !ownsJob}
        aria-label={busy ? "Export in progress" : `Export ${label}`}
        aria-haspopup="menu"
        className={exportButtonClass(className)}
      >
        {busy ? (
          <CircularProgress size={16} thickness={5} color="inherit" />
        ) : (
          <DownloadOutlinedIcon fontSize="small" />
        )}
        <span>
          {busy
            ? percent !== null
              ? `${percent}%`
              : "Exporting…"
            : buttonLabel}
        </span>
        {!busy ? <KeyboardArrowDownIcon fontSize="small" className="-mr-1" /> : null}
      </button>

      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        sx={exportMenuSx}
      >
        {busy
          ? [
              <SectionTitle
                key="progress"
                title={`${job.phase}${job.total ? ` (${job.done}/${job.total})` : "…"}`}
                caption={`All ${label} • ${job.format === "pdf" ? "PDF" : "Excel"}`}
              />,
              <Divider key="busy-divider" sx={{ my: 0.5 }} />,
              <MenuItem
                key="cancel"
                onClick={() => {
                  setAnchorEl(null);
                  cancelExport();
                }}
                sx={{ minHeight: 42 }}
              >
                <ListItemIcon>
                  <CancelOutlinedIcon fontSize="small" className="text-primary" />
                </ListItemIcon>
                <ListItemText
                  primary="Cancel export"
                  slotProps={{ primary: { fontSize: 14, fontWeight: 600 } }}
                />
              </MenuItem>,
            ]
          : [
              <SectionTitle
                key="selected-title"
                title={`Export All${knownTotal ? ` (${knownTotal})` : ""}`}
                caption={
                  caption ||
                  (filtered
                    ? `All ${label.toLowerCase()} matching the current filters`
                    : `All ${label.toLowerCase()} (no filters applied)`)
                }
              />,
              ...FORMATS.map(({ id, label: formatLabel, Icon }) => (
                <MenuItem
                  key={id}
                  disabled={knownTotal === 0}
                  onClick={() => run(id)}
                  sx={{ minHeight: 42, pl: 4 }}
                >
                  <ListItemIcon>
                    <Icon fontSize="small" className="text-primary" />
                  </ListItemIcon>
                  <ListItemText
                    primary={formatLabel}
                    slotProps={{ primary: { fontSize: 14, fontWeight: 600 } }}
                  />
                </MenuItem>
              )),
            ]}
      </Menu>
    </>
  );
}

const TEAM_PLAYER_OPTIONS = [
  { value: true, label: "With team player" },
  { value: false, label: "Without team player" },
  { value: TEAM_PLAYERS_ONLY, label: "Players only" },
];

const ACCOMMODATION_EXPORT_OPTIONS = [
  { value: "accommodation", label: "Accommodation Wise" },
  { value: "region", label: "Region Wise" },
  { value: "room", label: "Accommodation Room Wise" },
];

/** Per-module export option picker shown above the formats, or null when the module has none. */
const getExportOptionConfig = (module, state, actions) => {
  if (module === "teams") {
    return {
      title: "Team Export Option",
      caption: "Team list, team players, or players only",
      ariaLabel: "Team export player option",
      options: TEAM_PLAYER_OPTIONS,
      value: state.includeTeamPlayers,
      onChange: actions.setIncludeTeamPlayers,
    };
  }
  if (module === "accommodations") {
    return {
      title: "Accommodation Export Option",
      caption: "Players, members, and karykartas grouped by accommodation, region, or room",
      ariaLabel: "Accommodation export option",
      options: ACCOMMODATION_EXPORT_OPTIONS,
      value: state.accommodationGrouping,
      onChange: actions.setAccommodationGrouping,
    };
  }
  return null;
};

/**
 * The Export control of a list page. It is rendered at the end of the page's filter
 * card (see `SearchToolbar`), is always enabled, and exports everything matching the
 * applied search & filters. Exporting only ticked rows is done from the selection bar
 * above the table (see `SelectionExportButtons`).
 *
 * The page tells it what it can export through `useExportRegistration`; without a
 * registration the button renders nothing.
 */
export default function ExportButton({ className = "" }) {
  const exportState = useExportState();
  const exportActions = useExportActions();
  const { registration, job, includeTeamPlayers } = exportState;
  const { startExport, cancelExport } = exportActions;
  const [anchorEl, setAnchorEl] = useState(null);

  if (!registration || !isExportableModule(registration.module)) return null;

  const isTeams = registration.module === "teams";
  const optionConfig = getExportOptionConfig(
    registration.module,
    exportState,
    exportActions,
  );
  const label = getExportModuleLabel(registration.module);
  const total = Number(registration.total) || 0;
  const filtered = hasUserFilters(registration.params);
  const ownsJob = Boolean(job) && job.module === registration.module;
  const busy = ownsJob;
  const percent =
    busy && job?.total ? Math.min(100, Math.round((job.done / job.total) * 100)) : null;

  const run = (format) => {
    setAnchorEl(null);
    startExport({
      registration,
      scope: "all",
      format,
      includeTeamPlayers: isTeams ? includeTeamPlayers : true,
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={(event) => setAnchorEl(event.currentTarget)}
        disabled={Boolean(job) && !ownsJob}
        aria-label={busy ? "Export in progress" : `Export ${label}`}
        aria-haspopup="menu"
        className={exportButtonClass(className)}
      >
        {busy ? <CircularProgress size={16} thickness={5} color="inherit" /> : <DownloadOutlinedIcon fontSize="small" />}
        <span>{busy ? (percent !== null ? `${percent}%` : "Exporting…") : "Export"}</span>
        {!busy ? <KeyboardArrowDownIcon fontSize="small" className="-mr-1" /> : null}
      </button>

      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        sx={exportMenuSx}
      >
        {busy
          ? [
              <SectionTitle
                key="progress"
                title={`${job.phase}${job.total ? ` (${job.done}/${job.total})` : "…"}`}
                caption={`${job.scope === "selected" ? "Selected" : "All"} ${label} • ${
                  job.format === "pdf" ? "PDF" : "Excel"
                }`}
              />,
              <Divider key="busy-divider" sx={{ my: 0.5 }} />,
              <MenuItem
                key="cancel"
                onClick={() => {
                  setAnchorEl(null);
                  cancelExport();
                }}
                sx={{ minHeight: 42 }}
              >
                <ListItemIcon>
                  <CancelOutlinedIcon fontSize="small" className="text-primary" />
                </ListItemIcon>
                <ListItemText primary="Cancel export" slotProps={{ primary: { fontSize: 14, fontWeight: 600 } }} />
              </MenuItem>,
            ]
          : [
              ...(optionConfig
                ? [
                    <SectionTitle
                      key="export-option-title"
                      title={optionConfig.title}
                      caption={optionConfig.caption}
                    />,
                    ...optionConfig.options.map((option) => {
                      const selected = optionConfig.value === option.value;
                      return (
                        <MenuItem
                          key={option.label}
                          selected={selected}
                          onClick={() => optionConfig.onChange(option.value)}
                          sx={{ minHeight: 40, pl: 4 }}
                        >
                          <ListItemIcon>
                            {selected ? (
                              <RadioButtonCheckedIcon fontSize="small" className="text-primary" />
                            ) : (
                              <RadioButtonUncheckedIcon fontSize="small" className="text-ink-muted" />
                            )}
                          </ListItemIcon>
                          <ListItemText
                            primary={option.label}
                            slotProps={{
                              primary: {
                                fontSize: 14,
                                fontWeight: selected ? 600 : 500,
                              },
                            }}
                          />
                        </MenuItem>
                      );
                    }),
                    <Divider key="export-option-divider" sx={{ my: 0.5 }} />,
                  ]
                : []),
              <SectionTitle
                key="selected-title"
                title={`Export All${total ? ` (${total})` : ""}`}
                caption={
                  filtered
                    ? `All ${label.toLowerCase()} matching the current search & filters`
                    : `All ${label.toLowerCase()} (no filters applied)`
                }
              />,
              ...FORMATS.map(({ id, label: formatLabel, Icon }) => (
                <MenuItem
                  key={id}
                  disabled={total === 0}
                  onClick={() => run(id)}
                  sx={{ minHeight: 42, pl: 4 }}
                >
                  <ListItemIcon>
                    <Icon fontSize="small" className="text-primary" />
                  </ListItemIcon>
                  <ListItemText primary={formatLabel} slotProps={{ primary: { fontSize: 14, fontWeight: 600 } }} />
                </MenuItem>
              )),
            ]}
      </Menu>
    </>
  );
}

/**
 * "Export PDF" / "Export Excel" for the rows ticked in the table. Rendered inside the
 * selection bar (next to "Clear selection") by `DataTable`. While an export is running
 * it shows the progress and a Cancel button instead.
 */
export function SelectionExportButtons() {
  const exportState = useExportState();
  const exportActions = useExportActions();
  const { registration, job, includeTeamPlayers } = exportState;
  const { startExport, cancelExport } = exportActions;

  if (!registration || !isExportableModule(registration.module)) return null;
  if (registration.selectedIds.length === 0) return null;

  const isTeams = registration.module === "teams";
  const optionConfig = getExportOptionConfig(
    registration.module,
    exportState,
    exportActions,
  );
  const buttonClass =
    "inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-semibold text-primary transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 disabled:cursor-not-allowed disabled:opacity-50";

  if (job) {
    const percent = job.total ? Math.min(100, Math.round((job.done / job.total) * 100)) : null;
    return (
      <div className="flex items-center gap-2" role="status">
        <CircularProgress size={14} thickness={5} />
        <span className="text-xs font-semibold text-primary">
          {job.phase}
          {percent !== null ? ` ${percent}%` : "…"}
        </span>
        <button type="button" onClick={cancelExport} className={buttonClass}>
          <CancelOutlinedIcon sx={{ fontSize: 16 }} />
          Cancel
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {optionConfig ? (
        <div
          className="inline-flex h-9 items-center rounded-lg border border-line bg-surface-muted p-0.5"
          role="group"
          aria-label={optionConfig.ariaLabel}
        >
          {optionConfig.options.map((option) => {
            const selected = optionConfig.value === option.value;
            return (
              <button
                key={option.label}
                type="button"
                aria-pressed={selected}
                onClick={() => optionConfig.onChange(option.value)}
                className={`h-8 rounded-md px-2.5 text-xs font-semibold transition-colors ${
                  selected
                    ? "bg-primary text-white shadow-xs"
                    : "text-ink-muted hover:text-primary"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      ) : null}
      {FORMATS.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() =>
            startExport({
              registration,
              scope: "selected",
              format: id,
              includeTeamPlayers: isTeams ? includeTeamPlayers : true,
            })
          }
          className={buttonClass}
        >
          <Icon sx={{ fontSize: 16 }} />
          Export {label}
        </button>
      ))}
    </div>
  );
}
