import { useCallback, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { Alert, Snackbar } from "@mui/material";
import { getExportModuleLabel, runBulkExport } from "./bulkExport";
import {
  ExportActionsContext,
  ExportStateContext,
} from "./exportContext";

const PROGRESS_INTERVAL_MS = 120;

/**
 * Owns the single running export (so it keeps going and reports to the header
 * even if the user navigates between pages) and shows the result/error toast.
 */
export default function ExportProvider({ children }) {
  const { user } = useSelector((state) => state.auth);
  const userRef = useRef(user);
  userRef.current = user;

  const [registration, setRegistrationState] = useState(null);
  const [job, setJob] = useState(null);
  const [includeTeamPlayers, setIncludeTeamPlayers] = useState(true);
  const [accommodationGrouping, setAccommodationGrouping] = useState("accommodation");
  const [notice, setNotice] = useState(null);
  const controllerRef = useRef(null);
  const lastProgressRef = useRef(0);

  const setRegistration = useCallback((next) => {
    setRegistrationState(next);
    if (!next) {
      setIncludeTeamPlayers(true);
      setAccommodationGrouping("accommodation");
    }
  }, []);

  const cancelExport = useCallback(() => {
    controllerRef.current?.abort();
  }, []);

  const startExport = useCallback(
    async ({
      registration: target,
      scope,
      format,
      includeTeamPlayers: includePlayersOverride,
      accommodationGrouping: groupingOverride,
    }) => {
      if (controllerRef.current || !target) return;

      const effectiveIncludePlayers =
        includePlayersOverride ?? includeTeamPlayers;
      const controller = new AbortController();
      controllerRef.current = controller;
      lastProgressRef.current = 0;
      setNotice(null);
      setJob({
        module: target.module,
        scope,
        format,
        phase: "Starting",
        done: 0,
        total: 0,
      });

      try {
        const result = await runBulkExport({
          module: target.module,
          scope,
          format,
          ids: target.selectedIds,
          selectedRows: target.selectedRows,
          params: target.params,
          user: userRef.current,
          includeTeamPlayers: effectiveIncludePlayers,
          accommodationGrouping: groupingOverride ?? accommodationGrouping,
          signal: controller.signal,
        onProgress: (progress) => {
          const now = Date.now();
          const finished = progress.total > 0 && progress.done >= progress.total;
          if (!finished && now - lastProgressRef.current < PROGRESS_INTERVAL_MS) {
            return;
          }
          lastProgressRef.current = now;
          setJob((prev) => (prev ? { ...prev, ...progress } : prev));
        },
      });
      setNotice({
        severity: "success",
        message: `${result.count} ${getExportModuleLabel(target.module).toLowerCase()} exported (${result.fileName}).`,
      });
    } catch (err) {
      if (err?.name === "AbortError") {
        setNotice({ severity: "info", message: "Export cancelled." });
      } else {
        console.error("bulk-export-failed", err);
        setNotice({
          severity: "error",
          message:
            err?.response?.data?.message ||
            err?.message ||
            "Could not generate the export file. Please try again.",
        });
      }
      } finally {
        controllerRef.current = null;
        setJob(null);
      }
    },
    [includeTeamPlayers, accommodationGrouping],
  );

  const actions = useMemo(
    () => ({
      setRegistration,
      setIncludeTeamPlayers,
      setAccommodationGrouping,
      startExport,
      cancelExport,
    }),
    [setRegistration, startExport, cancelExport],
  );
  const state = useMemo(
    () => ({ registration, job, includeTeamPlayers, accommodationGrouping }),
    [registration, job, includeTeamPlayers, accommodationGrouping],
  );

  return (
    <ExportActionsContext.Provider value={actions}>
      <ExportStateContext.Provider value={state}>
        {children}
        <Snackbar
          open={Boolean(notice)}
          autoHideDuration={notice?.severity === "error" ? 8000 : 4500}
          onClose={(_event, reason) => {
            if (reason !== "clickaway") setNotice(null);
          }}
          anchorOrigin={{ vertical: "top", horizontal: "center" }}
          sx={{ mt: { xs: 7, md: 9 } }}
        >
          {notice ? (
            <Alert
              severity={notice.severity}
              variant="filled"
              onClose={() => setNotice(null)}
              sx={{
                width: "100%",
                maxWidth: 520,
                overflow: "hidden",
                "& .MuiAlert-message": { overflowWrap: "anywhere" },
              }}
            >
              {notice.message}
            </Alert>
          ) : undefined}
        </Snackbar>
      </ExportStateContext.Provider>
    </ExportActionsContext.Provider>
  );
}
