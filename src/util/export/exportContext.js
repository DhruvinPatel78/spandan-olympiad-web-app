import { createContext, useContext, useEffect } from "react";

/**
 * Export state is split in two contexts on purpose:
 *  - actions: stable references only, so pages that register themselves never
 *    re-render while an export reports progress.
 *  - state:   the registered page + the running job (only the header reads it).
 */
export const ExportActionsContext = createContext({
  setRegistration: () => {},
  setIncludeTeamPlayers: () => {},
  setAccommodationGrouping: () => {},
  startExport: async () => {},
  cancelExport: () => {},
});

export const ExportStateContext = createContext({
  registration: null,
  job: null,
  includeTeamPlayers: true,
  accommodationGrouping: "accommodation",
});

export const useExportActions = () => useContext(ExportActionsContext);
export const useExportState = () => useContext(ExportStateContext);

/**
 * A list page calls this to tell its Export button (in the filter card) what it can export:
 *  - module:      key from the export registry ("players", "teams", ...)
 *  - selectedIds: ids ticked in the table (drives "Export Selected")
 *  - selectedRows: the ticked records already loaded on the page
 *  - params:      the currently APPLIED search + filters
 *  - total:       number of records matching those params
 */
export const useExportRegistration = ({
  module,
  selectedIds = [],
  selectedRows = [],
  params = {},
  total = 0,
}) => {
  const { setRegistration } = useContext(ExportActionsContext);
  const selectedKey = selectedIds.join(",");
  const paramsKey = JSON.stringify(params ?? {});

  useEffect(() => {
    setRegistration({ module, selectedIds, selectedRows, params, total });
    // selectedIds/params are tracked through their serialized keys.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [module, selectedKey, selectedRows, paramsKey, total, setRegistration]);

  useEffect(() => () => setRegistration(null), [setRegistration]);
};
