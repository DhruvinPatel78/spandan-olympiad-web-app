import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { useFormik } from "formik";
import * as Yup from "yup";
import Switch from "@mui/material/Switch";
import AddIcon from "@mui/icons-material/Add";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import HotelOutlinedIcon from "@mui/icons-material/HotelOutlined";
import HowToRegOutlinedIcon from "@mui/icons-material/HowToRegOutlined";
import PersonOffOutlinedIcon from "@mui/icons-material/PersonOffOutlined";
import UploadFileOutlinedIcon from "@mui/icons-material/UploadFileOutlined";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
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
  MeetingLocationsModal,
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
  addVisitor,
  bulkImportVisitors,
  checkInVisitor,
  checkInVisitors,
  deleteVisitors,
  getNextVisitorRegisterId,
  listVisitorDesignations,
  listVisitorStations,
  listVisitors,
  setVisitorPickedUp,
  updateVisitor,
} from "../../util/visitorApi";
import { getAllMeetingLocations } from "../../util/meetingLocationApi";
import { getAllAccommodations } from "../../util/accommodationApi";
import { parseVisitorImportFile } from "../../util/visitorImport";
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
  isSamaj as roleIsSamaj,
  isStaff as roleIsStaff,
  isTravel as roleIsTravel,
} from "../../util/roles";
import {
  TRAVEL_MODE_OPTIONS,
  emptyTravelFormValues,
  travelFormValuesFromRow,
  travelPayloadFromValues,
} from "../../util/travelUtils";

const ACTIVE_MEETING_STORAGE_KEY = "meeting:activeLocationId";

const idOf = (value) =>
  value && typeof value === "object"
    ? String(value.id || value._id || "")
    : String(value || "");

/** Map free-text / code region values onto REGION_OPTIONS codes when possible. */
const toRegionOptionValue = (regionName = "") => {
  const text = String(regionName || "").trim();
  if (!text) return "";
  const upper = text.toUpperCase();
  if (REGION_DATA[upper]) return REGION_DATA[upper].code;
  const byLabel = Object.values(REGION_DATA).find(
    (region) => String(region.label).toLowerCase() === text.toLowerCase(),
  );
  if (byLabel) return byLabel.code;
  const byNamePart = Object.values(REGION_DATA).find((region) => {
    const namePart = String(region.label)
      .split(" - ")
      .slice(1)
      .join(" - ")
      .trim()
      .toLowerCase();
    return namePart && namePart === text.toLowerCase();
  });
  if (byNamePart) return byNamePart.code;
  return text;
};

const regionOptionsWithShortNames = (options = []) =>
  options.map((option) => {
    const shortName = getRegionShortName(option.value || option.label);
    if (!shortName) return option;
    return { ...option, label: shortName, name: shortName };
  });

const emptyVisitorFilters = {
  regions: [],
  memberTypes: [],
  modeOfTravel: [],
  departureTravelMode: [],
  arrivalStations: [],
  departureStations: [],
  designations: [],
  hasAccommodation: "",
  dateOfArrival: "",
  dateOfDeparture: "",
};

const ACCOMMODATION_FILTER_OPTIONS = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

const visitorFiltersEmpty = (value = emptyVisitorFilters) =>
  !value.regions.length &&
  !value.hasAccommodation &&
  !value.memberTypes?.length &&
  !value.designations?.length &&
  !value.modeOfTravel?.length &&
  !value.departureTravelMode?.length &&
  !value.arrivalStations?.length &&
  !value.departureStations?.length &&
  !value.dateOfArrival &&
  !value.dateOfDeparture;

const visitorFilterCount = (value = emptyVisitorFilters, travelTab = "") =>
  (value.regions?.length || 0) +
  (value.memberTypes?.length || 0) +
  (value.designations?.length || 0) +
  (value.hasAccommodation ? 1 : 0) +
  (travelTab === "departure" ? 0 : value.modeOfTravel?.length || 0) +
  (travelTab === "arrival" ? 0 : value.departureTravelMode?.length || 0) +
  (travelTab === "departure" ? 0 : value.arrivalStations?.length || 0) +
  (travelTab === "arrival" ? 0 : value.departureStations?.length || 0) +
  (travelTab === "departure" ? 0 : value.dateOfArrival ? 1 : 0) +
  (travelTab === "arrival" ? 0 : value.dateOfDeparture ? 1 : 0);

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

const VISITOR_TRAVEL_TABS = [
  { id: "arrival", label: "Arrival" },
  { id: "departure", label: "Departure" },
];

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

const MEMBER_TYPE_OPTIONS = [
  { value: "SAMAJ", label: "SAMAJ" },
  { value: "MAHILASANGH", label: "MAHILASANGH" },
  { value: "YUVASANGH", label: "YUVASANGH" },
];

const SAMAJ_MEMBER_TYPE_OPTIONS = MEMBER_TYPE_OPTIONS.filter(
  (option) => option.value !== "YUVASANGH",
);

const emptyForm = {
  registerId: "",
  memberType: "",
  familyId: "",
  memberName: "",
  regionName: "",
  city: "",
  mobileNo: "",
  membersDesignation: "",
  otherMembers: [],
  ...emptyTravelFormValues,
  remarks: "",
  hasAccommodation: false,
  accommodation: "",
  accommodationNote: "",
};

const toFormValues = (row) => ({
  registerId: row?.registerId || "",
  memberType: row?.memberType || "",
  familyId: row?.familyId || "",
  memberName: row?.memberName || "",
  regionName: toRegionOptionValue(row?.regionName),
  city: row?.city || "",
  mobileNo: row?.mobileNo || "",
  membersDesignation: row?.membersDesignation || "",
  otherMembers: [],
  ...travelFormValuesFromRow(row),
  remarks: row?.remarks || "",
  hasAccommodation: Boolean(row?.hasAccommodation),
  accommodation: row?.hasAccommodation ? idOf(row?.accommodation) : "",
  accommodationNote: row?.hasAccommodation
    ? row?.accommodationNote || ""
    : "",
});

