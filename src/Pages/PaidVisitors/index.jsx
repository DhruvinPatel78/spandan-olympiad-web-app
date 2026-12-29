import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { useFormik } from "formik";
import * as Yup from "yup";
import Switch from "@mui/material/Switch";
import AddIcon from "@mui/icons-material/Add";
import UploadFileOutlinedIcon from "@mui/icons-material/UploadFileOutlined";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import HotelOutlinedIcon from "@mui/icons-material/HotelOutlined";
import { PageShell } from "../../Component/layout";
import {
  Button,
  ConfirmModal,
  CustomAutocomplete,
  CustomInput,
  CustomSelect,
  DataTable,
  DetailModal,
  FormModal,
  getDeleteDescription,
  PageHeader,
  SearchToolbar,
  TableActions,
  TravelFieldsGrid,
  VisitorAccommodationModal,
  VisitorMobileCard,
  VisitorPhoneLink,
  VisitorTravelCell,
} from "../../Component/UI";
import {
  addPaidVisitor,
  bulkImportPaidVisitors,
  deletePaidVisitors,
  getNextPaidVisitorRegisterId,
  listPaidVisitorStations,
  listPaidVisitors,
  setPaidVisitorAccommodation,
  setPaidVisitorsAccommodation,
  updatePaidVisitor,
} from "../../util/paidVisitorApi";
import { parsePaidVisitorImportFile } from "../../util/visitorImport";
import {
  REGION_DATA,
  REGION_OPTIONS,
  getRegionLabel,
  getRegionShortName,
  regionQueryValues,
} from "../../util/locationOptions";
import usePagination, { getListSeed } from "../../util/usePagination";
import useRowSelection from "../../util/useRowSelection";
import { useExportRegistration } from "../../util/export/exportContext";
import {
  canAccessVisitors,
  isStaff as roleIsStaff,
  isTravel as roleIsTravel,
} from "../../util/roles";
import {
  TRAVEL_MODE_OPTIONS,
  emptyTravelFormValues,
  travelFormValuesFromRow,
  travelPayloadFromValues,
} from "../../util/travelUtils";

const ACCOMMODATION_FILTER_OPTIONS = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

/** Map free-text / code region values onto REGION_OPTIONS codes when possible. */
const toRegionOptionValue = (regionName = "") => {
  const text = String(regionName || "").trim();
  if (!text) return "";
  const upper = text.toUpperCase();
  if (REGION_DATA[upper]) return REGION_DATA[upper].code;
  const byLabel = Object.values(REGION_DATA).find(
    (region) => String(region.label).toLowerCase() === text.toLowerCase(),
  );
  return byLabel ? byLabel.code : text;
};

const emptyFilters = {
  regions: [],
  modeOfTravel: [],
  departureTravelMode: [],
  arrivalStations: [],
  departureStations: [],
  accommodation: "",
  dateOfArrival: "",
  dateOfDeparture: "",
};

const filterCount = (value = emptyFilters) =>
  value.regions.length +
  value.modeOfTravel.length +
  value.departureTravelMode.length +
  value.arrivalStations.length +
  value.departureStations.length +
  (value.accommodation ? 1 : 0) +
  (value.dateOfArrival ? 1 : 0) +
  (value.dateOfDeparture ? 1 : 0);

const filtersEmpty = (value = emptyFilters) => filterCount(value) === 0;

const toStationOptions = (names = [], selected = []) => {
  const seen = new Set();
  const options = [];
  [...names, ...selected].forEach((name) => {
    const text = String(name || "").trim();
    const key = text.toLowerCase();
    if (!text || seen.has(key)) return;
    seen.add(key);
    options.push({ value: text, label: text });
  });
  return options.sort((a, b) =>
    a.label.localeCompare(b.label, undefined, { sensitivity: "base" }),
  );
};

const emptyForm = {
  registerId: "",
  familyId: "",
  memberName: "",
  regionName: "",
  city: "",
  mobileNo: "",
  ...emptyTravelFormValues,
  remarks: "",
  hasAccommodation: false,
};

const toFormValues = (row) => ({
  registerId: row?.registerId || "",
  familyId: row?.familyId || "",
  memberName: row?.memberName || "",
  regionName: toRegionOptionValue(row?.regionName),
  city: row?.city || "",
  mobileNo: row?.mobileNo || "",
  ...travelFormValuesFromRow(row),
  remarks: row?.remarks || "",
  hasAccommodation: Boolean(row?.hasAccommodation),
});

