import { useState } from "react";
import { useSelector } from "react-redux";
import {
  Divider,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
} from "@mui/material";
import DownloadOutlinedIcon from "@mui/icons-material/DownloadOutlined";
import PictureAsPdfOutlinedIcon from "@mui/icons-material/PictureAsPdfOutlined";
import TableChartOutlinedIcon from "@mui/icons-material/TableChartOutlined";
import LibraryBooksOutlinedIcon from "@mui/icons-material/LibraryBooksOutlined";
import Button from "./Button";
import { fetchExportDataset } from "../../util/export/exportService";

const MODULE_LABELS = {
  all: "All Data",
  players: "Players",
  teams: "Teams",
  events: "Events",
  users: "Users",
};

/**
 * Reusable PDF & Excel export dropdown matching the Spandan Olympiad UI.
 * Supports exporting the current module (filtered or full) as well as
 * comprehensive multi-module reports.
 */
export default function ExportMenu({
  module = "all",
  filters = {},
  onError,
  label = "Export",
  variant = "secondary",
  className = "",
}) {
  const { user } = useSelector((state) => state.auth);
  const [anchorEl, setAnchorEl] = useState(null);
  const [busy, setBusy] = useState(false);

  const hasFilter = Boolean(filters?.q && String(filters.q).trim());
  const isSingleModule = module !== "all";
  const moduleLabel = MODULE_LABELS[module] || "Report";

  const runExport = async ({ format, targetModule, useFilters }) => {
    setAnchorEl(null);
    setBusy(true);
    try {
      const activeFilters = useFilters ? filters : {};
      const dataset = await fetchExportDataset({
        module: targetModule,
        filters: activeFilters,
        userRole: user?.role || "",
        includeAllModules: targetModule === "all",
      });
      const generatedBy = user?.name || user?.userName || "Portal Staff";

      if (format === "pdf") {
        const { exportToPDF } = await import("../../util/export/exportPDF");
        await exportToPDF({
          module: targetModule,
          dataset,
          filters: activeFilters,
          generatedBy,
        });
      } else {
        const { exportToExcel } = await import("../../util/export/exportExcel");
        exportToExcel({
          module: targetModule,
          dataset,
          filters: activeFilters,
          generatedBy,
        });
      }
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Could not generate export file.";
      if (typeof onError === "function") {
        onError(msg);
      } else {
        console.error("export-failed", err);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button
        variant={variant}
        loading={busy}
        icon={<DownloadOutlinedIcon fontSize="small" />}
        onClick={(e) => setAnchorEl(e.currentTarget)}
        className={className}
      >
        {label}
      </Button>

      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        sx={{
          mt: 1,
          "& .MuiPaper-root": {
            borderRadius: "10px",
            boxShadow: "0 8px 24px rgba(107, 26, 120, 0.12)",
            minWidth: 230,
            border: "1px solid #e8dde9",
          },
        }}
      >
        {isSingleModule ? (
          [
            <MenuItem
              key="mod-pdf"
              onClick={() =>
                runExport({
                  format: "pdf",
                  targetModule: module,
                  useFilters: hasFilter,
                })
              }
            >
              <ListItemIcon>
                <PictureAsPdfOutlinedIcon fontSize="small" className="text-primary" />
              </ListItemIcon>
              <ListItemText
                primary={
                  hasFilter
                    ? `Export Filtered ${moduleLabel} (PDF)`
                    : `Export ${moduleLabel} (PDF)`
                }
              />
            </MenuItem>,
            <MenuItem
              key="mod-excel"
              onClick={() =>
                runExport({
                  format: "excel",
                  targetModule: module,
                  useFilters: hasFilter,
                })
              }
            >
              <ListItemIcon>
                <TableChartOutlinedIcon fontSize="small" className="text-primary" />
              </ListItemIcon>
              <ListItemText
                primary={
                  hasFilter
                    ? `Export Filtered ${moduleLabel} (Excel)`
                    : `Export ${moduleLabel} (Excel)`
                }
              />
            </MenuItem>,
            ...(hasFilter
              ? [
                  <MenuItem
                    key="mod-all-pdf"
                    onClick={() =>
                      runExport({
                        format: "pdf",
                        targetModule: module,
                        useFilters: false,
                      })
                    }
                  >
                    <ListItemIcon>
                      <PictureAsPdfOutlinedIcon fontSize="small" className="text-ink-muted" />
                    </ListItemIcon>
                    <ListItemText primary={`Export All ${moduleLabel} (PDF)`} />
                  </MenuItem>,
                  <MenuItem
                    key="mod-all-excel"
                    onClick={() =>
                      runExport({
                        format: "excel",
                        targetModule: module,
                        useFilters: false,
                      })
                    }
                  >
                    <ListItemIcon>
                      <TableChartOutlinedIcon fontSize="small" className="text-ink-muted" />
                    </ListItemIcon>
                    <ListItemText primary={`Export All ${moduleLabel} (Excel)`} />
                  </MenuItem>,
                ]
              : []),
            <Divider key="div" />,
          ]
        ) : null}

        <MenuItem
          onClick={() =>
            runExport({
              format: "pdf",
              targetModule: "all",
              useFilters: false,
            })
          }
        >
          <ListItemIcon>
            <LibraryBooksOutlinedIcon fontSize="small" className="text-primary" />
          </ListItemIcon>
          <ListItemText primary="Export All Data (PDF)" />
        </MenuItem>

        <MenuItem
          onClick={() =>
            runExport({
              format: "excel",
              targetModule: "all",
              useFilters: false,
            })
          }
        >
          <ListItemIcon>
            <TableChartOutlinedIcon fontSize="small" className="text-primary" />
          </ListItemIcon>
          <ListItemText primary="Export All Data (Excel)" />
        </MenuItem>
      </Menu>
    </>
  );
}