const Visitors = ({ variant = "visitors" } = {}) => {
  const isMeeting = variant === "meeting";
  const { user: currentUser } = useSelector((state) => state.auth);
  const role = String(currentUser?.role || "").toLowerCase();
  const isAdmin = !isMeeting && role === "admin";
  const isSamajUser = roleIsSamaj(role);
  const isStaff = !isMeeting && canAccessVisitors(role);
  const isTravelUser = !isMeeting && roleIsTravel(role);
  const canSetAccommodation = isStaff && !isTravelUser;
  const canAddVisitor = canAccessVisitors(role);
  const canImport = !isMeeting && roleIsStaff(role);
  const travelTabs = !isMeeting && roleIsTravel(role);
  const memberTypeOptions = isSamajUser
    ? SAMAJ_MEMBER_TYPE_OPTIONS
    : MEMBER_TYPE_OPTIONS;

  const [tab, setTab] = useState("arrival");
  const tabRef = useRef("arrival");
  const listSeed = getListSeed(
    listVisitors,
    travelTabs ? { travel: "arrival", sortTravel: "asc" } : {},
  );
  const [rows, setRows] = useState(listSeed.rows);
  const [total, setTotal] = useState(listSeed.total);
  const [loading, setLoading] = useState(!listSeed.hit);
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState(emptyVisitorFilters);
  const filtersRef = useRef(emptyVisitorFilters);
  const [stationNames, setStationNames] = useState({
    arrival: [],
    departure: [],
  });

  useEffect(() => {
    if (isMeeting) return undefined;
    let cancelled = false;
    listVisitorStations()
      .then((res) => {
        if (cancelled) return;
        const data = res?.data || {};
        setStationNames({
          arrival: Array.isArray(data.arrival) ? data.arrival : [],
          departure: Array.isArray(data.departure) ? data.departure : [],
        });
      })
      .catch(() => {
        if (!cancelled) setStationNames({ arrival: [], departure: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [isMeeting]);

  const [designationNames, setDesignationNames] = useState([]);

  useEffect(() => {
    let cancelled = false;
    listVisitorDesignations()
      .then((res) => {
        if (!cancelled) {
          setDesignationNames(Array.isArray(res?.data) ? res.data : []);
        }
      })
      .catch(() => {
        if (!cancelled) setDesignationNames([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const designationOptions = useMemo(
    () => toStationOptions(designationNames, filters.designations),
    [designationNames, filters.designations],
  );

  const arrivalStationOptions = useMemo(
    () => toStationOptions(stationNames.arrival, filters.arrivalStations),
    [filters.arrivalStations, stationNames.arrival],
  );
  const departureStationOptions = useMemo(
    () => toStationOptions(stationNames.departure, filters.departureStations),
    [filters.departureStations, stationNames.departure],
  );
  const [arrivalSort, setArrivalSort] = useState(travelTabs ? "asc" : "");
  const arrivalSortRef = useRef(travelTabs ? "asc" : "");
  const [error, setError] = useState("");
  const [appliedParams, setAppliedParams] = useState({});
  const [viewRow, setViewRow] = useState(null);
  const [editingRow, setEditingRow] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState("edit");
  const [pendingRegisterId, setPendingRegisterId] = useState("");
  const [formError, setFormError] = useState("");
  const [accommodations, setAccommodations] = useState([]);
  const [otherMemberDraft, setOtherMemberDraft] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [undoPickedUpTarget, setUndoPickedUpTarget] = useState(null);
  const [pickedUpBusyId, setPickedUpBusyId] = useState("");
  const [checkInTarget, setCheckInTarget] = useState(null);
  const [meetingLocations, setMeetingLocations] = useState([]);
  const [meetingLocationsOpen, setMeetingLocationsOpen] = useState(false);
  const [selectedMeetingId, setSelectedMeetingId] = useState(() => {
    try {
      return localStorage.getItem(ACTIVE_MEETING_STORAGE_KEY) || "";
    } catch {
      return "";
    }
  });
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [accommodationTargets, setAccommodationTargets] = useState([]);
  const [importOpen, setImportOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importMemberType, setImportMemberType] = useState("");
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
    module: isMeeting ? "meeting" : "visitors",
    selectedIds,
    params: appliedParams,
    total,
  });

  const selectedMeetingIdRef = useRef(selectedMeetingId);
  selectedMeetingIdRef.current = selectedMeetingId;

  const loadVisitors = useCallback(
    async (
      search = "",
      activeFilters = filtersRef.current,
      nextPage = pageRef.current,
      nextLimit = limitRef.current,
    ) => {
      const applied = activeFilters || emptyVisitorFilters;
      const regionValues = regionQueryValues(applied.regions);
      setError("");
      try {
        const meetingLocation =
          isMeeting && selectedMeetingIdRef.current
            ? selectedMeetingIdRef.current
            : undefined;
        // Meeting list requires an active meeting selection.
        if (isMeeting && !meetingLocation) {
          setAppliedParams({});
          setRows([]);
          setTotal(0);
          setLoading(false);
          return;
        }
        const params = {
          q: search || undefined,
          region: regionValues.length ? regionValues.join(",") : undefined,
          memberType: applied.memberTypes?.length
            ? applied.memberTypes.join(",")
            : undefined,
          designation: applied.designations?.length
            ? applied.designations.join("|")
            : undefined,
          hasAccommodation:
            !isMeeting && applied.hasAccommodation
              ? applied.hasAccommodation
              : undefined,
          modeOfTravel:
            !isMeeting &&
            (!travelTabs || tabRef.current === "arrival") &&
            applied.modeOfTravel?.length
              ? applied.modeOfTravel.join(",")
              : undefined,
          departureTravelMode:
            !isMeeting &&
            (!travelTabs || tabRef.current === "departure") &&
            applied.departureTravelMode?.length
              ? applied.departureTravelMode.join(",")
              : undefined,
          arrivalStation:
            !isMeeting &&
            (!travelTabs || tabRef.current === "arrival") &&
            applied.arrivalStations?.length
              ? applied.arrivalStations.join(",")
              : undefined,
          departureStation:
            !isMeeting &&
            (!travelTabs || tabRef.current === "departure") &&
            applied.departureStations?.length
              ? applied.departureStations.join(",")
              : undefined,
          dateOfArrival:
            !isMeeting && (!travelTabs || tabRef.current === "arrival")
              ? applied.dateOfArrival || undefined
              : undefined,
          dateOfDeparture:
            !isMeeting && (!travelTabs || tabRef.current === "departure")
              ? applied.dateOfDeparture || undefined
              : undefined,
          sortArrival: travelTabs
            ? undefined
            : arrivalSortRef.current || undefined,
          travel: travelTabs ? tabRef.current : undefined,
          sortTravel: travelTabs ? "asc" : undefined,
          meetingLocation,
        };
        const result = await loadPage(
          listVisitors,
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
        setError(err.response?.data?.message || "Could not load karykartas.");
        setRows([]);
        setTotal(0);
      }
    },
    [isMeeting, limitRef, loadPage, pageRef, travelTabs],
  );

  useEffect(() => {
    loadVisitors();
  }, [loadVisitors]);

  useEffect(() => {
    if (!isMeeting) return undefined;
    clearSelection();
    loadVisitors(q, filtersRef.current, 1);
    // Reload when the active check-in meeting changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMeetingId, isMeeting]);

  const loadMeetingLocations = useCallback(async () => {
    if (!isMeeting) return;
    try {
      const res = await getAllMeetingLocations();
      const list = Array.isArray(res) ? res : res?.data || [];
      setMeetingLocations(list);
      setSelectedMeetingId((prev) => {
        if (prev && list.some((item) => String(item.id) === String(prev))) {
          return prev;
        }
        const firstId = list[0]?.id ? String(list[0].id) : "";
        try {
          if (firstId) localStorage.setItem(ACTIVE_MEETING_STORAGE_KEY, firstId);
          else localStorage.removeItem(ACTIVE_MEETING_STORAGE_KEY);
        } catch {
          /* ignore */
        }
        return firstId;
      });
    } catch {
      setMeetingLocations([]);
    }
  }, [isMeeting]);

  useEffect(() => {
    loadMeetingLocations();
  }, [loadMeetingLocations]);

  const selectedMeeting = useMemo(
    () =>
      meetingLocations.find(
        (item) => String(item.id) === String(selectedMeetingId),
      ) || null,
    [meetingLocations, selectedMeetingId],
  );

  const meetingLocationOptions = useMemo(
    () =>
      meetingLocations.map((item) => ({
        value: String(item.id),
        label: item.name || "Untitled meeting",
      })),
    [meetingLocations],
  );

  const handleSelectMeeting = (event) => {
    const next = String(event?.target?.value || "");
    setSelectedMeetingId(next);
    try {
      if (next) localStorage.setItem(ACTIVE_MEETING_STORAGE_KEY, next);
      else localStorage.removeItem(ACTIVE_MEETING_STORAGE_KEY);
    } catch {
      /* ignore */
    }
  };

  const requestCheckIn = (payload) => {
    if (payload?.checkedIn && !selectedMeetingId) {
      setError("Add and select a meeting location before check-in.");
      return;
    }
    setCheckInTarget(payload);
  };

  const resetList = () => {
    setQ("");
    filtersRef.current = emptyVisitorFilters;
    setFilters(emptyVisitorFilters);
    loadVisitors("", emptyVisitorFilters, 1);
  };

  const handleTabChange = (nextTab) => {
    if (!travelTabs || nextTab === tabRef.current) return;
    tabRef.current = nextTab;
    setTab(nextTab);
    filtersRef.current = emptyVisitorFilters;
    setFilters(emptyVisitorFilters);
    setQ("");
    clearSelection();
    resetScroll();
    loadVisitors("", emptyVisitorFilters, 1);
  };

  const commitVisitorFilters = (previous, next) => {
    filtersRef.current = next;
    setFilters(next);
    if (!visitorFiltersEmpty(previous) && visitorFiltersEmpty(next)) {
      resetList();
    }
  };

  const handleRegionFilter = (regions) => {
    const previous = filtersRef.current;
    commitVisitorFilters(previous, { ...previous, regions });
  };

  const handleAccommodationFilter = (hasAccommodation) => {
    const previous = filtersRef.current;
    commitVisitorFilters(previous, { ...previous, hasAccommodation });
  };

  const handleMemberTypeFilter = (memberTypes) => {
    const previous = filtersRef.current;
    commitVisitorFilters(previous, { ...previous, memberTypes });
  };

  const handleTravelModeFilter = (modeOfTravel) => {
    const previous = filtersRef.current;
    commitVisitorFilters(previous, { ...previous, modeOfTravel });
  };

  const handleDepartureTravelModeFilter = (departureTravelMode) => {
    const previous = filtersRef.current;
    commitVisitorFilters(previous, { ...previous, departureTravelMode });
  };

  const handleDesignationFilter = (designations) => {
    const previous = filtersRef.current;
    commitVisitorFilters(previous, { ...previous, designations });
  };

  const handleStationFilter = (key, stations) => {
    const previous = filtersRef.current;
    commitVisitorFilters(previous, { ...previous, [key]: stations });
  };

  const handleDateFilter = (key, value) => {
    const previous = filtersRef.current;
    commitVisitorFilters(previous, { ...previous, [key]: value });
  };

  const applyPickedUp = (id, pickedUp) => {
    setRows((current) =>
      current.map((row) =>
        String(row.id) === String(id) ? { ...row, arrivalPickedUp: pickedUp } : row,
      ),
    );
    setViewRow((current) =>
      current && String(current.id) === String(id)
        ? { ...current, arrivalPickedUp: pickedUp }
        : current,
    );
  };

  const handlePickedUp = async (row) => {
    if (!isTravelUser || tabRef.current !== "arrival" || !row?.id) return;
    setError("");
    setPickedUpBusyId(String(row.id));
    try {
      await setVisitorPickedUp(row.id, true);
      applyPickedUp(row.id, true);
    } catch (err) {
      setError(
        err.response?.data?.message || "Could not mark karykarta as picked up.",
      );
    } finally {
      setPickedUpBusyId("");
    }
  };

  const handleUndoPickedUp = async () => {
    if (!isTravelUser || !undoPickedUpTarget?.id) return;
    setError("");
    setPickedUpBusyId(String(undoPickedUpTarget.id));
    try {
      await setVisitorPickedUp(undoPickedUpTarget.id, false);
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

  const toggleArrivalSort = () => {
    if (travelTabs) return;
    const next = arrivalSortRef.current === "asc" ? "desc" : "asc";
    arrivalSortRef.current = next;
    setArrivalSort(next);
    loadVisitors(q, filtersRef.current, 1);
  };

  const accommodationOptions = useMemo(() => {
    const list = accommodations.map((item) => ({
      value: String(item.id),
      label: item.name,
    }));
    const currentId = editingRow?.hasAccommodation
      ? idOf(editingRow?.accommodation)
      : "";
    if (
      currentId &&
      !list.some((option) => option.value === currentId)
    ) {
      list.unshift({
        value: currentId,
        label: editingRow?.accommodation?.name || "Current accommodation",
      });
    }
    return list;
  }, [accommodations, editingRow]);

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
    return isTravelUser ? regionOptionsWithShortNames(list) : list;
  }, [editingRow?.regionName, formMode, isTravelUser]);

  useEffect(() => {
    if (!formOpen || isTravelUser) return undefined;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await getAllAccommodations();
        if (!cancelled) {
          setAccommodations(Array.isArray(res) ? res : res?.data || []);
        }
      } catch {
        if (!cancelled) setAccommodations([]);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [formOpen, isTravelUser]);

  const openCreate = async () => {
    if (!canAddVisitor) return;
    setFormMode("create");
    setEditingRow(null);
    setPendingRegisterId("");
    setOtherMemberDraft("");
    setFormError("");
    setFormOpen(true);
    try {
      const res = await getNextVisitorRegisterId();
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
      memberType: Yup.string().trim().required("Required"),
      mobileNo: Yup.string()
        .trim()
        .matches(/^\d{10}$/, {
          message: "Enter a valid 10-digit mobile number",
          excludeEmptyString: true,
        }),
      accommodation: Yup.string().trim(),
      accommodationNote: Yup.string(),
      remarks: Yup.string(),
    }),
    onSubmit: async (values, { setSubmitting }) => {
      setFormError("");
      const payload = {
        familyId: values.familyId.trim(),
        memberType: values.memberType,
        memberName: values.memberName.trim(),
        regionName: getRegionLabel(values.regionName.trim()) || values.regionName.trim(),
        city: values.city.trim(),
        mobileNo: values.mobileNo.trim(),
        membersDesignation: values.membersDesignation.trim(),
        otherMembers:
          formMode === "create"
            ? (values.otherMembers || [])
                .map((name) => String(name || "").trim())
                .filter(Boolean)
            : undefined,
        ...travelPayloadFromValues(values),
        remarks: values.remarks.trim(),
        hasAccommodation: isTravelUser
          ? false
          : Boolean(values.hasAccommodation),
        accommodation:
          !isTravelUser && values.hasAccommodation
            ? values.accommodation || null
            : null,
        accommodationNote:
          !isTravelUser && values.hasAccommodation
            ? values.accommodationNote.trim()
            : "",
      };
      try {
        if (formMode === "create") {
          if (!canAddVisitor) return;
          const res = await addVisitor(payload);
          setFormOpen(false);
          setEditingRow(null);
          setFormMode("edit");
          setPendingRegisterId("");
          setOtherMemberDraft("");
          setFormError("");
          await loadVisitors(q, filtersRef.current, 1);
          if (res?.data) setViewRow(res.data);
        } else {
          if (!isAdmin || !editingRow?.id) return;
          payload.registerId = values.registerId.trim().replace(/^0+(?=\d)/, "");
          const res = await updateVisitor(editingRow.id, payload);
          const saved = res?.data || { ...editingRow, ...payload };
          setRows((prev) =>
            prev.map((row) =>
              String(row.id) === String(saved.id || editingRow.id)
                ? saved
                : row,
            ),
          );
          setViewRow((prev) =>
            prev && String(prev.id) === String(editingRow.id) ? saved : prev,
          );
          setFormOpen(false);
          setEditingRow(null);
          setFormError("");
          await loadVisitors(q);
        }
      } catch (err) {
        setFormError(
          err.response?.data?.message ||
            (formMode === "create"
              ? "Could not create karykarta."
              : "Could not update karykarta."),
        );
      } finally {
        setSubmitting(false);
      }
    },
  });

  const closeForm = () => {
    if (formik.isSubmitting) return;
    setFormOpen(false);
    setEditingRow(null);
    setFormMode("edit");
    setPendingRegisterId("");
    setOtherMemberDraft("");
    setFormError("");
  };

  const addOtherMemberName = () => {
    const name = otherMemberDraft.trim();
    if (!name) return;
    const existing = Array.isArray(formik.values.otherMembers)
      ? formik.values.otherMembers
      : [];
    if (
      existing.some(
        (item) => String(item).trim().toLowerCase() === name.toLowerCase(),
      )
    ) {
      setOtherMemberDraft("");
      return;
    }
    formik.setFieldValue("otherMembers", [...existing, name]);
    setOtherMemberDraft("");
  };

  const removeOtherMemberName = (index) => {
    const existing = Array.isArray(formik.values.otherMembers)
      ? formik.values.otherMembers
      : [];
    formik.setFieldValue(
      "otherMembers",
      existing.filter((_, itemIndex) => itemIndex !== index),
    );
  };

  const handleDelete = async () => {
    if (!isAdmin || !deleteTarget?.id) return;
    setError("");
    try {
      await deleteVisitors([deleteTarget.id]);
      if (viewRow && String(viewRow.id) === String(deleteTarget.id)) {
        setViewRow(null);
      }
      setDeleteTarget(null);
      clearSelection();
      await loadVisitors(q);
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete karykarta.");
      setDeleteTarget(null);
    }
  };

  const handleCheckIn = async () => {
    if (!isMeeting || !checkInTarget) return;
    const nextCheckedIn = Boolean(checkInTarget.checkedIn);
    const bulkIds = Array.isArray(checkInTarget.ids) ? checkInTarget.ids : [];
    const visitor = checkInTarget.visitor;
    if (nextCheckedIn && !selectedMeetingId) {
      setError("Select a meeting location before check-in.");
      setCheckInTarget(null);
      return;
    }
    setError("");
    try {
      if (bulkIds.length) {
        const res = await checkInVisitors(
          bulkIds,
          nextCheckedIn,
          nextCheckedIn ? selectedMeetingId : null,
        );
        const updatedRows = Array.isArray(res?.data) ? res.data : [];
        setCheckInTarget(null);
        clearSelection();
        if (!updatedRows.length) {
          await loadVisitors(q);
          return;
        }
        const byId = new Map(
          updatedRows.map((row) => [String(row.id), row]),
        );
        setRows((prev) =>
          prev.map((row) => byId.get(String(row.id)) || row),
        );
        setViewRow((prev) =>
          prev && byId.has(String(prev.id)) ? byId.get(String(prev.id)) : prev,
        );
        return;
      }

      if (!visitor?.id) return;
      const res = await checkInVisitor(
        visitor.id,
        nextCheckedIn,
        nextCheckedIn ? selectedMeetingId : null,
      );
      const updated = res?.data;
      setCheckInTarget(null);
      if (!updated?.id) {
        await loadVisitors(q);
        return;
      }
      setRows((prev) =>
        prev.map((row) =>
          String(row.id) === String(updated.id) ? updated : row,
        ),
      );
      setViewRow((prev) =>
        prev && String(prev.id) === String(updated.id) ? updated : prev,
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          (nextCheckedIn
            ? "Could not check in karykarta."
            : "Could not undo check-in."),
      );
      setCheckInTarget(null);
    }
  };

  const handleBulkDelete = async () => {
    if (!isAdmin || !selectedIds.length) return;
    setError("");
    try {
      await deleteVisitors(selectedIds);
      setBulkDeleteOpen(false);
      clearSelection();
      if (viewRow && selectedIds.includes(String(viewRow.id))) {
        setViewRow(null);
      }
      await loadVisitors(q);
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete karykartas.");
      setBulkDeleteOpen(false);
    }
  };

  const closeImport = () => {
    if (importing) return;
    setImportOpen(false);
    setImportMemberType("");
    setImportError("");
    setImportResult(null);
    setSelectedFileName("");
    setDragActive(false);
  };

  const runImport = async (file) => {
    if (!canImport || !file || importing) return;
    if (!importMemberType) {
      setImportError("Select a member type.");
      return;
    }
    setImporting(true);
    setImportError("");
    setImportResult(null);
    setSelectedFileName(file.name || "Selected file");
    try {
      const visitors = await parseVisitorImportFile(file);
      if (!visitors.length) {
        throw new Error("No karykarta rows found in that file.");
      }
      const result = await bulkImportVisitors(visitors, importMemberType);
      setImportResult({
        imported: Number(result?.imported) || 0,
        skipped: Number(result?.skipped) || 0,
      });
      await loadVisitors(q, filtersRef.current, 1);
    } catch (err) {
      setImportError(
        err.response?.data?.message ||
          err.message ||
          "Could not import karykartas.",
      );
    } finally {
      setImporting(false);
    }
  };

  const columns = isMeeting
    ? [
        {
          key: "serial",
          label: "#",
          render: (row) => {
            const index = rows.findIndex(
              (item) => String(item.id) === String(row.id),
            );
            if (index < 0) return "—";
            return rows.length > limit
              ? index + 1
              : (page - 1) * limit + index + 1;
          },
        },
        {
          key: "regionName",
          label: "Region",
          render: (row) => (
            <span title={getRegionLabel(row.regionName) || undefined}>
              {getRegionShortName(row.regionName) || "—"}
            </span>
          ),
        },
        {
          key: "memberName",
          label: "Member name",
          cardTitle: true,
          render: (row) => row.memberName || "—",
        },
        {
          key: "membersDesignation",
          label: "Designation",
          render: (row) => row.membersDesignation || "—",
        },
        {
          key: "mobileNo",
          label: "Mobile",
          render: (row) => row.mobileNo || "—",
        },
        {
          key: "city",
          label: "City",
          render: (row) => row.city || "—",
        },
        {
          key: "action",
          label: "Action",
          align: "right",
          cardRole: "action",
          render: (row) => (
            <TableActions
              onView={() => setViewRow(row)}
              onCheckIn={
                row.checkedIn
                  ? undefined
                  : () => requestCheckIn({ visitor: row, checkedIn: true })
              }
              onCheckOut={
                row.checkedIn
                  ? () => requestCheckIn({ visitor: row, checkedIn: false })
                  : undefined
              }
            />
          ),
        },
      ]
    : [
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
          label: "Member",
          minWidth: 170,
          render: (row) => (
            <div className="min-w-0">
              <div className="font-semibold leading-snug text-ink">
                {row.memberName || "—"}
              </div>
              {row.membersDesignation ? (
                <div className="mt-0.5 text-xs leading-snug text-ink-muted">
                  {row.membersDesignation}
                </div>
              ) : null}
            </div>
          ),
        },
        {
          key: "memberType",
          label: "Type",
          nowrap: true,
          render: (row) => (
            <div className="space-y-1">
              {row.memberType ? (
                <span className="inline-flex rounded-full border border-line px-2 py-0.5 text-[11px] font-semibold text-ink">
                  {row.memberType}
                </span>
              ) : (
                <div>—</div>
              )}
              {row.familyId ? (
                <div className="text-xs text-ink-muted">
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
            row.mobileNo ? (
              <span className="tabular-nums">{row.mobileNo}</span>
            ) : (
              "—"
            ),
        },
        ...(travelTabs && tab === "arrival"
          ? [
              {
                key: "arrivalPickedUp",
                label: "Picked Up",
                nowrap: true,
                render: (row) =>
                  renderPickedUpStatus(Boolean(row.arrivalPickedUp)),
              },
            ]
          : []),
        {
          key: "accommodation",
          label: "Accommodation",
          render: (row) => {
            const name = row.hasAccommodation
              ? row.accommodation?.name || "Yes"
              : "";
            const note = row.hasAccommodation ? row.accommodationNote : "";
            if (!name && !note) {
              return <span className="text-ink-muted">No</span>;
            }
            return (
              <div className="space-y-0.5">
                <span className="inline-flex rounded-full bg-green-50 px-2 py-0.5 text-xs font-semibold text-green-700">
                  {name || "Yes"}
                </span>
                {note ? (
                  <div className="text-xs leading-snug text-ink-muted">
                    {note}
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
          sortable: !travelTabs,
          sortDirection: travelTabs ? "asc" : arrivalSort,
          onSort: travelTabs ? undefined : toggleArrivalSort,
          render: (row) => (
            <VisitorTravelCell
              date={row.dateOfArrival}
              time={row.timeOfArrival}
              mode={row.modeOfTravel}
              station={row.arrivalStation}
              details={row.arrivalDetails}
            />
          ),
        },
        {
          key: "dateOfDeparture",
          label: "Departure",
          minWidth: 150,
          sortable: false,
          render: (row) => (
            <VisitorTravelCell
              date={row.dateOfDeparture}
              time={row.timeOfDeparture}
              mode={row.departureTravelMode}
              station={row.departureStation}
              details={row.departureDetails}
            />
          ),
        },
        {
          key: "action",
          label: "Action",
          align: "right",
          cardRole: "action",
          render: (row) => (
            <div className="inline-flex items-center justify-end gap-2">
              {isTravelUser && tab === "arrival" ? (
                <PickedUpActionButton
                  pickedUp={Boolean(row.arrivalPickedUp)}
                  disabled={pickedUpBusyId === String(row.id)}
                  onClick={() =>
                    row.arrivalPickedUp
                      ? setUndoPickedUpTarget(row)
                      : handlePickedUp(row)
                  }
                />
              ) : null}
              <TableActions
                onView={() => setViewRow(row)}
                onAccommodation={
                  canSetAccommodation
                    ? () => setAccommodationTargets([row])
                    : undefined
                }
                onEdit={isAdmin ? () => openEdit(row) : undefined}
                onDelete={isAdmin ? () => setDeleteTarget(row) : undefined}
              />
            </div>
          ),
        },
      ].filter((column) => {
        if (!travelTabs) return true;
        if (tab === "departure") return column.key !== "dateOfArrival";
        return column.key !== "dateOfDeparture";
      });

  const viewItems = viewRow
    ? [
        { label: "Register Id", value: viewRow.registerId },
        { label: "Member Type", value: viewRow.memberType },
        { label: "Family Id", value: viewRow.familyId },
        { label: "Member name", value: viewRow.memberName },
        {
          label: "Region",
          value: isTravelUser
            ? getRegionShortName(viewRow.regionName)
            : getRegionLabel(viewRow.regionName),
        },
        { label: "City", value: viewRow.city },
        {
          label: "Mobile",
          value: viewRow.mobileNo ? (
            <span className="inline-flex items-center gap-1.5">
              <span>{viewRow.mobileNo}</span>
              <VisitorPhoneLink
                number={viewRow.mobileNo}
                name={viewRow.memberName || "karykarta"}
              />
            </span>
          ) : (
            "—"
          ),
        },
        { label: "Designation", value: viewRow.membersDesignation },
        {
          label: "Checked in",
          value: viewRow.checkedIn ? "✓" : "✗",
        },
        {
          label: "Meeting location",
          value:
            viewRow.meetingLocation?.name ||
            (viewRow.checkedIn ? "—" : "Not checked in"),
        },
        { label: "Date of arrival", value: viewRow.dateOfArrival },
        { label: "Time of arrival", value: viewRow.timeOfArrival },
        { label: "Arrival Mode of Travel", value: viewRow.modeOfTravel },
        { label: "Arrival station", value: viewRow.arrivalStation },
        { label: "Arrival detail", value: viewRow.arrivalDetails || "—" },
        ...(travelTabs
          ? [
              {
                label: "Picked Up",
                value: viewRow.arrivalPickedUp ? "Yes" : "No",
              },
            ]
          : []),
        { label: "Date of departure", value: viewRow.dateOfDeparture },
        { label: "Time of departure", value: viewRow.timeOfDeparture },
        { label: "Departure travel mode", value: viewRow.departureTravelMode },
        { label: "Departure station", value: viewRow.departureStation },
        { label: "Departure detail", value: viewRow.departureDetails || "—" },
        { label: "Remarks", value: viewRow.remarks || "—" },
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
      ]
    : [];

  return (
    <PageShell>
      <PageHeader
        title={isMeeting ? "Meeting" : "Karykartas"}
        description={
          travelTabs
            ? `${total} ${tab === "departure" ? "departure" : "arrival"} karykartas`
            : `${total} total karykartas`
        }
        actions={
          isMeeting ? (
            <div className="flex flex-wrap gap-2">
              {canAddVisitor ? (
                <Button
                  icon={<AddIcon fontSize="small" />}
                  onClick={openCreate}
                >
                  Add karykarta
                </Button>
              ) : null}
              <Button
                variant="secondary"
                icon={<PlaceOutlinedIcon fontSize="small" />}
                onClick={() => setMeetingLocationsOpen(true)}
              >
                Meeting locations
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {canAddVisitor ? (
                <Button
                  icon={<AddIcon fontSize="small" />}
                  onClick={openCreate}
                >
                  Add karykarta
                </Button>
              ) : null}
              {canImport ? (
                <Button
                  icon={<UploadFileOutlinedIcon fontSize="small" />}
                  onClick={() => {
                    setImportMemberType("");
                    setImportError("");
                    setImportResult(null);
                    setSelectedFileName("");
                    setImportOpen(true);
                  }}
                >
                  Import
                </Button>
              ) : null}
            </div>
          )
        }
      />

      {isMeeting ? (
        <div className="mb-4 rounded-xl border border-line bg-white px-3 py-3 shadow-card sm:px-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 w-full sm:max-w-[280px]">
              <CustomSelect
                label="Check in For"
                name="selectedMeetingId"
                value={selectedMeetingId}
                onChange={handleSelectMeeting}
                options={meetingLocationOptions}
                placeholder={
                  meetingLocationOptions.length
                    ? "Select meeting"
                    : "No meetings yet"
                }
                disabled={!meetingLocationOptions.length}
                helperText=""
              />
            </div>
            <p className="pb-0.5 text-xs leading-snug text-ink-muted sm:max-w-md sm:text-right">
              {selectedMeeting ? (
                <>
                  Showing open karykartas and check-ins for{" "}
                  <span className="font-semibold text-primary">
                    {selectedMeeting.name}
                  </span>
                  .
                </>
              ) : (
                <>Add a meeting location, then select it to start check-in.</>
              )}
            </p>
          </div>
        </div>
      ) : null}

      {travelTabs ? (
        <div
          className="mb-4 grid w-full grid-cols-2 overflow-hidden rounded-xl border border-line bg-white"
          role="tablist"
          aria-label="Karykarta travel sections"
        >
          {VISITOR_TRAVEL_TABS.map((item) => {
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
      ) : null}

      <SearchToolbar
        mobileFilterModal
        activeFilterCount={visitorFilterCount(
          filters,
          travelTabs ? tab : "",
        )}
        exportable
        value={q}
        onChange={(e) => {
          const next = e.target.value;
          setQ(next);
          if (!next.trim() && visitorFiltersEmpty(filtersRef.current)) {
            loadVisitors("", emptyVisitorFilters, 1);
          }
        }}
        onApply={() => {
          if (!q.trim() && visitorFiltersEmpty(filtersRef.current)) {
            resetList();
            return;
          }
          loadVisitors(q, filtersRef.current, 1);
        }}
        onReset={resetList}
      >
        {isMeeting ? (
          <>
            <CustomAutocomplete
              multiple
              selectOnlyOnMobile
              size="small"
              label="Region"
              placeholder="All regions"
              value={filters.regions}
              options={REGION_OPTIONS}
              onChange={handleRegionFilter}
            />
            <CustomAutocomplete
              multiple
              selectOnlyOnMobile
              size="small"
              label="Member Type"
              placeholder="All member types"
              value={filters.memberTypes}
              options={memberTypeOptions}
              onChange={handleMemberTypeFilter}
            />
            <CustomAutocomplete
              multiple
              selectOnlyOnMobile
              size="small"
              label="Designation"
              placeholder="All designations"
              value={filters.designations || []}
              options={designationOptions}
              noOptionsText="No designations available."
              onChange={handleDesignationFilter}
            />
          </>
        ) : (
          <div className="grid grid-cols-1 items-start gap-x-3 gap-y-3 sm:col-span-2 sm:grid-cols-2 xl:col-span-4 xl:grid-cols-3">
            <CustomAutocomplete
              multiple
              selectOnlyOnMobile
              size="small"
              label="Region"
              placeholder="All regions"
              value={filters.regions}
              options={
                isTravelUser
                  ? regionOptionsWithShortNames(REGION_OPTIONS)
                  : REGION_OPTIONS
              }
              onChange={handleRegionFilter}
            />
            <CustomAutocomplete
              multiple
              selectOnlyOnMobile
              size="small"
              label="Member Type"
              placeholder="All member types"
              value={filters.memberTypes || []}
              options={memberTypeOptions}
              onChange={handleMemberTypeFilter}
            />
            <CustomAutocomplete
              multiple
              selectOnlyOnMobile
              size="small"
              label="Designation"
              placeholder="All designations"
              value={filters.designations || []}
              options={designationOptions}
              noOptionsText="No designations available."
              onChange={handleDesignationFilter}
            />
            <CustomSelect
              label="Accommodation"
              name="hasAccommodationFilter"
              value={filters.hasAccommodation || ""}
              onChange={(event) => handleAccommodationFilter(event.target.value)}
              options={ACCOMMODATION_FILTER_OPTIONS}
              placeholder="All"
              helperText=""
            />
            {!travelTabs || tab === "arrival" ? (
              <CustomAutocomplete
                multiple
                selectOnlyOnMobile
                size="small"
                label="Arrival Mode of Travel"
                placeholder="All modes"
                value={filters.modeOfTravel}
                options={TRAVEL_MODE_OPTIONS}
                onChange={handleTravelModeFilter}
              />
            ) : null}
            {!travelTabs || tab === "departure" ? (
              <CustomAutocomplete
                multiple
                selectOnlyOnMobile
                size="small"
                label="Departure Mode of Travel"
                placeholder="All modes"
                value={filters.departureTravelMode}
                options={TRAVEL_MODE_OPTIONS}
                onChange={handleDepartureTravelModeFilter}
              />
            ) : null}
            {!travelTabs || tab === "arrival" ? (
              <CustomAutocomplete
                multiple
                selectOnlyOnMobile
                size="small"
                label="Arrival Location"
                placeholder="All locations"
                value={filters.arrivalStations || []}
                options={arrivalStationOptions}
                noOptionsText="No locations available."
                onChange={(stations) =>
                  handleStationFilter("arrivalStations", stations)
                }
              />
            ) : null}
            {!travelTabs || tab === "departure" ? (
              <CustomAutocomplete
                multiple
                selectOnlyOnMobile
                size="small"
                label="Departure Location"
                placeholder="All locations"
                value={filters.departureStations || []}
                options={departureStationOptions}
                noOptionsText="No locations available."
                onChange={(stations) =>
                  handleStationFilter("departureStations", stations)
                }
              />
            ) : null}
            {!travelTabs || tab === "arrival" ? (
              <CustomInput
                label="Date Of Arrival"
                name="dateOfArrival"
                type="date"
                value={filters.dateOfArrival}
                onChange={(event) =>
                  handleDateFilter("dateOfArrival", event.target.value)
                }
              />
            ) : null}
            {!travelTabs || tab === "departure" ? (
              <CustomInput
                label="Date Of Departure"
                name="dateOfDeparture"
                type="date"
                value={filters.dateOfDeparture}
                onChange={(event) =>
                  handleDateFilter("dateOfDeparture", event.target.value)
                }
              />
            ) : null}
          </div>
        )}
      </SearchToolbar>

      {error ? <p className="mb-3 text-sm text-red-600">{error}</p> : null}

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        loadingText="Loading karykartas..."
        emptyText={
          travelTabs
            ? `No ${tab === "departure" ? "departure" : "arrival"} karykartas found.`
            : "No karykartas found."
        }
        getRowClassName={
          isMeeting
            ? (row) =>
                row.checkedIn
                  ? "[&_.text-primary]:!text-green-500 [&_.font-semibold]:!text-green-600"
                  : "[&_.text-primary]:!text-ink [&_.font-semibold]:!text-ink"
            : undefined
        }
        getRowSx={
          isMeeting
            ? (row) =>
                row.checkedIn
                  ? {
                      "& .MuiTableCell-root": {
                        color: "#16a34a",
                        fontWeight: 600,
                      },
                    }
                  : {
                      "& .MuiTableCell-root": {
                        color: "#111827",
                      },
                    }
            : undefined
        }
        selectable
        embedMobileSelection
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        selectionExportable
        renderMobileCard={(row, selection) => (
          <VisitorMobileCard
            visitor={row}
            variant={isMeeting ? "meeting" : "visitors"}
            travelTab={travelTabs ? tab : ""}
            isAdmin={isAdmin}
            canManage={canSetAccommodation}
            canMarkPickedUp={isTravelUser && tab === "arrival"}
            shortRegion
            pickedUpBusy={pickedUpBusyId === String(row.id)}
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
            onPickedUp={() => handlePickedUp(row)}
            onUndoPickedUp={() => setUndoPickedUpTarget(row)}
            onCheckIn={() => requestCheckIn({ visitor: row, checkedIn: true })}
            onCheckOut={() =>
              requestCheckIn({ visitor: row, checkedIn: false })
            }
          />
        )}
        selectionActions={
          isMeeting ? (
            <>
              <button
                type="button"
                onClick={() =>
                  requestCheckIn({
                    ids: selectedIds,
                    checkedIn: true,
                  })
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-semibold text-primary transition-colors hover:border-primary hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
              >
                <HowToRegOutlinedIcon sx={{ fontSize: 16 }} />
                Check in
              </button>
              <button
                type="button"
                onClick={() =>
                  requestCheckIn({
                    ids: selectedIds,
                    checkedIn: false,
                  })
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-error/25 bg-white px-3 text-xs font-semibold text-error transition-colors hover:border-error/50 hover:bg-error/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error/25"
              >
                <PersonOffOutlinedIcon sx={{ fontSize: 16 }} />
                Undo check-in
              </button>
            </>
          ) : (
            <>
              {canSetAccommodation ? (
                <button
                  type="button"
                  onClick={() => {
                    const selected = selectedIds
                      .map((id) =>
                        rows.find((row) => String(row.id) === String(id)),
                      )
                      .filter(Boolean);
                    const missing = selectedIds.filter(
                      (id) =>
                        !selected.some((row) => String(row.id) === String(id)),
                    );
                    setAccommodationTargets([
                      ...selected,
                      ...missing.map((id) => ({ id })),
                    ]);
                  }}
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
          )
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
            loadVisitors(q, filtersRef.current, nextPage),
          onLimitChange: (nextLimit) =>
            loadVisitors(q, filtersRef.current, 1, nextLimit),
        }}
      />

      <DetailModal
        open={Boolean(viewRow)}
        onClose={() => setViewRow(null)}
        title={viewRow?.memberName || "Karykarta details"}
        badge={viewRow?.registerId ? `ID ${viewRow.registerId}` : undefined}
        items={viewItems}
        exportable={false}
        stickyHeader
        inlineBadge
        maxWidth="640px"
        fullScreenOnMobile
      />

      <FormModal
        open={formOpen}
        onClose={closeForm}
        title={formMode === "create" ? "Add karykarta" : "Edit karykarta"}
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
              form="visitor-form"
              loading={formik.isSubmitting}
              disabled={formMode === "create" && !formik.values.registerId}
            >
              {formMode === "create" ? "Add karykarta" : "Update karykarta"}
            </Button>
          </>
        }
      >
        <form
          id="visitor-form"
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
            {/*<div className="sm:col-span-2">*/}
              <CustomInput
                label="Member name"
                name="memberName"
                value={formik.values.memberName}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                error={formik.touched.memberName && formik.errors.memberName}
                helperText={
                  formik.touched.memberName && formik.errors.memberName
                }
                required
                disabled={formik.isSubmitting}
              />
              <CustomSelect
                  label="Member Type"
                  name="memberType"
                  value={formik.values.memberType}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  options={memberTypeOptions}
                  placeholder="Select member type"
                  required
                  error={formik.touched.memberType && formik.errors.memberType}
                  helperText={formik.touched.memberType && formik.errors.memberType}
                  disabled={formik.isSubmitting}
              />
            {/*</div>*/}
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
            <CustomInput
              label="Members designation"
              name="membersDesignation"
              value={formik.values.membersDesignation}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              disabled={formik.isSubmitting}
            />
          </div>
          {formMode === "create" ? (
            <div className="flex flex-col gap-2">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline">
                <div className="min-w-0 flex-1">
                  <CustomInput
                    label="Other members"
                    name="otherMemberDraft"
                    value={otherMemberDraft}
                    onChange={(event) => setOtherMemberDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        addOtherMemberName();
                      }
                    }}
                    placeholder="Enter a name and press Add"
                    disabled={formik.isSubmitting}
                    helperText="Each name is saved as its own karykarta (Register Id-1, -2, …)."
                  />
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={addOtherMemberName}
                  disabled={formik.isSubmitting || !otherMemberDraft.trim()}
                >
                  Add
                </Button>
              </div>
              {Array.isArray(formik.values.otherMembers) &&
              formik.values.otherMembers.length ? (
                <div className="flex flex-wrap gap-2">
                  {formik.values.otherMembers.map((name, index) => (
                    <span
                      key={`${name}-${index}`}
                      className="inline-flex items-center gap-1 rounded-full border border-line bg-white px-2.5 py-1 text-sm text-ink"
                    >
                      {name}
                      <button
                        type="button"
                        className="text-ink-muted hover:text-error"
                        aria-label={`Remove ${name}`}
                        disabled={formik.isSubmitting}
                        onClick={() => removeOtherMemberName(index)}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
          <TravelFieldsGrid formik={formik} disabled={formik.isSubmitting}>
            <div className="sm:col-span-2">
              <CustomInput
                label="Remarks"
                name="remarks"
                placeholder="Notes about this karykarta"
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
          <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface-muted/60 p-3">
            <label className="inline-flex items-center gap-2 text-sm text-ink">
              <Switch
                checked={Boolean(formik.values.hasAccommodation)}
                onChange={(event) => {
                  const enabled = event.target.checked;
                  formik.setValues((values) => ({
                    ...values,
                    hasAccommodation: enabled,
                    accommodation: enabled ? values.accommodation : "",
                    accommodationNote: enabled
                      ? values.accommodationNote
                      : "",
                  }));
                }}
                disabled={formik.isSubmitting}
                size="small"
                color="primary"
              />
              Accommodation
            </label>

            {formik.values.hasAccommodation ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <CustomAutocomplete
                  label="Select accommodation"
                  name="accommodation"
                  placeholder="Select accommodation"
                  value={formik.values.accommodation}
                  options={accommodationOptions}
                  onChange={(next) => {
                    formik.setFieldValue("accommodation", next || "");
                    formik.setFieldTouched("accommodation", true, false);
                  }}
                  onBlur={formik.handleBlur}
                  error={
                    formik.touched.accommodation && formik.errors.accommodation
                  }
                  helperText={
                    formik.touched.accommodation && formik.errors.accommodation
                  }
                  noOptionsText="No accommodations available."
                  disabled={formik.isSubmitting}
                />
                <CustomInput
                  label="Accommodation note"
                  name="accommodationNote"
                  value={formik.values.accommodationNote}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  multiline
                  rows={3}
                  disabled={formik.isSubmitting}
                />
              </div>
            ) : null}
          </div>
          )}
        </form>
      </FormModal>

      <VisitorAccommodationModal
        open={accommodationTargets.length > 0}
        visitor={
          accommodationTargets.length === 1 ? accommodationTargets[0] : null
        }
        visitors={
          accommodationTargets.length > 1 ? accommodationTargets : null
        }
        onClose={() => setAccommodationTargets([])}
        onSuccess={(updated, meta) => {
          if (meta?.bulk) {
            const list = Array.isArray(updated) ? updated : [];
            if (!list.length) {
              clearSelection();
              loadVisitors(q);
              return;
            }
            const byId = new Map(
              list.map((row) => [String(row.id), row]),
            );
            setRows((prev) =>
              prev.map((row) => byId.get(String(row.id)) || row),
            );
            setViewRow((prev) =>
              prev && byId.has(String(prev.id))
                ? byId.get(String(prev.id))
                : prev,
            );
            clearSelection();
            return;
          }
          if (!updated?.id) {
            loadVisitors(q);
            return;
          }
          setRows((prev) =>
            prev.map((row) =>
              String(row.id) === String(updated.id) ? updated : row,
            ),
          );
          setViewRow((prev) =>
            prev && String(prev.id) === String(updated.id) ? updated : prev,
          );
        }}
      />

      <MeetingLocationsModal
        open={meetingLocationsOpen}
        onClose={() => setMeetingLocationsOpen(false)}
        canManage={isMeeting}
        onChanged={loadMeetingLocations}
      />

      <ConfirmModal
        open={Boolean(undoPickedUpTarget)}
        title="Undo Picked Up?"
        description={
          undoPickedUpTarget
            ? `Reset picked up for "${undoPickedUpTarget.memberName || "this karykarta"}"? They will no longer be marked as picked up.`
            : "Reset picked up for this karykarta?"
        }
        confirmText="Undo Picked Up"
        confirmVariant="danger"
        onClose={() => setUndoPickedUpTarget(null)}
        onConfirm={handleUndoPickedUp}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete karykarta?"
        description={getDeleteDescription(deleteTarget?.memberName)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />

      <ConfirmModal
        open={Boolean(checkInTarget)}
        title={
          Array.isArray(checkInTarget?.ids) && checkInTarget.ids.length > 1
            ? checkInTarget?.checkedIn
              ? `Check in ${checkInTarget.ids.length} karykartas?`
              : `Undo check-in for ${checkInTarget.ids.length} karykartas?`
            : checkInTarget?.checkedIn
              ? "Check in karykarta?"
              : "Undo check-in?"
        }
        description={
          Array.isArray(checkInTarget?.ids) && checkInTarget.ids.length
            ? checkInTarget?.checkedIn
              ? `Check in ${checkInTarget.ids.length} selected karykarta${
                  checkInTarget.ids.length === 1 ? "" : "s"
                }${
                  selectedMeeting?.name
                    ? ` for "${selectedMeeting.name}"`
                    : " for the selected meeting"
                }?`
              : `Remove check-in for ${checkInTarget.ids.length} selected karykarta${
                  checkInTarget.ids.length === 1 ? "" : "s"
                }?`
            : checkInTarget?.checkedIn
              ? checkInTarget?.visitor?.memberName
                ? `Check in "${checkInTarget.visitor.memberName}"${
                    selectedMeeting?.name
                      ? ` for "${selectedMeeting.name}"`
                      : " for the selected meeting"
                  }?`
                : selectedMeeting?.name
                  ? `Check in this karykarta for "${selectedMeeting.name}"?`
                  : "Check in this karykarta for the selected meeting?"
              : checkInTarget?.visitor?.memberName
                ? `Remove check-in for "${checkInTarget.visitor.memberName}"?`
                : "Remove check-in for this karykarta?"
        }
        confirmText={checkInTarget?.checkedIn ? "Check in" : "Undo check-in"}
        confirmVariant={checkInTarget?.checkedIn ? "primary" : "danger"}
        onClose={() => setCheckInTarget(null)}
        onConfirm={handleCheckIn}
      />

      <ConfirmModal
        open={bulkDeleteOpen}
        title={
          selectedIds.length === 1
            ? "Delete karykarta?"
            : `Delete ${selectedIds.length} karykartas?`
        }
        description={
          selectedIds.length === 1
            ? getDeleteDescription(
                rows.find((row) => String(row.id) === String(selectedIds[0]))
                  ?.memberName,
              )
            : `Are you sure you want to delete ${selectedIds.length} selected karykartas? This action cannot be undone.`
        }
        onClose={() => setBulkDeleteOpen(false)}
        onConfirm={handleBulkDelete}
      />

      <FormModal
        open={importOpen}
        onClose={closeImport}
        title="Import karykartas"
        maxWidth="520px"
        fullScreenOnMobile
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-ink-muted">
            Upload an Excel file with karykarta rows. Other members become
            separate karykartas. Event Name sets the Register Id prefix when it
            matches, in any letter case: ABKKP SAMAJ KAROBARI SABHA (S),
            MAHILASANGH KAROBARI SABHA (M), Kushal Neo Yuva Khel Mahaotsav (Y).
            Other rows use the member type you selected. Duplicate Register Ids
            are skipped.
          </p>
          <CustomSelect
            label="Member Type"
            name="importMemberType"
            value={importMemberType}
            onChange={(event) => {
              setImportMemberType(event.target.value);
              setImportError("");
            }}
            options={MEMBER_TYPE_OPTIONS}
            placeholder="Select member type"
            required
            disabled={importing}
            helperText=""
          />

          <div
            className={`relative overflow-hidden rounded-2xl border-2 border-dashed transition ${
              dragActive
                ? "border-primary bg-primary-soft"
                : "border-line bg-surface-muted hover:border-primary hover:bg-primary-soft/60"
            } ${importing || !importMemberType ? "opacity-60" : ""}`}
            onDragEnter={(event) => {
              event.preventDefault();
              event.stopPropagation();
              if (!importing && importMemberType) setDragActive(true);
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
              disabled={importing || !importMemberType}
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
            <p className="text-sm text-ink-muted">Importing karykartas…</p>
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

export default Visitors;