const PaidVisitors = () => {
  const { user: currentUser } = useSelector((state) => state.auth);
  const role = String(currentUser?.role || "").toLowerCase();
  const isAdmin = role === "admin";
  const isTravelUser = roleIsTravel(role);
  const canAdd = canAccessVisitors(role);
  const canImport = roleIsStaff(role);
  const canSetAccommodation = canAdd && !isTravelUser;

  const listSeed = getListSeed(listPaidVisitors);
  const [rows, setRows] = useState(listSeed.rows);
  const [total, setTotal] = useState(listSeed.total);
  const [loading, setLoading] = useState(!listSeed.hit);
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState(emptyFilters);
  const filtersRef = useRef(emptyFilters);
  const [stationNames, setStationNames] = useState({
    arrival: [],
    departure: [],
  });
  const [arrivalSort, setArrivalSort] = useState("");
  const arrivalSortRef = useRef("");
  const [error, setError] = useState("");
  const [appliedParams, setAppliedParams] = useState({});
  const [viewRow, setViewRow] = useState(null);
  const [editingRow, setEditingRow] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState("edit");
  const [pendingRegisterId, setPendingRegisterId] = useState("");
  const [formError, setFormError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [accommodationTargets, setAccommodationTargets] = useState([]);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const [importResult, setImportResult] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState("");
  const fileInputRef = useRef(null);
  const {
    page,
    limit,
    pageRef,
    limitRef,
    loadingMore,
    loadMoreError,
    loadPage,
    loadMore,
    resetScroll,
  } = usePagination();
  const { selectedIds, setSelectedIds, clearSelection } = useRowSelection(rows);

  useExportRegistration({
    module: "paidVisitors",
    selectedIds,
    params: appliedParams,
    total,
  });

  const loadStations = useCallback(() => {
    listPaidVisitorStations()
      .then((res) => {
        const data = res?.data || {};
        setStationNames({
          arrival: Array.isArray(data.arrival) ? data.arrival : [],
          departure: Array.isArray(data.departure) ? data.departure : [],
        });
      })
      .catch(() => setStationNames({ arrival: [], departure: [] }));
  }, []);

  useEffect(() => {
    loadStations();
  }, [loadStations]);

  const arrivalStationOptions = useMemo(
    () => toStationOptions(stationNames.arrival, filters.arrivalStations),
    [filters.arrivalStations, stationNames.arrival],
  );
  const departureStationOptions = useMemo(
    () => toStationOptions(stationNames.departure, filters.departureStations),
    [filters.departureStations, stationNames.departure],
  );

  const loadPaidVisitors = useCallback(
    async (
      search = "",
      activeFilters = filtersRef.current,
      nextPage = pageRef.current,
      nextLimit = limitRef.current,
    ) => {
      const applied = activeFilters || emptyFilters;
      const regionValues = regionQueryValues(applied.regions);
      const joined = (values) => (values?.length ? values.join(",") : undefined);
      setError("");
      try {
        const params = {
          q: search || undefined,
          region: regionValues.length ? regionValues.join(",") : undefined,
          modeOfTravel: joined(applied.modeOfTravel),
          departureTravelMode: joined(applied.departureTravelMode),
          arrivalStation: joined(applied.arrivalStations),
          departureStation: joined(applied.departureStations),
          accommodation: applied.accommodation || undefined,
          dateOfArrival: applied.dateOfArrival || undefined,
          dateOfDeparture: applied.dateOfDeparture || undefined,
          sortArrival: arrivalSortRef.current || undefined,
        };
        const result = await loadPage(
          listPaidVisitors,
          params,
          nextPage,
          nextLimit,
          { setLoading },
        );
        if (result.aborted) return;
        setAppliedParams(params);
        setRows(result.rows);
        setTotal(result.total);
      } catch (err) {
        setError(err.response?.data?.message || "Could not load paid karykartas.");
        setRows([]);
        setTotal(0);
      }
    },
    [limitRef, loadPage, pageRef],
  );

  useEffect(() => {
    loadPaidVisitors();
  }, [loadPaidVisitors]);

  const resetList = () => {
    setQ("");
    filtersRef.current = emptyFilters;
    setFilters(emptyFilters);
    loadPaidVisitors("", emptyFilters, 1);
  };

  const updateFilter = (key, value) => {
    const previous = filtersRef.current;
    const next = { ...previous, [key]: value };
    filtersRef.current = next;
    setFilters(next);
    if (!filtersEmpty(previous) && filtersEmpty(next)) resetList();
  };

  const toggleArrivalSort = () => {
    const next = arrivalSortRef.current === "asc" ? "desc" : "asc";
    arrivalSortRef.current = next;
    setArrivalSort(next);
    loadPaidVisitors(q, filtersRef.current, 1);
  };

  const regionFormOptions = useMemo(() => {
    const list = [...REGION_OPTIONS];
    const current = toRegionOptionValue(
      formMode === "edit" ? editingRow?.regionName : "",
    );
    if (
      current &&
      !list.some(
        (option) =>
          String(option.value).toLowerCase() === String(current).toLowerCase(),
      )
    ) {
      list.unshift({ value: current, label: current, name: current });
    }
    return list;
  }, [editingRow?.regionName, formMode]);

  const openCreate = async () => {
    if (!canAdd) return;
    setFormMode("create");
    setEditingRow(null);
    setPendingRegisterId("");
    setFormError("");
    setFormOpen(true);
    try {
      const res = await getNextPaidVisitorRegisterId();
      setPendingRegisterId(String(res?.registerId || ""));
    } catch (err) {
      setFormError(
        err.response?.data?.message || "Could not allocate register id.",
      );
    }
  };

  const openEdit = (row) => {
    if (!isAdmin || !row?.id) return;
    setFormMode("edit");
    setEditingRow(row);
    setPendingRegisterId("");
    setFormError("");
    setFormOpen(true);
  };

  const closeForm = () => {
    if (formik.isSubmitting) return;
    setFormOpen(false);
    setEditingRow(null);
    setFormMode("edit");
    setPendingRegisterId("");
    setFormError("");
  };

  const formik = useFormik({
    initialValues:
      formMode === "edit" && editingRow
        ? toFormValues(editingRow)
        : { ...emptyForm, registerId: pendingRegisterId },
    enableReinitialize: true,
    validationSchema: Yup.object({
      registerId:
        formMode === "edit"
          ? Yup.string().trim().required("Required")
          : Yup.string().trim(),
      memberName: Yup.string().trim().required("Required"),
      mobileNo: Yup.string()
        .trim()
        .matches(/^\d{10}$/, {
          message: "Enter a valid 10-digit mobile number",
          excludeEmptyString: true,
        }),
      remarks: Yup.string(),
    }),
    onSubmit: async (values, { setSubmitting }) => {
      setFormError("");
      const { arrivalDetails, departureDetails, ...travel } =
        travelPayloadFromValues(values);
      const payload = {
        familyId: values.familyId.trim(),
        memberName: values.memberName.trim(),
        regionName:
          getRegionLabel(values.regionName.trim()) || values.regionName.trim(),
        city: values.city.trim(),
        mobileNo: values.mobileNo.trim(),
        ...travel,
        remarks: values.remarks.trim(),
        hasAccommodation: isTravelUser ? false : Boolean(values.hasAccommodation),
      };
      try {
        if (formMode === "create") {
          const res = await addPaidVisitor(payload);
          setFormOpen(false);
          setPendingRegisterId("");
          await loadPaidVisitors(q, filtersRef.current, 1);
          loadStations();
          if (res?.data) setViewRow(res.data);
        } else {
          if (!isAdmin || !editingRow?.id) return;
          payload.registerId = values.registerId.trim().replace(/^0+(?=\d)/, "");
          if (isTravelUser) delete payload.hasAccommodation;
          const res = await updatePaidVisitor(editingRow.id, payload);
          const saved = res?.data || { ...editingRow, ...payload };
          setRows((prev) =>
            prev.map((row) => (String(row.id) === String(saved.id) ? saved : row)),
          );
          setViewRow((prev) =>
            prev && String(prev.id) === String(saved.id) ? saved : prev,
          );
          setFormOpen(false);
          setEditingRow(null);
          loadStations();
        }
      } catch (err) {
        setFormError(
          err.response?.data?.message ||
            (formMode === "create"
              ? "Could not create paid karykarta."
              : "Could not update paid karykarta."),
        );
      } finally {
        setSubmitting(false);
      }
    },
  });

  const handleDelete = async () => {
    if (!isAdmin || !deleteTarget?.id) return;
    setError("");
    try {
      await deletePaidVisitors([deleteTarget.id]);
      if (viewRow && String(viewRow.id) === String(deleteTarget.id)) {
        setViewRow(null);
      }
      setDeleteTarget(null);
      clearSelection();
      await loadPaidVisitors(q);
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete paid karykarta.");
      setDeleteTarget(null);
    }
  };

  const handleBulkDelete = async () => {
    if (!isAdmin || !selectedIds.length) return;
    setError("");
    try {
      await deletePaidVisitors(selectedIds);
      setBulkDeleteOpen(false);
      if (viewRow && selectedIds.includes(String(viewRow.id))) setViewRow(null);
      clearSelection();
      await loadPaidVisitors(q);
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete paid karykartas.");
      setBulkDeleteOpen(false);
    }
  };

  const openImport = () => {
    setImportError("");
    setImportResult(null);
    setSelectedFileName("");
    setImportOpen(true);
  };

  const closeImport = () => {
    if (importing) return;
    setImportOpen(false);
    setImportError("");
    setImportResult(null);
    setSelectedFileName("");
    setDragActive(false);
  };

  const runImport = async (file) => {
    if (!canImport || !file || importing) return;
    setImporting(true);
    setImportError("");
    setImportResult(null);
    setSelectedFileName(file.name || "Selected file");
    try {
      const visitors = await parsePaidVisitorImportFile(file);
      if (!visitors.length) {
        throw new Error("No paid karykarta rows found in that file.");
      }
      const result = await bulkImportPaidVisitors(visitors);
      setImportResult({
        imported: Number(result?.imported) || 0,
        skipped: Number(result?.skipped) || 0,
      });
      await loadPaidVisitors(q, filtersRef.current, 1);
      loadStations();
    } catch (err) {
      setImportError(
        err.response?.data?.message ||
          err.message ||
          "Could not import paid karykartas.",
      );
    } finally {
      setImporting(false);
    }
  };

  const columns = [
    {
      key: "registerId",
      label: "Register Id",
      cardTitle: true,
      render: (row) =>
        row.registerId ? (
          <span className="inline-flex whitespace-nowrap rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary">
            {row.registerId}
          </span>
        ) : (
          "—"
        ),
    },
    {
      key: "memberName",
      label: "Name",
      minWidth: 170,
      render: (row) => (
        <div className="min-w-0">
          <div className="font-semibold leading-snug text-ink">
            {row.memberName || "—"}
          </div>
          {row.familyId ? (
            <div className="mt-0.5 text-xs text-ink-muted">
              Family {row.familyId}
            </div>
          ) : null}
        </div>
      ),
    },
    {
      key: "regionName",
      label: "Region",
      nowrap: true,
      render: (row) => {
        const short = getRegionShortName(row.regionName);
        return short ? (
          <span
            title={getRegionLabel(row.regionName) || undefined}
            className="inline-flex rounded-md bg-primary-soft/60 px-1.5 py-0.5 text-xs font-semibold text-ink"
          >
            {short}
          </span>
        ) : (
          "—"
        );
      },
    },
    {
      key: "city",
      label: "City",
      render: (row) => row.city || "—",
    },
    {
      key: "mobileNo",
      label: "Mobile",
      nowrap: true,
      render: (row) =>
        row.mobileNo ? <span className="tabular-nums">{row.mobileNo}</span> : "—",
    },
    {
      key: "hasAccommodation",
      label: "Accommodation",
      render: (row) => {
        if (!row.hasAccommodation) {
          return <span className="text-ink-muted">No</span>;
        }
        return (
          <div className="space-y-0.5">
            <span className="inline-flex rounded-full bg-green-50 px-2 py-0.5 text-xs font-semibold text-green-700">
              {row.accommodation?.name || "Yes"}
            </span>
            {row.accommodationNote ? (
              <div className="text-xs leading-snug text-ink-muted">
                {row.accommodationNote}
              </div>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "dateOfArrival",
      label: "Arrival",
      minWidth: 150,
      sortable: true,
      sortDirection: arrivalSort,
      onSort: toggleArrivalSort,
      render: (row) => (
        <VisitorTravelCell
          date={row.dateOfArrival}
          time={row.timeOfArrival}
          mode={row.modeOfTravel}
          station={row.arrivalStation}
        />
      ),
    },
    {
      key: "dateOfDeparture",
      label: "Departure",
      minWidth: 150,
      render: (row) => (
        <VisitorTravelCell
          date={row.dateOfDeparture}
          time={row.timeOfDeparture}
          mode={row.departureTravelMode}
          station={row.departureStation}
        />
      ),
    },
    {
      key: "remarks",
      label: "Remarks",
      minWidth: 120,
      render: (row) =>
        row.remarks ? (
          <span className="text-xs leading-snug text-ink-muted">{row.remarks}</span>
        ) : (
          "—"
        ),
    },
    {
      key: "action",
      label: "Action",
      align: "right",
      cardRole: "action",
      render: (row) => (
        <TableActions
          onView={() => setViewRow(row)}
          onAccommodation={
            canSetAccommodation ? () => setAccommodationTargets([row]) : undefined
          }
          onEdit={isAdmin ? () => openEdit(row) : undefined}
          onDelete={isAdmin ? () => setDeleteTarget(row) : undefined}
        />
      ),
    },
  ];

  const viewItems = viewRow
    ? [
        { label: "Register Id", value: viewRow.registerId },
        { label: "Family Id", value: viewRow.familyId },
        { label: "Name", value: viewRow.memberName },
        { label: "Region", value: getRegionLabel(viewRow.regionName) || viewRow.regionName },
        { label: "City", value: viewRow.city },
        {
          label: "Mobile",
          value: viewRow.mobileNo ? (
            <span className="inline-flex items-center gap-1.5">
              <span>{viewRow.mobileNo}</span>
              <VisitorPhoneLink
                number={viewRow.mobileNo}
                name={viewRow.memberName || "paid karykarta"}
              />
            </span>
          ) : (
            "—"
          ),
        },
        { label: "Date of arrival", value: viewRow.dateOfArrival },
        { label: "Time of arrival", value: viewRow.timeOfArrival },
        { label: "Arrival Mode of Travel", value: viewRow.modeOfTravel },
        { label: "Arrival station", value: viewRow.arrivalStation },
        { label: "Date of departure", value: viewRow.dateOfDeparture },
        { label: "Time of departure", value: viewRow.timeOfDeparture },
        { label: "Departure Mode of Travel", value: viewRow.departureTravelMode },
        { label: "Departure station", value: viewRow.departureStation },
        {
          label: "Accommodation",
          value: viewRow.hasAccommodation
            ? viewRow.accommodation?.name || "Yes"
            : "No",
        },
        ...(viewRow.hasAccommodation && viewRow.accommodation?.address
          ? [
              {
                label: "Accommodation address",
                value: viewRow.accommodation.address,
              },
            ]
          : []),
        ...(viewRow.hasAccommodation && viewRow.accommodationNote
          ? [
              {
                label: "Accommodation note",
                value: viewRow.accommodationNote,
              },
            ]
          : []),
        { label: "Remarks", value: viewRow.remarks || "—" },
      ]
    : [];

  return (
    <PageShell>
      <PageHeader
        title="Paid Karykartas"
        description={`${total} total paid karykartas`}
        actions={
          <div className="flex flex-wrap gap-2">
            {canAdd ? (
              <Button icon={<AddIcon fontSize="small" />} onClick={openCreate}>
                Add paid karykarta
              </Button>
            ) : null}
            {canImport ? (
              <Button
                icon={<UploadFileOutlinedIcon fontSize="small" />}
                onClick={openImport}
              >
                Import
              </Button>
            ) : null}
          </div>
        }
      />

      <SearchToolbar
        mobileFilterModal
        activeFilterCount={filterCount(filters)}
        exportable
        value={q}
        onChange={(e) => {
          const next = e.target.value;
          setQ(next);
          if (!next.trim() && filtersEmpty(filtersRef.current)) {
            loadPaidVisitors("", emptyFilters, 1);
          }
        }}
        onApply={() => {
          if (!q.trim() && filtersEmpty(filtersRef.current)) {
            resetList();
            return;
          }
          loadPaidVisitors(q, filtersRef.current, 1);
        }}
        onReset={resetList}
      >
        <div className="grid grid-cols-1 items-start gap-x-3 gap-y-3 sm:col-span-2 sm:grid-cols-2 xl:col-span-4 xl:grid-cols-3">
          <CustomAutocomplete
            multiple
            selectOnlyOnMobile
            size="small"
            label="Region"
            placeholder="All regions"
            value={filters.regions}
            options={REGION_OPTIONS}
            onChange={(value) => updateFilter("regions", value)}
          />
          <CustomSelect
            label="Accommodation"
            name="accommodationFilter"
            value={filters.accommodation}
            onChange={(event) =>
              updateFilter("accommodation", event.target.value)
            }
            options={ACCOMMODATION_FILTER_OPTIONS}
            placeholder="All"
            helperText=""
          />
          <CustomAutocomplete
            multiple
            selectOnlyOnMobile
            size="small"
            label="Arrival Mode of Travel"
            placeholder="All modes"
            value={filters.modeOfTravel}
            options={TRAVEL_MODE_OPTIONS}
            onChange={(value) => updateFilter("modeOfTravel", value)}
          />
          <CustomAutocomplete
            multiple
            selectOnlyOnMobile
            size="small"
            label="Departure Mode of Travel"
            placeholder="All modes"
            value={filters.departureTravelMode}
            options={TRAVEL_MODE_OPTIONS}
            onChange={(value) => updateFilter("departureTravelMode", value)}
          />
          <CustomAutocomplete
            multiple
            selectOnlyOnMobile
            size="small"
            label="Arrival Location"
            placeholder="All locations"
            value={filters.arrivalStations}
            options={arrivalStationOptions}
            noOptionsText="No locations available."
            onChange={(value) => updateFilter("arrivalStations", value)}
          />
          <CustomAutocomplete
            multiple
            selectOnlyOnMobile
            size="small"
            label="Departure Location"
            placeholder="All locations"
            value={filters.departureStations}
            options={departureStationOptions}
            noOptionsText="No locations available."
            onChange={(value) => updateFilter("departureStations", value)}
          />
          <CustomInput
            label="Date Of Arrival"
            name="dateOfArrival"
            type="date"
            value={filters.dateOfArrival}
            onChange={(event) => updateFilter("dateOfArrival", event.target.value)}
          />
          <CustomInput
            label="Date Of Departure"
            name="dateOfDeparture"
            type="date"
            value={filters.dateOfDeparture}
            onChange={(event) =>
              updateFilter("dateOfDeparture", event.target.value)
            }
          />
        </div>
      </SearchToolbar>

      {error ? <p className="mb-3 text-sm text-red-600">{error}</p> : null}

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        loadingText="Loading paid karykartas..."
        emptyText="No paid karykartas found."
        selectable
        embedMobileSelection
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        selectionExportable
        renderMobileCard={(row, selection) => (
          <VisitorMobileCard
            visitor={row}
            isAdmin={isAdmin}
            canManage={canSetAccommodation}
            shortRegion
            showDesignation={false}
            selected={Boolean(selection?.selected)}
            onToggleSelect={selection?.toggle}
            onView={() => setViewRow(row)}
            onEdit={() => openEdit(row)}
            onDelete={() => setDeleteTarget(row)}
            onAccommodation={
              canSetAccommodation
                ? () => setAccommodationTargets([row])
                : undefined
            }
          />
        )}
        selectionActions={
          canSetAccommodation || isAdmin ? (
            <>
              {canSetAccommodation ? (
                <button
                  type="button"
                  onClick={() =>
                    setAccommodationTargets(
                      selectedIds.map(
                        (id) =>
                          rows.find((row) => String(row.id) === String(id)) || {
                            id,
                          },
                      ),
                    )
                  }
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-semibold text-primary transition-colors hover:border-primary hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
                >
                  <HotelOutlinedIcon sx={{ fontSize: 16 }} />
                  Accommodation
                </button>
              ) : null}
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => setBulkDeleteOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-error/25 bg-white px-3 text-xs font-semibold text-error transition-colors hover:border-error/50 hover:bg-error/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error/25"
                >
                  <DeleteOutlineOutlinedIcon sx={{ fontSize: 16 }} />
                  Delete
                </button>
              ) : null}
            </>
          ) : null
        }
        pagination={{
          page,
          limit,
          total,
          loadingMore,
          loadMoreError,
          onResetScroll: resetScroll,
          onLoadMore: () => loadMore(setRows, setTotal),
          onPageChange: (nextPage) =>
            loadPaidVisitors(q, filtersRef.current, nextPage),
          onLimitChange: (nextLimit) =>
            loadPaidVisitors(q, filtersRef.current, 1, nextLimit),
        }}
      />

      <DetailModal
        open={Boolean(viewRow)}
        onClose={() => setViewRow(null)}
        title={viewRow?.memberName || "Paid karykarta details"}
        badge={viewRow?.registerId ? `ID ${viewRow.registerId}` : undefined}
        items={viewItems}
        exportable={false}
        stickyHeader
        inlineBadge
        maxWidth="640px"
        fullScreenOnMobile
      />

      <VisitorAccommodationModal
        open={accommodationTargets.length > 0}
        visitor={
          accommodationTargets.length === 1 ? accommodationTargets[0] : null
        }
        visitors={accommodationTargets.length > 1 ? accommodationTargets : null}
        saveOne={setPaidVisitorAccommodation}
        saveMany={setPaidVisitorsAccommodation}
        noun="paid karykarta"
        onClose={() => setAccommodationTargets([])}
        onSuccess={(updated, meta) => {
          const list = meta?.bulk ? updated || [] : updated?.id ? [updated] : [];
          if (!list.length) {
            loadPaidVisitors(q, filtersRef.current);
            return;
          }
          const byId = new Map(list.map((row) => [String(row.id), row]));
          setRows((prev) => prev.map((row) => byId.get(String(row.id)) || row));
          setViewRow((prev) =>
            prev && byId.has(String(prev.id)) ? byId.get(String(prev.id)) : prev,
          );
          if (meta?.bulk) clearSelection();
        }}
      />

      <FormModal
        open={formOpen}
        onClose={closeForm}
        title={formMode === "create" ? "Add paid karykarta" : "Edit paid karykarta"}
        maxWidth="720px"
        fullScreenOnMobile
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={closeForm}
              disabled={formik.isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="paid-visitor-form"
              loading={formik.isSubmitting}
              disabled={formMode === "create" && !formik.values.registerId}
            >
              {formMode === "create" ? "Add paid karykarta" : "Update paid karykarta"}
            </Button>
          </>
        }
      >
        <form
          id="paid-visitor-form"
          onSubmit={formik.handleSubmit}
          className="flex flex-col gap-3"
        >
          {formError ? <p className="text-sm text-error">{formError}</p> : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <CustomInput
              label="Register Id"
              name="registerId"
              value={formik.values.registerId}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.registerId && formik.errors.registerId}
              helperText={
                formMode === "create"
                  ? "Assigned automatically from 5001"
                  : formik.touched.registerId && formik.errors.registerId
              }
              required={formMode === "edit"}
              disabled={formMode === "create" || formik.isSubmitting}
            />
            <CustomInput
              label="Family Id"
              name="familyId"
              value={formik.values.familyId}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              disabled={formik.isSubmitting}
            />
            <CustomInput
              label="Name"
              name="memberName"
              value={formik.values.memberName}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.memberName && formik.errors.memberName}
              helperText={formik.touched.memberName && formik.errors.memberName}
              required
              disabled={formik.isSubmitting}
            />
            <CustomAutocomplete
              label="Region"
              name="regionName"
              placeholder="Select region"
              value={formik.values.regionName}
              options={regionFormOptions}
              selectOnlyOnMobile
              onChange={(next) => {
                formik.setFieldValue("regionName", next || "");
                formik.setFieldTouched("regionName", true, false);
              }}
              onBlur={formik.handleBlur}
              disabled={formik.isSubmitting}
              noOptionsText="No regions available."
            />
            <CustomInput
              label="City"
              name="city"
              value={formik.values.city}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              disabled={formik.isSubmitting}
            />
            <CustomInput
              label="Mobile no"
              name="mobileNo"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              placeholder="10-digit mobile number"
              value={formik.values.mobileNo}
              onChange={(event) => {
                formik.setFieldValue(
                  "mobileNo",
                  String(event.target.value || "").replace(/\D/g, "").slice(0, 10),
                );
              }}
              onBlur={formik.handleBlur}
              error={formik.touched.mobileNo && formik.errors.mobileNo}
              helperText={formik.touched.mobileNo && formik.errors.mobileNo}
              disabled={formik.isSubmitting}
            />
          </div>
          <TravelFieldsGrid
            formik={formik}
            disabled={formik.isSubmitting}
            showDetails={false}
          >
            <div className="sm:col-span-2">
              <CustomInput
                label="Remarks"
                name="remarks"
                placeholder="Notes about this paid karykarta"
                value={formik.values.remarks}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                disabled={formik.isSubmitting}
                multiline
                rows={3}
              />
            </div>
          </TravelFieldsGrid>
          {isTravelUser ? null : (
            <label className="inline-flex items-center gap-2 rounded-2xl border border-line bg-surface-muted/60 p-3 text-sm text-ink">
              <Switch
                checked={Boolean(formik.values.hasAccommodation)}
                onChange={(event) =>
                  formik.setFieldValue("hasAccommodation", event.target.checked)
                }
                disabled={formik.isSubmitting}
                size="small"
                color="primary"
              />
              Accommodation
            </label>
          )}
        </form>
      </FormModal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete paid karykarta?"
        description={getDeleteDescription(deleteTarget?.memberName)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />

      <ConfirmModal
        open={bulkDeleteOpen}
        title={
          selectedIds.length === 1
            ? "Delete paid karykarta?"
            : `Delete ${selectedIds.length} paid karykartas?`
        }
        description={
          selectedIds.length === 1
            ? getDeleteDescription(
                rows.find((row) => String(row.id) === String(selectedIds[0]))
                  ?.memberName,
              )
            : `Are you sure you want to delete ${selectedIds.length} selected paid karykartas? This action cannot be undone.`
        }
        onClose={() => setBulkDeleteOpen(false)}
        onConfirm={handleBulkDelete}
      />

      <FormModal
        open={importOpen}
        onClose={closeImport}
        title="Import paid karykartas"
        maxWidth="520px"
        fullScreenOnMobile
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-ink-muted">
            Upload an Excel file with paid karykarta rows. Other members become
            separate paid karykartas with Register Ids like 1-1, 1-2.
            Accommodation is set to Yes when the Accomodation column says DGR,
            and No otherwise. Duplicate Register Ids are skipped.
          </p>

          <div
            className={`relative overflow-hidden rounded-2xl border-2 border-dashed transition ${
              dragActive
                ? "border-primary bg-primary-soft"
                : "border-line bg-surface-muted hover:border-primary hover:bg-primary-soft/60"
            } ${importing ? "opacity-60" : ""}`}
            onDragEnter={(event) => {
              event.preventDefault();
              event.stopPropagation();
              if (!importing) setDragActive(true);
            }}
            onDragOver={(event) => {
              event.preventDefault();
              event.stopPropagation();
              if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
            }}
            onDragLeave={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setDragActive(false);
            }}
            onDrop={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setDragActive(false);
              const file = event.dataTransfer?.files?.[0];
              if (file) runImport(file);
            }}
          >
            <button
              type="button"
              disabled={importing}
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center gap-1 px-4 py-10 text-center"
            >
              <CloudUploadOutlinedIcon className="text-primary" />
              <p className="text-sm font-semibold text-primary">
                Drag & drop Excel file
              </p>
              <p className="text-xs text-ink-muted">
                .xls, .xlsx, or .csv — or click to browse
              </p>
              {selectedFileName ? (
                <p className="mt-2 text-xs font-medium text-ink">
                  {selectedFileName}
                </p>
              ) : null}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xls,.xlsx,.csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,text/plain"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) runImport(file);
              }}
            />
          </div>

          {importing ? (
            <p className="text-sm text-ink-muted">Importing paid karykartas…</p>
          ) : null}
          {importError ? (
            <p className="text-sm text-red-600">{importError}</p>
          ) : null}
          {importResult ? (
            <p className="rounded-xl border border-line bg-primary-soft px-3 py-2 text-sm text-primary">
              Imported {importResult.imported}
              {importResult.skipped
                ? `, skipped ${importResult.skipped} duplicate${
                    importResult.skipped === 1 ? "" : "s"
                  }`
                : ""}
              .
            </p>
          ) : null}

          <div className="flex justify-end">
            <Button
              type="button"
              variant="secondary"
              onClick={closeImport}
              disabled={importing}
            >
              Close
            </Button>
          </div>
        </div>
      </FormModal>
    </PageShell>
  );
};

export default PaidVisitors;
