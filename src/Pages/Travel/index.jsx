import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { useFormik } from "formik";
import * as Yup from "yup";
import AddIcon from "@mui/icons-material/Add";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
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
  TravelContactPersons,
  TravelLocationsModal,
  TravelMobileCard,
} from "../../Component/UI";
import {
  addTravel,
  deleteTravel,
  listTravel,
  setTravelPickedUp,
  updateTravel,
} from "../../util/travelApi";
import {
  addTravelLocation,
  getAllTravelLocations,
} from "../../util/travelLocationApi";
import { REGION_OPTIONS, getRegionLabel } from "../../util/locationOptions";

const TRAVEL_REGION_OPTIONS = REGION_OPTIONS.filter(
  (option) => option.value !== "CENTRAL",
);
import usePagination, { getListSeed } from "../../util/usePagination";
import useRowSelection from "../../util/useRowSelection";
import { useExportRegistration } from "../../util/export/exportContext";
import {
  TRAVEL_MODE_OPTIONS,
  formatTravelTime,
  toDateInputValue,
  toTimeInputValue,
} from "../../util/travelUtils";
import { canManageAccommodation, isTravel } from "../../util/roles";

const TRAVEL_TABS = [
  { id: "arrival", label: "Arrival" },
  { id: "departure", label: "Departure" },
];

const emptyTravelFilters = {
  regions: [],
  modeOfTravel: [],
  stations: [],
  date: "",
};

const travelFiltersEmpty = (value = emptyTravelFilters) =>
  !value.regions.length &&
  !value.modeOfTravel?.length &&
  !value.stations?.length &&
  !value.date;

const travelFilterCount = (value = emptyTravelFilters) =>
  (value.regions?.length || 0) +
  (value.modeOfTravel?.length || 0) +
  (value.stations?.length || 0) +
  (value.date ? 1 : 0);

const emptyForm = {
  region: "",
  modeOfTravel: "",
  date: "",
  time: "",
  station: "",
  memberCount: "",
  contactPersonName: "",
  contactPersonNumber: "",
  contactPerson2Name: "",
  contactPerson2Number: "",
  remarks: "",
};

const formatTravelDate = (value) => {
  const text = String(value || "").trim();
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!iso) return text || "—";
  return `${iso[3]}-${iso[2]}-${iso[1]}`;
};

const renderContactPerson = (name, number) => {
  const contactName = String(name || "").trim();
  const contactNumber = String(number || "").trim();
  if (!contactName && !contactNumber) return "—";
  return (
    <div>
      <div>{contactName || "—"}</div>
      {contactNumber ? (
        <div className="text-xs text-ink-muted">{contactNumber}</div>
      ) : null}
    </div>
  );
};

const renderPickedUpStatus = (pickedUp) => (
  <span
    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
      pickedUp ? "bg-green-50 text-green-700" : "bg-primary-soft text-ink-muted"
    }`}
  >
    {pickedUp ? "Picked Up" : "Not picked up"}
  </span>
);

const PickedUpActionButton = ({ pickedUp, disabled, onClick }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className={`inline-flex h-8 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
      pickedUp
        ? "border-red-200 bg-white text-error hover:bg-red-50"
        : "border-primary bg-primary text-white hover:bg-primary-hover"
    }`}
  >
    {pickedUp ? "Undo Picked Up" : "Picked Up"}
  </button>
);

const Travel = () => {
  const { user: currentUser } = useSelector((state) => state.auth);
  const role = String(currentUser?.role || "").toLowerCase();
  const isAdmin = role === "admin";
  const isTravelUser = isTravel(role);
  const canManage = canManageAccommodation(role);
  const canMarkPickedUp = isTravelUser || isAdmin;

  const [tab, setTab] = useState("arrival");
  const tabRef = useRef("arrival");
  const listSeed = getListSeed(listTravel, {
    direction: "arrival",
    sortDate: "asc",
  });
  const [rows, setRows] = useState(listSeed.rows);
  const [total, setTotal] = useState(listSeed.total);
  const [loading, setLoading] = useState(!listSeed.hit);
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState(emptyTravelFilters);
  const filtersRef = useRef(emptyTravelFilters);
  const [error, setError] = useState("");
  const [appliedParams, setAppliedParams] = useState({
    direction: "arrival",
    travel: "arrival",
    sortDate: "asc",
  });
  const [viewRow, setViewRow] = useState(null);
  const [editingRow, setEditingRow] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formDirection, setFormDirection] = useState("arrival");
  const [formError, setFormError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [undoPickedUpTarget, setUndoPickedUpTarget] = useState(null);
  const [pickedUpBusyId, setPickedUpBusyId] = useState("");
  const [locationsOpen, setLocationsOpen] = useState(false);
  const [locations, setLocations] = useState([]);
  const [addLocationOpen, setAddLocationOpen] = useState(false);
  const [addLocationName, setAddLocationName] = useState("");
  const [addLocationError, setAddLocationError] = useState("");
  const [addLocationSaving, setAddLocationSaving] = useState(false);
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
    module: "travel",
    selectedIds,
    params: appliedParams,
    total,
  });

  const isDeparture = tab === "departure";
  const dateLabel = isDeparture ? "Departure Date" : "Arrival Date";
  const timeLabel = isDeparture ? "Departure Time" : "Arrival Time";
  const stationLabel = isDeparture ? "Departure Station" : "Arrival Station";
  const formIsDeparture = formDirection === "departure";
  const formDateLabel = formIsDeparture ? "Departure Date" : "Arrival Date";
  const formTimeLabel = formIsDeparture ? "Departure Time" : "Arrival Time";
  const formStationLabel = formIsDeparture
    ? "Departure Station"
    : "Arrival Station";

  const loadRecords = useCallback(
    async (
      search = "",
      activeFilters = filtersRef.current,
      nextPage = pageRef.current,
      nextLimit = limitRef.current,
      nextTab = tabRef.current,
    ) => {
      const applied = activeFilters || emptyTravelFilters;
      setError("");
      try {
        const params = {
          q: search || undefined,
          region: applied.regions?.length ? applied.regions.join(",") : undefined,
          modeOfTravel: applied.modeOfTravel?.length
            ? applied.modeOfTravel.join(",")
            : undefined,
          station: applied.stations?.length
            ? applied.stations.join(",")
            : undefined,
          date: applied.date || undefined,
          direction: nextTab,
          travel: nextTab,
          sortDate: "asc",
        };
        const result = await loadPage(
          listTravel,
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
        setError(
          err.response?.data?.message || "Could not load travel records.",
        );
        setRows([]);
        setTotal(0);
      }
    },
    [limitRef, loadPage, pageRef],
  );

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const loadLocations = useCallback(async () => {
    try {
      const res = await getAllTravelLocations();
      const list = Array.isArray(res) ? res : res?.data || [];
      setLocations(list);
    } catch {
      setLocations([]);
    }
  }, []);

  useEffect(() => {
    loadLocations();
  }, [loadLocations]);

  const resetList = () => {
    setQ("");
    filtersRef.current = emptyTravelFilters;
    setFilters(emptyTravelFilters);
    loadRecords("", emptyTravelFilters, 1);
  };

  const commitFilters = (previous, next) => {
    filtersRef.current = next;
    setFilters(next);
    if (!travelFiltersEmpty(previous) && travelFiltersEmpty(next) && !q.trim()) {
      resetList();
    }
  };

  const handleTabChange = (nextTab) => {
    if (nextTab === tabRef.current) return;
    tabRef.current = nextTab;
    setTab(nextTab);
    filtersRef.current = emptyTravelFilters;
    setFilters(emptyTravelFilters);
    setQ("");
    clearSelection();
    resetScroll();
    loadRecords("", emptyTravelFilters, 1, limitRef.current, nextTab);
  };

  const formik = useFormik({
    initialValues: emptyForm,
    enableReinitialize: true,
    validationSchema: Yup.object({
      region: Yup.string().trim().required("Required"),
      modeOfTravel: Yup.string().trim().required("Required"),
      date: Yup.string().trim().required("Required"),
      time: Yup.string().trim().required("Required"),
      station: Yup.string().trim(),
      memberCount: Yup.number()
        .transform((value, original) =>
          original === "" || original == null ? undefined : value,
        )
        .typeError("Must be a number")
        .integer("Must be a whole number")
        .min(1, "Minimum is 1")
        .nullable(),
      contactPersonName: Yup.string().trim(),
      contactPersonNumber: Yup.string()
        .trim()
        .matches(/^\d{10}$/, {
          message: "Enter a valid 10-digit mobile number",
          excludeEmptyString: true,
        }),
      contactPerson2Name: Yup.string().trim(),
      contactPerson2Number: Yup.string()
        .trim()
        .matches(/^\d{10}$/, {
          message: "Enter a valid 10-digit mobile number",
          excludeEmptyString: true,
        }),
      remarks: Yup.string().trim(),
    }),
    onSubmit: async (values, { setSubmitting }) => {
      setFormError("");
      const payload = {
        direction: formDirection,
        region: values.region,
        modeOfTravel: values.modeOfTravel,
        date: values.date,
        time: values.time,
        station: values.station.trim(),
        memberCount:
          values.memberCount === "" || values.memberCount == null
            ? null
            : Number(values.memberCount),
        contactPersonName: values.contactPersonName.trim(),
        contactPersonNumber: values.contactPersonNumber.trim(),
        contactPerson2Name: values.contactPerson2Name.trim(),
        contactPerson2Number: values.contactPerson2Number.trim(),
        remarks: values.remarks.trim(),
      };
      try {
        if (editingRow?.id) {
          await updateTravel(editingRow.id, payload);
        } else {
          await addTravel(payload);
        }
        closeForm();
        if (payload.direction !== tabRef.current) {
          handleTabChange(payload.direction);
        } else {
          await loadRecords(q, filtersRef.current);
        }
      } catch (err) {
        setFormError(
          err.response?.data?.message || "Could not save travel record.",
        );
      } finally {
        setSubmitting(false);
      }
    },
  });

  const locationOptions = useMemo(() => {
    const options = locations
      .map((item) => String(item?.locationName || "").trim())
      .filter(Boolean)
      .map((name) => ({ value: name, label: name }));
    const current = String(formik.values.station || "").trim();
    if (
      current &&
      !options.some(
        (option) => option.value.toLowerCase() === current.toLowerCase(),
      )
    ) {
      options.unshift({ value: current, label: current });
    }
    return options;
  }, [formik.values.station, locations]);

  const stationFilterOptions = useMemo(() => {
    const seen = new Set();
    const options = [];
    const add = (name) => {
      const text = String(name || "").trim();
      const key = text.toLowerCase();
      if (!text || seen.has(key)) return;
      seen.add(key);
      options.push({ value: text, label: text });
    };
    locations.forEach((item) => add(item?.locationName));
    (filters.stations || []).forEach(add);
    return options.sort((a, b) =>
      a.label.localeCompare(b.label, undefined, { sensitivity: "base" }),
    );
  }, [filters.stations, locations]);

  const closeAddLocation = () => {
    if (addLocationSaving) return;
    setAddLocationOpen(false);
    setAddLocationName("");
    setAddLocationError("");
  };

  const openAddLocation = () => {
    if (!isAdmin) return;
    setAddLocationName("");
    setAddLocationError("");
    setAddLocationOpen(true);
  };

  const saveNewLocation = async (event) => {
    event.preventDefault();
    if (!isAdmin || addLocationSaving) return;
    const locationName = addLocationName.trim();
    if (!locationName) {
      setAddLocationError("Required");
      return;
    }
    setAddLocationSaving(true);
    setAddLocationError("");
    try {
      const created = await addTravelLocation({ locationName });
      const savedName =
        String(created?.data?.locationName || locationName).trim() ||
        locationName;
      await loadLocations();
      formik.setFieldValue("station", savedName);
      formik.setFieldTouched("station", true, false);
      setAddLocationOpen(false);
      setAddLocationName("");
      setAddLocationError("");
    } catch (err) {
      setAddLocationError(
        err.response?.data?.message || "Could not save location.",
      );
    } finally {
      setAddLocationSaving(false);
    }
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingRow(null);
    setFormError("");
    setAddLocationOpen(false);
    setAddLocationName("");
    setAddLocationError("");
    formik.resetForm({ values: emptyForm });
  };

  const openCreate = (direction) => {
    setFormDirection(direction === "departure" ? "departure" : "arrival");
    setEditingRow(null);
    setFormError("");
    formik.resetForm({ values: emptyForm });
    setFormOpen(true);
  };

  const openEdit = (row) => {
    setFormDirection(row?.direction === "departure" ? "departure" : "arrival");
    setEditingRow(row);
    setFormError("");
    formik.resetForm({
      values: {
        region: row.region || "",
        modeOfTravel: row.modeOfTravel || "",
        date: toDateInputValue(row.date),
        time: toTimeInputValue(row.time),
        station: row.station || "",
        memberCount: row.memberCount === 0 || row.memberCount ? String(row.memberCount) : "",
        contactPersonName: row.contactPersonName || "",
        contactPersonNumber: row.contactPersonNumber || "",
        contactPerson2Name: row.contactPerson2Name || "",
        contactPerson2Number: row.contactPerson2Number || "",
        remarks: row.remarks || "",
      },
    });
    setFormOpen(true);
  };

  const handleDelete = async () => {
    if (!isAdmin || !deleteTarget?.id) return;
    setError("");
    try {
      await deleteTravel([deleteTarget.id]);
      setDeleteTarget(null);
      if (viewRow && String(viewRow.id) === String(deleteTarget.id)) {
        setViewRow(null);
      }
      await loadRecords(q, filtersRef.current);
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete travel record.");
      setDeleteTarget(null);
    }
  };

  const applyPickedUp = (id, pickedUp) => {
    setRows((current) =>
      current.map((row) =>
        String(row.id) === String(id) ? { ...row, pickedUp } : row,
      ),
    );
    setViewRow((current) =>
      current && String(current.id) === String(id)
        ? { ...current, pickedUp }
        : current,
    );
  };

  const handlePickedUp = async (row) => {
    if (!canMarkPickedUp || !row?.id || row.direction === "departure") return;
    setError("");
    setPickedUpBusyId(String(row.id));
    try {
      await setTravelPickedUp(row.id, true);
      applyPickedUp(row.id, true);
    } catch (err) {
      setError(
        err.response?.data?.message || "Could not mark travel record as picked up.",
      );
    } finally {
      setPickedUpBusyId("");
    }
  };

  const handleUndoPickedUp = async () => {
    if (!canMarkPickedUp || !undoPickedUpTarget?.id) return;
    setError("");
    setPickedUpBusyId(String(undoPickedUpTarget.id));
    try {
      await setTravelPickedUp(undoPickedUpTarget.id, false);
      applyPickedUp(undoPickedUpTarget.id, false);
      setUndoPickedUpTarget(null);
    } catch (err) {
      setError(
        err.response?.data?.message || "Could not reset picked up status.",
      );
      setUndoPickedUpTarget(null);
    } finally {
      setPickedUpBusyId("");
    }
  };

  const columns = useMemo(
    () => [
      {
        key: "region",
        label: "Region",
        cardTitle: true,
        render: (row) => getRegionLabel(row.region) || row.region || "—",
      },
      ...(!isDeparture
        ? [
            {
              key: "pickedUp",
              label: "Picked Up",
              nowrap: true,
              render: (row) => renderPickedUpStatus(Boolean(row.pickedUp)),
            },
          ]
        : []),
      {
        key: "modeOfTravel",
        label: "Mode of Travel",
        render: (row) => row.modeOfTravel || "—",
      },
      {
        key: "date",
        label: dateLabel,
        nowrap: true,
        minWidth: 108,
        render: (row) => formatTravelDate(row.date),
      },
      {
        key: "time",
        label: timeLabel,
        nowrap: true,
        minWidth: 92,
        render: (row) => formatTravelTime(row.time) || "—",
      },
      {
        key: "station",
        label: stationLabel,
        render: (row) => row.station || "—",
      },
      {
        key: "memberCount",
        label: "No. of Members",
        render: (row) =>
          row.memberCount === 0 || row.memberCount ? row.memberCount : "—",
      },
      {
        key: "contactPerson1",
        label: "Contact Person 1",
        render: (row) =>
          renderContactPerson(row.contactPersonName, row.contactPersonNumber),
      },
      {
        key: "contactPerson2",
        label: "Contact Person 2",
        render: (row) =>
          renderContactPerson(row.contactPerson2Name, row.contactPerson2Number),
      },
      {
        key: "remarks",
        label: "Remarks",
        render: (row) => row.remarks || "—",
      },
      ...(isTravelUser && isDeparture
        ? []
        : [
            {
              key: "action",
              label: "Action",
              align: "right",
              minWidth: canMarkPickedUp && !isDeparture ? 220 : undefined,
              cardRole: "action",
              render: (row) =>
                isTravelUser ? (
                  <PickedUpActionButton
                    pickedUp={Boolean(row.pickedUp)}
                    disabled={pickedUpBusyId === String(row.id)}
                    onClick={() =>
                      row.pickedUp
                        ? setUndoPickedUpTarget(row)
                        : handlePickedUp(row)
                    }
                  />
                ) : (
                  <div className="inline-flex items-center justify-end gap-2">
                    {canMarkPickedUp && !isDeparture ? (
                      <PickedUpActionButton
                        pickedUp={Boolean(row.pickedUp)}
                        disabled={pickedUpBusyId === String(row.id)}
                        onClick={() =>
                          row.pickedUp
                            ? setUndoPickedUpTarget(row)
                            : handlePickedUp(row)
                        }
                      />
                    ) : null}
                    <TableActions
                      onView={() => setViewRow(row)}
                      onEdit={isAdmin ? () => openEdit(row) : undefined}
                      onDelete={isAdmin ? () => setDeleteTarget(row) : undefined}
                    />
                  </div>
                ),
            },
          ]),
    ],
    // openEdit and picked-up handlers close over current list/form state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      canMarkPickedUp,
      dateLabel,
      isAdmin,
      isDeparture,
      isTravelUser,
      pickedUpBusyId,
      stationLabel,
      timeLabel,
    ],
  );

  const viewItems = viewRow
    ? [
        {
          label: "Region",
          value: getRegionLabel(viewRow.region) || viewRow.region,
        },
        { label: "Mode of Travel", value: viewRow.modeOfTravel },
        { label: dateLabel, value: formatTravelDate(viewRow.date) },
        { label: timeLabel, value: formatTravelTime(viewRow.time) || "—" },
        { label: stationLabel, value: viewRow.station || "—" },
        {
          label: "No. of Members",
          value:
            viewRow.memberCount === 0 || viewRow.memberCount
              ? viewRow.memberCount
              : "—",
        },
        ...(viewRow.direction !== "departure"
          ? [
              {
                label: "Picked Up",
                value: viewRow.pickedUp ? "Yes" : "No",
              },
            ]
          : []),
        {
          label: "Contact Persons",
          fullWidth: true,
          value: <TravelContactPersons record={viewRow} />,
        },
        { label: "Remarks", value: viewRow.remarks || "—" },
      ]
    : [];

  return (
    <PageShell className="flex min-h-[calc(100dvh-8.5rem)] flex-col">
      <PageHeader
        title="Travel"
        description={`${total} ${isDeparture ? "departure" : "arrival"} records`}
        actions={
          <div className="flex w-full flex-col gap-2 md:w-auto md:flex-row md:flex-wrap">
            {isAdmin ? (
              <Button
                variant="secondary"
                icon={<PlaceOutlinedIcon fontSize="small" />}
                onClick={() => setLocationsOpen(true)}
                className="w-full md:w-auto"
              >
                Locations
              </Button>
            ) : null}
            {canManage ? (
              <div className="grid w-full grid-cols-2 gap-2 md:flex md:w-auto">
                <Button
                  icon={<AddIcon fontSize="small" />}
                  onClick={() => openCreate("arrival")}
                  className="w-full md:w-auto"
                >
                  Add arrival
                </Button>
                <Button
                  icon={<AddIcon fontSize="small" />}
                  onClick={() => openCreate("departure")}
                  className="w-full md:w-auto"
                >
                  Add departure
                </Button>
              </div>
            ) : null}
          </div>
        }
      />

      <div
        className="mb-4 grid w-full grid-cols-2 overflow-hidden rounded-xl border border-line bg-white"
        role="tablist"
        aria-label="Travel sections"
      >
        {TRAVEL_TABS.map((item) => {
          const selected = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => handleTabChange(item.id)}
              className={`min-h-11 px-3 py-2.5 text-sm font-semibold transition ${
                selected
                  ? "bg-primary text-white"
                  : "bg-white text-ink-muted hover:bg-primary-soft hover:text-primary"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        <SearchToolbar
          mobileFilterModal
          activeFilterCount={travelFilterCount(filters)}
          exportable
          value={q}
          onChange={(e) => {
            const next = e.target.value;
            setQ(next);
            if (!next.trim() && travelFiltersEmpty(filtersRef.current)) {
              loadRecords("", emptyTravelFilters, 1);
            }
          }}
          onApply={() => {
            if (!q.trim() && travelFiltersEmpty(filtersRef.current)) {
              resetList();
              return;
            }
            loadRecords(q, filtersRef.current, 1);
          }}
          onReset={resetList}
        >
          <CustomAutocomplete
            multiple
            selectOnlyOnMobile
            size="small"
            label="Region"
            placeholder="All regions"
            value={filters.regions}
            options={TRAVEL_REGION_OPTIONS}
            onChange={(regions) =>
              commitFilters(filtersRef.current, {
                ...filtersRef.current,
                regions,
              })
            }
          />
          <CustomAutocomplete
            multiple
            selectOnlyOnMobile
            size="small"
            label="Mode of Travel"
            placeholder="All modes"
            value={filters.modeOfTravel}
            options={TRAVEL_MODE_OPTIONS}
            onChange={(modeOfTravel) =>
              commitFilters(filtersRef.current, {
                ...filtersRef.current,
                modeOfTravel,
              })
            }
          />
          <CustomAutocomplete
            multiple
            selectOnlyOnMobile
            size="small"
            label={stationLabel}
            placeholder="All locations"
            value={filters.stations}
            options={stationFilterOptions}
            noOptionsText="No locations available."
            onChange={(stations) =>
              commitFilters(filtersRef.current, {
                ...filtersRef.current,
                stations,
              })
            }
          />
          <CustomInput
            label={dateLabel}
            name="travelDate"
            type="date"
            value={filters.date}
            onChange={(event) =>
              commitFilters(filtersRef.current, {
                ...filtersRef.current,
                date: event.target.value,
              })
            }
          />
        </SearchToolbar>

        {error ? <p className="mb-3 text-sm text-red-600">{error}</p> : null}

        <div className="min-h-0 flex-1">
          <DataTable
            columns={columns}
            rows={rows}
            loading={loading}
            loadingText="Loading travel..."
            emptyText={
              isDeparture
                ? "No departure records found."
                : "No arrival records found."
            }
            selectable
            embedMobileSelection
            selectedIds={selectedIds}
            onSelectionChange={setSelectedIds}
            selectionExportable
            renderMobileCard={(row, selection) => (
              <TravelMobileCard
                record={row}
                tab={tab}
                isAdmin={isAdmin}
                canMarkPickedUp={canMarkPickedUp}
                pickedUpBusy={pickedUpBusyId === String(row.id)}
                selected={Boolean(selection?.selected)}
                onToggleSelect={selection?.toggle}
                onView={isTravelUser ? undefined : () => setViewRow(row)}
                onEdit={() => openEdit(row)}
                onDelete={() => setDeleteTarget(row)}
                onPickedUp={() => handlePickedUp(row)}
                onUndoPickedUp={() => setUndoPickedUpTarget(row)}
              />
            )}
            pagination={{
              page,
              limit,
              total,
              loadingMore,
              loadMoreError,
              onResetScroll: resetScroll,
              onLoadMore: () => loadMore(setRows, setTotal),
              onPageChange: (nextPage) =>
                loadRecords(q, filtersRef.current, nextPage),
              onLimitChange: (nextLimit) =>
                loadRecords(q, filtersRef.current, 1, nextLimit),
            }}
          />
        </div>
      </div>

      <DetailModal
        open={Boolean(viewRow)}
        onClose={() => setViewRow(null)}
        title={
          viewRow?.direction === "departure"
            ? "Departure Details"
            : "Arrival Details"
        }
        items={viewItems}
        exportable={false}
        stickyHeader
        maxWidth="640px"
        fullScreenOnMobile
      />

      <FormModal
        open={formOpen}
        onClose={closeForm}
        title={
          editingRow
            ? formIsDeparture
              ? "Edit departure"
              : "Edit arrival"
            : formIsDeparture
              ? "Add departure"
              : "Add arrival"
        }
        maxWidth="560px"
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
              form="travel-form"
              loading={formik.isSubmitting}
            >
              {editingRow ? "Update" : "Save"}
            </Button>
          </>
        }
      >
        <form
          id="travel-form"
          onSubmit={formik.handleSubmit}
          className="flex flex-col gap-3"
        >
          {formError ? <p className="text-sm text-error">{formError}</p> : null}
          <CustomAutocomplete
            label="Region"
            name="region"
            placeholder="Select region"
            value={formik.values.region}
            options={TRAVEL_REGION_OPTIONS}
            onChange={(next) => {
              formik.setFieldValue("region", next || "");
              formik.setFieldTouched("region", true, false);
            }}
            onBlur={formik.handleBlur}
            error={formik.touched.region && formik.errors.region}
            helperText={formik.touched.region && formik.errors.region}
            required
          />
          <CustomSelect
            label="Mode of Travel"
            name="modeOfTravel"
            value={formik.values.modeOfTravel}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={formik.touched.modeOfTravel && formik.errors.modeOfTravel}
            helperText={
              formik.touched.modeOfTravel && formik.errors.modeOfTravel
            }
            options={TRAVEL_MODE_OPTIONS}
            required
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <CustomInput
              label={formDateLabel}
              name="date"
              type="date"
              value={formik.values.date}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.date && formik.errors.date}
              helperText={formik.touched.date && formik.errors.date}
              required
            />
            <CustomInput
              label={formTimeLabel}
              name="time"
              type="time"
              value={formik.values.time}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.time && formik.errors.time}
              helperText={formik.touched.time && formik.errors.time}
              required
            />
          </div>
          <CustomSelect
            label={formStationLabel}
            name="station"
            value={formik.values.station}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={formik.touched.station && formik.errors.station}
            helperText={formik.touched.station && formik.errors.station}
            options={locationOptions}
            placeholder="Select location"
            actionLabel={isAdmin ? "Add new location" : undefined}
            onAction={isAdmin ? openAddLocation : undefined}
          />
          <CustomInput
            label="No. of Members"
            name="memberCount"
            type="number"
            min={1}
            hideSpinButtons
            value={formik.values.memberCount}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={formik.touched.memberCount && formik.errors.memberCount}
            helperText={formik.touched.memberCount && formik.errors.memberCount}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <CustomInput
              label="Contact 1 Name"
              name="contactPersonName"
              value={formik.values.contactPersonName}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={
                formik.touched.contactPersonName &&
                formik.errors.contactPersonName
              }
              helperText={
                formik.touched.contactPersonName &&
                formik.errors.contactPersonName
              }
            />
            <CustomInput
              label="Contact 1 Number"
              name="contactPersonNumber"
              value={formik.values.contactPersonNumber}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={
                formik.touched.contactPersonNumber &&
                formik.errors.contactPersonNumber
              }
              helperText={
                formik.touched.contactPersonNumber &&
                formik.errors.contactPersonNumber
              }
              inputMode="numeric"
            />
            <CustomInput
              label="Contact 2 Name"
              name="contactPerson2Name"
              value={formik.values.contactPerson2Name}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={
                formik.touched.contactPerson2Name &&
                formik.errors.contactPerson2Name
              }
              helperText={
                formik.touched.contactPerson2Name &&
                formik.errors.contactPerson2Name
              }
            />
            <CustomInput
              label="Contact 2 Number"
              name="contactPerson2Number"
              value={formik.values.contactPerson2Number}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={
                formik.touched.contactPerson2Number &&
                formik.errors.contactPerson2Number
              }
              helperText={
                formik.touched.contactPerson2Number &&
                formik.errors.contactPerson2Number
              }
              inputMode="numeric"
            />
          </div>
          <CustomInput
            label="Remarks"
            name="remarks"
            value={formik.values.remarks}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            multiline
            rows={2}
          />
        </form>
      </FormModal>

      <FormModal
        open={addLocationOpen}
        onClose={closeAddLocation}
        title="Add location"
        maxWidth="420px"
        fullScreenOnMobile
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={closeAddLocation}
              disabled={addLocationSaving}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="travel-dropdown-location-form"
              loading={addLocationSaving}
            >
              Save location
            </Button>
          </>
        }
      >
        <form
          id="travel-dropdown-location-form"
          onSubmit={saveNewLocation}
          className="flex flex-col gap-3"
        >
          <CustomInput
            label="Location name"
            name="locationName"
            value={addLocationName}
            onChange={(event) => {
              setAddLocationName(event.target.value);
              if (addLocationError) setAddLocationError("");
            }}
            error={Boolean(addLocationError)}
            helperText={addLocationError || " "}
            required
          />
        </form>
      </FormModal>

      {isAdmin ? (
        <TravelLocationsModal
          open={locationsOpen}
          onClose={() => setLocationsOpen(false)}
          isAdmin
          onChanged={loadLocations}
        />
      ) : null}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={
          deleteTarget?.direction === "departure"
            ? "Delete departure?"
            : "Delete arrival?"
        }
        description={getDeleteDescription(
          getRegionLabel(deleteTarget?.region) || deleteTarget?.station,
        )}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />

      <ConfirmModal
        open={Boolean(undoPickedUpTarget)}
        title="Undo Picked Up?"
        description={
          undoPickedUpTarget
            ? `Reset picked up for "${getRegionLabel(undoPickedUpTarget.region) || undoPickedUpTarget.region || "this arrival"}"? Members will no longer be marked as picked up.`
            : "Reset picked up for this arrival?"
        }
        confirmText="Undo Picked Up"
        confirmVariant="danger"
        onClose={() => setUndoPickedUpTarget(null)}
        onConfirm={handleUndoPickedUp}
      />
    </PageShell>
  );
};

export default Travel;
