import { useCallback, useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { useFormik } from "formik";
import * as Yup from "yup";
import { InputAdornment, TextField } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import { PageShell } from "../../Component/layout";
import {
  AccommodationDetailHeader,
  Button,
  ConfirmModal,
  CustomAutocomplete,
  CustomInput,
  AccommodationMobileCard,
  DataTable,
  DetailModal,
  FormModal,
  getDeleteDescription,
  MapLinkButton,
  PageHeader,
  PhotoPreviewModal,
  PlayerDetailModal,
  PlayerSelectCard,
  SearchToolbar,
  TableActions,
  TeamAccommodationModal,
  TeamDetailInfo,
  TeamMobileCard,
  VisitorAccommodationModal,
  VisitorMobileCard,
  OtherAccommodationModal,
  OtherStayMobileCard,
  SportsConvenorMobileCard,
} from "../../Component/UI";
import {
  addAccommodation,
  deleteAccommodations,
  listAccommodationOthers,
  listAccommodations,
  updateAccommodation,
} from "../../util/accommodationApi";
import { getTeam, listTeams } from "../../util/teamApi";
import { listVisitors } from "../../util/visitorApi";
import {
  listSportsConvenors,
  setSportsConvenorAccommodation,
} from "../../util/sportsConvenorApi";
import { listPlayers } from "../../util/playerApi";
import { invalidateCache } from "../../util/apiCache";
import { canManageAccommodation } from "../../util/roles";
import {
  getRegionCode,
  getRegionLabel,
  getRegionShortName,
} from "../../util/locationOptions";
import {
  findPlayerIdByName,
  sortTeamPlayersByRole,
} from "../../util/teamCaptain";
import toPascalCase from "../../util/toPascalCase";
import { isWebUrl } from "../../util/mapLink";
import { formatTravelTime } from "../../util/travelUtils";
import { REGION_OPTIONS, regionQueryValues } from "../../util/locationOptions";
import { useExportRegistration } from "../../util/export/exportContext";
import {
  ACCOMMODATION_EXPORT_COLUMNS,
  ACCOMMODATION_OTHER_COLUMNS,
  ACCOMMODATION_ROOM_COLUMNS,
  ACCOMMODATION_ROOM_SUMMARY_COLUMNS,
  ACCOMMODATION_TEAM_COLUMNS,
  ACCOMMODATION_VISITOR_COLUMNS,
  accommodationSectionMeta,
  buildAccommodationReport,
  buildAccommodationRoomReport,
  buildTeamRecord,
  formatTShirtLabel,
} from "../../util/export/exportRecords";
import usePagination, { getListSeed } from "../../util/usePagination";
import useRowSelection from "../../util/useRowSelection";

/** Compact search row for the linked lists inside the accommodation view. */
const LinkedSearch = ({ value, placeholder, onChange, onApply, onReset }) => (
  <form
    className="mb-3 flex min-w-0 items-center gap-2"
    onSubmit={(event) => {
      event.preventDefault();
      onApply();
    }}
  >
    <TextField
      size="small"
      fullWidth
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      className="sm:max-w-sm"
      slotProps={{
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <SearchIcon fontSize="small" className="text-ink-muted" />
            </InputAdornment>
          ),
        },
      }}
    />
    <Button type="submit" className="shrink-0">
      Search
    </Button>
    {value ? (
      <Button variant="secondary" className="shrink-0" onClick={onReset}>
        Clear
      </Button>
    ) : null}
  </form>
);

/** Tab label with a count badge. */
const CountTabLabel = ({ label, count }) => (
  <span className="inline-flex items-center gap-1.5">
    {label}
    <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-primary-soft px-1.5 text-[11px] font-bold text-primary">
      {count}
    </span>
  </span>
);

const emptyForm = {
  name: "",
  address: "",
  contactPersonName: "",
  contactPersonNumber: "",
  mapLocation: "",
};

const VIEW_EXPORT_OPTIONS = [
  { value: "role", label: "User Role wise" },
  { value: "room", label: "Room wise" },
];

const idOf = (value) =>
  value && typeof value === "object"
    ? String(value.id || value._id || "")
    : String(value || "");

const isLinkedToAccommodation = (row, accommodationId) =>
  Boolean(row?.hasAccommodation) &&
  idOf(row?.accommodation) === String(accommodationId || "");

const renderTravelCell = (when, mode, station, details) => {
  if (!when && !mode && !station && !details) return "—";
  return (
    <div className="space-y-0.5">
      {when ? <div>{when}</div> : null}
      {mode ? <div className="text-xs text-ink-muted">{mode}</div> : null}
      {station ? <div className="text-xs text-ink-muted">{station}</div> : null}
      {details ? (
        <div className="whitespace-pre-line text-xs text-ink-muted">
          {details}
        </div>
      ) : null}
    </div>
  );
};

const Accommodations = () => {
  const { user: currentUser } = useSelector((state) => state.auth);
  const isAdmin = String(currentUser?.role || "").toLowerCase() === "admin";
  const canManageLodging = canManageAccommodation(currentUser?.role);

  const [listSeed] = useState(() => {
    // Always refetch so team/visitor link counts stay current.
    invalidateCache(listAccommodations.cacheScope);
    return getListSeed(listAccommodations);
  });
  const [rows, setRows] = useState(listSeed.rows);
  const [total, setTotal] = useState(listSeed.total);
  const [loading, setLoading] = useState(!listSeed.hit);
  const [q, setQ] = useState("");
  const [regions, setRegions] = useState([]);
  const regionsRef = useRef([]);
  // Region values of the loaded list; linked tabs use them so counts agree.
  const appliedRegionRef = useRef("");
  const [appliedRegions, setAppliedRegions] = useState([]);
  const [error, setError] = useState("");
  const [appliedParams, setAppliedParams] = useState({});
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
  const { selectedIds, setSelectedIds } = useRowSelection(rows);

  useExportRegistration({
    module: "accommodations",
    selectedIds,
    params: appliedParams,
    total,
  });
  const [formError, setFormError] = useState("");
  const [viewRow, setViewRow] = useState(null);
  const [viewExportGrouping, setViewExportGrouping] = useState("role");
  const [linkedTeams, setLinkedTeams] = useState([]);
  const [linkedVisitors, setLinkedVisitors] = useState([]);
  const [linkedTeamsLoading, setLinkedTeamsLoading] = useState(false);
  const [linkedVisitorsLoading, setLinkedVisitorsLoading] = useState(false);
  const [linkedOthers, setLinkedOthers] = useState([]);
  const [linkedOthersLoading, setLinkedOthersLoading] = useState(false);
  const [linkedMembers, setLinkedMembers] = useState([]);
  const [linkedMembersLoading, setLinkedMembersLoading] = useState(false);
  const [linkedMemberQ, setLinkedMemberQ] = useState("");
  const [accommodationMember, setAccommodationMember] = useState(null);
  const [linkedTeamQ, setLinkedTeamQ] = useState("");
  const [linkedVisitorQ, setLinkedVisitorQ] = useState("");
  const [linkedTeamView, setLinkedTeamView] = useState(null);
  const [linkedTeamViewLoading, setLinkedTeamViewLoading] = useState(false);
  const [linkedViewPlayer, setLinkedViewPlayer] = useState(null);
  const [linkedVisitorView, setLinkedVisitorView] = useState(null);
  const [accommodationTeam, setAccommodationTeam] = useState(null);
  const [accommodationVisitor, setAccommodationVisitor] = useState(null);
  const [accommodationOther, setAccommodationOther] = useState(null);
  const [previewImage, setPreviewImage] = useState(null);

  const openLinkedTeamView = async (row) => {
    if (!row?.id) return;
    setLinkedViewPlayer(null);
    setLinkedTeamView(row);
    setLinkedTeamViewLoading(true);
    try {
      const full = await getTeam(row.id);
      setLinkedTeamView((prev) =>
        prev && String(prev.id) === String(row.id) ? full : prev,
      );
    } catch {
      // Keep the list row summary if detail fetch fails.
    } finally {
      setLinkedTeamViewLoading(false);
    }
  };

  const openLinkedPlayerView = async (player) => {
    if (!player?.id) return;
    setLinkedViewPlayer(player);
    try {
      const res = await listPlayers({
        ids: player.id,
        includeTeams: 1,
        includeAadhaar: 1,
        limit: 1,
      });
      const full = res?.data?.[0];
      if (full) {
        setLinkedViewPlayer((prev) =>
          prev && String(prev.id) === String(player.id) ? full : prev,
        );
      }
    } catch {
      // Keep the team-roster summary if the detail fetch fails.
    }
  };

  const closeLinkedTeamView = () => {
    setLinkedTeamView(null);
    setLinkedViewPlayer(null);
    setLinkedTeamViewLoading(false);
  };
  const [editingRow, setEditingRow] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const syncLinkCounts = useCallback((accommodationId, counts) => {
    setViewRow((prev) =>
      prev && String(prev.id) === String(accommodationId)
        ? { ...prev, ...counts }
        : prev,
    );
    setRows((prev) =>
      prev.map((row) =>
        String(row.id) === String(accommodationId)
          ? { ...row, ...counts }
          : row,
      ),
    );
  }, []);

  const loadLinkedOthers = useCallback(
    async (accommodationId) => {
      if (!accommodationId) {
        setLinkedOthers([]);
        return;
      }
      setLinkedOthersLoading(true);
      try {
        const res = await listAccommodationOthers(accommodationId, {
          region: appliedRegionRef.current || undefined,
        });
        const others = Array.isArray(res?.data) ? res.data : [];
        setLinkedOthers(others);
        const playerCount = others.filter(
          (person) => person.kind === "player" || person.role === "player",
        ).length;
        syncLinkCounts(accommodationId, {
          playerCount,
          memberCount: others.length - playerCount,
          teamCount: others.length,
        });
      } catch (err) {
        setLinkedOthers([]);
        setError(err.response?.data?.message || "Could not load others.");
      } finally {
        setLinkedOthersLoading(false);
      }
    },
    [syncLinkCounts],
  );

  const loadLinkedTeams = useCallback(async (accommodationId, search = "") => {
    if (!accommodationId) {
      setLinkedTeams([]);
      return;
    }
    setLinkedTeamsLoading(true);
    try {
      const res = await listTeams({
        accommodation: accommodationId,
        region: appliedRegionRef.current || undefined,
        q: search || undefined,
        limit: 100,
      });
      setLinkedTeams(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setLinkedTeams([]);
      setError(err.response?.data?.message || "Could not load linked teams.");
    } finally {
      setLinkedTeamsLoading(false);
    }
  }, []);

  const loadLinkedMembers = useCallback(async (accommodationId, search = "") => {
    if (!accommodationId) {
      setLinkedMembers([]);
      return;
    }
    setLinkedMembersLoading(true);
    try {
      const res = await listSportsConvenors({
        accommodation: accommodationId,
        region: appliedRegionRef.current || undefined,
        q: search || undefined,
        limit: 100,
      });
      const members = Array.isArray(res?.data) ? res.data : [];
      setLinkedMembers(members);
      syncLinkCounts(accommodationId, {
        convenorCount: Number(res?.total) || members.length,
        otherCount: Number(res?.total) || members.length,
      });
    } catch (err) {
      setLinkedMembers([]);
      setError(err.response?.data?.message || "Could not load linked members.");
    } finally {
      setLinkedMembersLoading(false);
    }
  }, [syncLinkCounts]);

  const loadLinkedVisitors = useCallback(async (accommodationId, search = "") => {
    if (!accommodationId) {
      setLinkedVisitors([]);
      return;
    }
    setLinkedVisitorsLoading(true);
    try {
      const res = await listVisitors({
        accommodation: accommodationId,
        region: appliedRegionRef.current || undefined,
        q: search || undefined,
        limit: 100,
      });
      setLinkedVisitors(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setLinkedVisitors([]);
      setError(
        err.response?.data?.message || "Could not load linked karykartas.",
      );
    } finally {
      setLinkedVisitorsLoading(false);
    }
  }, []);

  const loadLinkedRecords = useCallback(
    async (accommodationId) => {
      if (!accommodationId) {
        setLinkedTeams([]);
        setLinkedVisitors([]);
        setLinkedOthers([]);
        setLinkedMembers([]);
        return;
      }
      loadLinkedOthers(accommodationId);
      loadLinkedMembers(accommodationId);
      setLinkedVisitorsLoading(true);
      try {
        const region = appliedRegionRef.current || undefined;
        const visitorsRes = await listVisitors({
          accommodation: accommodationId,
          region,
          limit: 100,
        });
        const visitors = Array.isArray(visitorsRes?.data)
          ? visitorsRes.data
          : [];
        setLinkedVisitors(visitors);
        syncLinkCounts(accommodationId, {
          visitorCount: Number(visitorsRes?.total) || visitors.length,
        });
      } catch (err) {
        setLinkedTeams([]);
        setLinkedVisitors([]);
        setError(
          err.response?.data?.message ||
            "Could not load linked teams and karykartas.",
        );
      } finally {
        setLinkedTeamsLoading(false);
        setLinkedVisitorsLoading(false);
      }
    },
    [loadLinkedMembers, loadLinkedOthers, syncLinkCounts],
  );

  const resetLinkedTeamSearch = () => {
    setLinkedTeamQ("");
    if (viewRow?.id) loadLinkedTeams(viewRow.id, "");
  };

  const resetLinkedVisitorSearch = () => {
    setLinkedVisitorQ("");
    if (viewRow?.id) loadLinkedVisitors(viewRow.id, "");
  };

  const openView = (row) => {
    setViewRow(row);
    setViewExportGrouping("role");
    setLinkedTeams([]);
    setLinkedVisitors([]);
    setLinkedOthers([]);
    setLinkedTeamQ("");
    setLinkedVisitorQ("");
    setLinkedTeamView(null);
    setLinkedViewPlayer(null);
    setLinkedTeamViewLoading(false);
    setLinkedVisitorView(null);
    setAccommodationTeam(null);
    setAccommodationVisitor(null);
    setAccommodationOther(null);
    loadLinkedRecords(row?.id);
  };

  const closeView = () => {
    setViewRow(null);
    setViewExportGrouping("role");
    setLinkedTeams([]);
    setLinkedVisitors([]);
    setLinkedOthers([]);
    setLinkedTeamsLoading(false);
    setLinkedVisitorsLoading(false);
    setLinkedOthersLoading(false);
    setLinkedTeamQ("");
    setLinkedVisitorQ("");
    closeLinkedTeamView();
    setLinkedVisitorView(null);
    setAccommodationTeam(null);
    setAccommodationVisitor(null);
    setAccommodationOther(null);
  };

  const loadAccommodations = useCallback(
    async (
      search = "",
      nextPage = pageRef.current,
      nextLimit = limitRef.current,
    ) => {
      setError("");
      try {
        const region = regionQueryValues(regionsRef.current).join(",");
        const params = { q: search || undefined, region: region || undefined };
        const result = await loadPage(
          listAccommodations,
          params,
          nextPage,
          nextLimit,
          { setLoading },
        );
        if (result.aborted) return;
        appliedRegionRef.current = region;
        setAppliedRegions(regionsRef.current);
        setAppliedParams(params);
        setRows(result.rows);
        setTotal(result.total);
      } catch (err) {
        setError(
          err.response?.data?.message || "Could not load accommodations.",
        );
        setRows([]);
        setTotal(0);
      }
    },
    [limitRef, loadPage, pageRef],
  );

  useEffect(() => {
    loadAccommodations();
  }, [loadAccommodations]);

  const formik = useFormik({
    initialValues: emptyForm,
    enableReinitialize: true,
    validationSchema: Yup.object({
      name: Yup.string().trim().required("Required"),
      address: Yup.string().trim().required("Required"),
      contactPersonName: Yup.string(),
      contactPersonNumber: Yup.string()
        .trim()
        .matches(/^\d{10}$/, {
          message: "Enter a valid 10-digit mobile number",
          excludeEmptyString: true,
        }),
      mapLocation: Yup.string()
        .trim()
        .test(
          "map-link",
          "Enter a valid link starting with http:// or https://",
          (value) => !value || isWebUrl(value),
        ),
    }),
    onSubmit: async (values, { setSubmitting }) => {
      setFormError("");
      const payload = {
        name: values.name.trim(),
        address: values.address.trim(),
        contactPersonName: values.contactPersonName.trim(),
        contactPersonNumber: values.contactPersonNumber.trim(),
        mapLocation: values.mapLocation.trim(),
      };
      try {
        if (editingRow?.id) {
          await updateAccommodation(editingRow.id, payload);
        } else {
          await addAccommodation(payload);
        }
        closeForm();
        await loadAccommodations(q);
      } catch (err) {
        setFormError(
          err.response?.data?.message || "Could not save accommodation.",
        );
      } finally {
        setSubmitting(false);
      }
    },
  });

  const closeForm = () => {
    setFormOpen(false);
    setEditingRow(null);
    setFormError("");
    formik.resetForm({ values: emptyForm });
  };

  const openCreate = () => {
    setEditingRow(null);
    setFormError("");
    formik.resetForm({ values: emptyForm });
    setFormOpen(true);
  };

  const openEdit = (row) => {
    setEditingRow(row);
    setFormError("");
    formik.resetForm({
      values: {
        name: row.name || "",
        address: row.address || "",
        contactPersonName: row.contactPersonName || "",
        contactPersonNumber: row.contactPersonNumber || "",
        mapLocation: row.mapLocation || "",
      },
    });
    setFormOpen(true);
  };

  const handleDelete = async () => {
    if (!isAdmin || !deleteTarget?.id) return;
    setError("");
    try {
      await deleteAccommodations([deleteTarget.id]);
      setDeleteTarget(null);
      await loadAccommodations(q);
    } catch (err) {
      setError(
        err.response?.data?.message || "Could not delete accommodation.",
      );
      setDeleteTarget(null);
    }
  };

  const resetList = () => {
    setQ("");
    regionsRef.current = [];
    setRegions([]);
    loadAccommodations("", 1);
  };

  const handleRegionFilter = (next) => {
    const list = Array.isArray(next) ? next : [];
    const hadRegions = regionsRef.current.length > 0;
    regionsRef.current = list;
    setRegions(list);
    if (hadRegions && !list.length) loadAccommodations(q, 1);
  };

  const columns = [
    {
      key: "name",
      label: "Name",
      cardTitle: true,
      render: (row) => (
        <button
          type="button"
          onClick={() => openView(row)}
          className="cursor-pointer text-left font-semibold text-primary hover:underline"
        >
          {row.name}
        </button>
      ),
    },
    {
      key: "map",
      label: "Map",
      render: (row) => <MapLinkButton mapLocation={row.mapLocation} />,
    },
    {
      key: "address",
      label: "Address",
      render: (row) => (
        <span className="whitespace-pre-line break-words">{row.address}</span>
      ),
    },
    {
      key: "contact",
      label: "Contact person",
      render: (row) =>
        row.contactPersonName || row.contactPersonNumber ? (
          <div>
            <div>{row.contactPersonName || "—"}</div>
            <div className="text-xs text-ink-muted">
              {row.contactPersonNumber || "—"}
            </div>
          </div>
        ) : (
          "—"
        ),
    },
    {
      key: "playerCount",
      label: "Players",
      align: "right",
      render: (row) => Number(row.playerCount) || 0,
    },
    {
      key: "memberCount",
      label: "Members",
      align: "right",
      render: (row) => Number(row.memberCount) || 0,
    },
    {
      key: "visitorCount",
      label: "Karykartas",
      align: "right",
      render: (row) => Number(row.visitorCount) || 0,
    },
    {
      key: "stayTotal",
      label: "Total",
      align: "right",
      render: (row) =>
        (Number(row.playerCount) || 0) +
        (Number(row.memberCount) || 0) +
        (Number(row.visitorCount) || 0),
    },
    {
      key: "action",
      label: "Action",
      align: "right",
      render: (row) => (
        <TableActions
          onView={() => openView(row)}
          onEdit={isAdmin ? () => openEdit(row) : undefined}
          onDelete={isAdmin ? () => setDeleteTarget(row) : undefined}
        />
      ),
    },
  ];

  const linkedTeamColumns = [
    {
      key: "photo",
      label: "Photo",
      cardMedia: true,
      render: (row) =>
        row.photo?.url ? (
          <button
            type="button"
            onClick={() =>
              setPreviewImage({
                url: row.photo.url,
                awsId: row.photo.awsId || "",
                alt: row.teamName || "Team photo",
              })
            }
            className="block cursor-zoom-in rounded-md border border-line p-0"
            aria-label="View team photo full screen"
          >
            <img
              src={row.photo.url}
              alt={row.teamName || "Team"}
              className="h-16 w-16 rounded-md object-cover"
            />
          </button>
        ) : (
          <span className="inline-flex h-16 w-16 items-center justify-center rounded-md border border-line bg-surface-muted text-xs text-ink-muted">
            —
          </span>
        ),
    },
    {
      key: "teamName",
      label: "Team name",
      cardTitle: true,
      render: (row) => (
        <button
          type="button"
          onClick={() => openLinkedTeamView(row)}
          className="cursor-pointer text-left font-semibold text-primary hover:underline"
        >
          {row.teamName}
        </button>
      ),
    },
    {
      key: "teamType",
      label: "Type",
      render: (row) => toPascalCase(row.teamType) || "—",
    },
    {
      key: "sport",
      label: "Sport",
      render: (row) => row.sport?.sportName || "—",
    },
    {
      key: "region",
      label: "Region",
      render: (row) => getRegionCode(row.region) || "—",
    },
    { key: "captain", label: "Captain" },
    {
      key: "contact",
      label: "Manager",
      render: (row) => (
        <div>
          <div>{row.managerName || row.contactPersonName}</div>
          <div className="text-xs text-ink-muted">
            {row.managerNumber || row.contactPersonNumber}
          </div>
          <div className="text-xs text-ink-muted">
            {formatTShirtLabel(row.managerTShirtSize, row.managerTShirtQuantity)}
          </div>
        </div>
      ),
    },
    {
      key: "coach",
      label: "Coach",
      render: (row) => (
        <div>
          <div>{row.coachName || "—"}</div>
          <div className="text-xs text-ink-muted">{row.coachNumber || "—"}</div>
          <div className="text-xs text-ink-muted">
            {row.coachName || row.coachNumber
              ? formatTShirtLabel(row.coachTShirtSize, row.coachTShirtQuantity)
              : "—"}
          </div>
        </div>
      ),
    },
    {
      key: "players",
      label: "Players",
      render: (row) => row.players?.length || 0,
    },
    {
      key: "action",
      label: "Action",
      align: "right",
      render: (row) => (
        <TableActions
          onView={() => openLinkedTeamView(row)}
          onAccommodation={
            canManageLodging ? () => setAccommodationTeam(row) : undefined
          }
        />
      ),
    },
  ];

  const linkedVisitorColumns = [
    {
      key: "registerId",
      label: "Register Id",
      cardTitle: true,
      render: (row) => row.registerId || "—",
    },
    {
      key: "memberName",
      label: "Member name",
      render: (row) => row.memberName || "—",
    },
    {
      key: "memberType",
      label: "Member Type",
      render: (row) => row.memberType || "—",
    },
    {
      key: "familyId",
      label: "Family Id",
      render: (row) => row.familyId || "—",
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
      key: "city",
      label: "City",
      render: (row) => row.city || "—",
    },
    {
      key: "mobileNo",
      label: "Mobile",
      render: (row) => row.mobileNo || "—",
    },
    {
      key: "membersDesignation",
      label: "Designation",
      render: (row) => row.membersDesignation || "—",
    },
    {
      key: "dateOfArrival",
      label: "Arrival",
      render: (row) =>
        renderTravelCell(
          [
            row.dateOfArrival,
            formatTravelTime(row.timeOfArrival) || row.timeOfArrival,
          ]
            .filter(Boolean)
            .join(" "),
          row.modeOfTravel,
          row.arrivalStation,
          row.arrivalDetails,
        ),
    },
    {
      key: "dateOfDeparture",
      label: "Departure",
      render: (row) =>
        renderTravelCell(
          [
            row.dateOfDeparture,
            formatTravelTime(row.timeOfDeparture) || row.timeOfDeparture,
          ]
            .filter(Boolean)
            .join(" "),
          row.departureTravelMode,
          row.departureStation,
          row.departureDetails,
        ),
    },
    {
      key: "action",
      label: "Action",
      align: "right",
      cardRole: "action",
      render: (row) => (
        <TableActions
          onView={() => setLinkedVisitorView(row)}
          onAccommodation={
            canManageLodging ? () => setAccommodationVisitor(row) : undefined
          }
        />
      ),
    },
  ];

  const linkedOtherColumns = [
    {
      key: "region",
      label: "Region",
      render: (row) => (
        <span title={getRegionLabel(row.region) || undefined}>
          {getRegionCode(row.region) || "—"}
        </span>
      ),
    },
    {
      key: "teamName",
      label: "Team Name",
      render: (row) => row.teamName || "—",
    },
    {
      key: "name",
      label: "Name",
      cardTitle: true,
      render: (row) => row.name || "—",
    },
    {
      key: "role",
      label: "Designation",
      render: (row) => toPascalCase(row.role) || "—",
    },
    {
      key: "gender",
      label: "Gender",
      render: (row) => toPascalCase(row.gender) || "—",
    },
    {
      key: "number",
      label: "Mobile No",
      render: (row) => row.number || "—",
    },
    {
      key: "accommodationNote",
      label: "Accommodation Note",
      render: (row) => (
        <span className="whitespace-pre-line break-words">
          {row.accommodationNote || "—"}
        </span>
      ),
    },
    {
      key: "action",
      label: "Action",
      align: "right",
      cardRole: "action",
      render: (row) =>
        canManageLodging ? (
          <TableActions onAccommodation={() => setAccommodationOther(row)} />
        ) : null,
    },
  ];

  const viewItems = viewRow
    ? [
        { label: "Address", value: viewRow.address },
        { label: "Contact person", value: viewRow.contactPersonName },
        { label: "Contact number", value: viewRow.contactPersonNumber },
      ]
    : [];
  const viewExportItems = viewRow?.mapLocation
    ? [...viewItems, { label: "Map location", value: viewRow.mapLocation }]
    : viewItems;

  const linkedTeamsContent = (
    <div className="min-w-0">
      <LinkedSearch
        placeholder="Search teams"
        value={linkedTeamQ}
        onChange={(e) => {
          const next = e.target.value;
          setLinkedTeamQ(next);
          if (!next.trim()) loadLinkedTeams(viewRow?.id, "");
        }}
        onApply={() => {
          if (!linkedTeamQ.trim()) {
            resetLinkedTeamSearch();
            return;
          }
          loadLinkedTeams(viewRow?.id, linkedTeamQ);
        }}
        onReset={resetLinkedTeamSearch}
      />
      <DataTable
        columns={linkedTeamColumns}
        rows={linkedTeams}
        loading={linkedTeamsLoading}
        loadingText="Loading teams..."
        emptyText="No teams linked to this accommodation."
        renderMobileCard={(row) => (
          <TeamMobileCard
            team={row}
            onView={() => openLinkedTeamView(row)}
            onAccommodation={
              canManageLodging ? () => setAccommodationTeam(row) : undefined
            }
            onPreviewPhoto={setPreviewImage}
          />
        )}
      />
    </div>
  );

  const linkedVisitorsContent = (
    <div className="min-w-0">
      <LinkedSearch
        placeholder="Search karykartas"
        value={linkedVisitorQ}
        onChange={(e) => {
          const next = e.target.value;
          setLinkedVisitorQ(next);
          if (!next.trim()) loadLinkedVisitors(viewRow?.id, "");
        }}
        onApply={() => {
          if (!linkedVisitorQ.trim()) {
            resetLinkedVisitorSearch();
            return;
          }
          loadLinkedVisitors(viewRow?.id, linkedVisitorQ);
        }}
        onReset={resetLinkedVisitorSearch}
      />
      <DataTable
        columns={linkedVisitorColumns}
        rows={linkedVisitors}
        loading={linkedVisitorsLoading}
        loadingText="Loading karykartas..."
        emptyText="No karykartas linked to this accommodation."
        renderMobileCard={(row) => (
          <VisitorMobileCard
            visitor={row}
            canManage={canManageLodging}
            shortRegion
            stayNoteOnly
            onView={() => setLinkedVisitorView(row)}
            onAccommodation={
              canManageLodging ? () => setAccommodationVisitor(row) : undefined
            }
          />
        )}
      />
    </div>
  );

  const linkedMemberColumns = [
    {
      key: "name",
      label: "Name",
      cardTitle: true,
      render: (row) => row.name || "—",
    },
    {
      key: "region",
      label: "Region",
      render: (row) => getRegionLabel(row.region) || row.region || "—",
    },
    {
      key: "designation",
      label: "Designation",
      render: (row) => row.designation || "—",
    },
    {
      key: "contactNumber",
      label: "Contact Number",
      render: (row) => row.contactNumber || "—",
    },
    {
      key: "accommodationNote",
      label: "Accommodation note",
      render: (row) => row.accommodationNote || "—",
    },
    {
      key: "action",
      label: "Action",
      align: "right",
      cardRole: "action",
      render: (row) =>
        canManageLodging ? (
          <TableActions onAccommodation={() => setAccommodationMember(row)} />
        ) : null,
    },
  ];

  const linkedMembersContent = (
    <div className="min-w-0">
      <LinkedSearch
        placeholder="Search convenors"
        value={linkedMemberQ}
        onChange={(e) => {
          const next = e.target.value;
          setLinkedMemberQ(next);
          if (!next.trim()) loadLinkedMembers(viewRow?.id, "");
        }}
        onApply={() => {
          if (!linkedMemberQ.trim()) {
            setLinkedMemberQ("");
            loadLinkedMembers(viewRow?.id, "");
            return;
          }
          loadLinkedMembers(viewRow?.id, linkedMemberQ);
        }}
        onReset={() => {
          setLinkedMemberQ("");
          if (viewRow?.id) loadLinkedMembers(viewRow.id, "");
        }}
      />
      <DataTable
        columns={linkedMemberColumns}
        rows={linkedMembers}
        loading={linkedMembersLoading}
        loadingText="Loading members..."
        emptyText="No convenors linked to this accommodation."
        renderMobileCard={(row) => (
          <SportsConvenorMobileCard
            convenor={row}
            onView={() => {}}
            onAccommodation={
              canManageLodging ? () => setAccommodationMember(row) : undefined
            }
          />
        )}
      />
    </div>
  );

  const linkedPlayers = linkedOthers.filter(
    (person) => person.kind === "player" || person.role === "player",
  );
  const linkedStaff = linkedOthers.filter(
    (person) => person.kind !== "player" && person.role !== "player",
  );
  const linkedPlayerColumns = linkedOtherColumns.filter(
    (column) => column.key !== "role",
  );

  const renderStayTable = (rows, columns, emptyText, loadingText) => (
    <div className="min-w-0">
      <DataTable
        columns={columns}
        rows={rows}
        loading={linkedOthersLoading}
        loadingText={loadingText}
        emptyText={emptyText}
        renderMobileCard={(row) => (
          <OtherStayMobileCard
            member={row}
            onAccommodation={
              canManageLodging ? () => setAccommodationOther(row) : undefined
            }
          />
        )}
      />
    </div>
  );

  const rawLinkedViewPlayers = Array.isArray(linkedTeamView?.players)
    ? linkedTeamView.players.filter(
        (player) => player && typeof player === "object",
      )
    : [];
  const linkedViewPlayers = sortTeamPlayersByRole(rawLinkedViewPlayers, {
    captainName: linkedTeamView?.captain,
    viceCaptainName: linkedTeamView?.viceCaptain,
  });
  const linkedViewCaptainId = findPlayerIdByName(
    linkedViewPlayers,
    linkedTeamView?.captain,
  );
  const linkedViewViceCaptainId = findPlayerIdByName(
    linkedViewPlayers,
    linkedTeamView?.viceCaptain,
  );
  const getLinkedViewPlayerRole = (playerId) => {
    if (linkedViewCaptainId && String(playerId) === String(linkedViewCaptainId)) {
      return "captain";
    }
    if (
      linkedViewViceCaptainId &&
      String(playerId) === String(linkedViewViceCaptainId)
    ) {
      return "viceCaptain";
    }
    return null;
  };

  const linkedTeamRecord = linkedTeamView
    ? buildTeamRecord(linkedTeamView)
    : null;
  const linkedTeamPlayersContent = linkedViewPlayers.length ? (
    <div className="grid gap-3 sm:grid-cols-2">
      {linkedViewPlayers.map((player) => (
        <PlayerSelectCard
          key={player.id}
          player={player}
          role={getLinkedViewPlayerRole(player.id)}
          onView={() => openLinkedPlayerView(player)}
        />
      ))}
    </div>
  ) : (
    <p className="rounded-xl border border-dashed border-line bg-surface-muted px-3 py-4 text-sm text-ink-muted">
      No players added.
    </p>
  );

  const linkedTeamPhotoContent = linkedTeamView?.photo?.url ? (
    <button
      type="button"
      onClick={() =>
        setPreviewImage({
          url: linkedTeamView.photo.url,
          awsId: linkedTeamView.photo.awsId || "",
          alt: linkedTeamView.teamName || "Team photo",
        })
      }
      className="block h-20 w-20 shrink-0 cursor-zoom-in overflow-hidden rounded-xl border border-line bg-surface-muted p-0 sm:h-24 sm:w-24"
      aria-label="View team photo full screen"
    >
      <img
        src={linkedTeamView.photo.url}
        alt={linkedTeamView.teamName || "Team photo"}
        className="h-full w-full object-cover"
      />
    </button>
  ) : (
    <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-muted text-xs text-ink-muted sm:h-24 sm:w-24">
      No photo
    </div>
  );

  const linkedVisitorViewItems = linkedVisitorView
    ? [
        { label: "Register Id", value: linkedVisitorView.registerId },
        { label: "Member Type", value: linkedVisitorView.memberType },
        { label: "Family Id", value: linkedVisitorView.familyId },
        { label: "Member name", value: linkedVisitorView.memberName },
        {
          label: "Region",
          value: getRegionLabel(linkedVisitorView.regionName),
        },
        { label: "City", value: linkedVisitorView.city },
        { label: "Mobile", value: linkedVisitorView.mobileNo },
        {
          label: "Designation",
          value: linkedVisitorView.membersDesignation,
        },
        {
          label: "Checked in",
          value: linkedVisitorView.checkedIn ? "✓" : "✗",
        },
        {
          label: "Meeting location",
          value:
            linkedVisitorView.meetingLocation?.name ||
            (linkedVisitorView.checkedIn ? "—" : "Not checked in"),
        },
        { label: "Date of arrival", value: linkedVisitorView.dateOfArrival },
        { label: "Time of arrival", value: linkedVisitorView.timeOfArrival },
        {
          label: "Arrival Mode of Travel",
          value: linkedVisitorView.modeOfTravel,
        },
        { label: "Arrival station", value: linkedVisitorView.arrivalStation },
        {
          label: "Arrival detail",
          value: linkedVisitorView.arrivalDetails || "—",
        },
        {
          label: "Date of departure",
          value: linkedVisitorView.dateOfDeparture,
        },
        {
          label: "Time of departure",
          value: linkedVisitorView.timeOfDeparture,
        },
        {
          label: "Departure travel mode",
          value: linkedVisitorView.departureTravelMode,
        },
        {
          label: "Departure station",
          value: linkedVisitorView.departureStation,
        },
        {
          label: "Departure detail",
          value: linkedVisitorView.departureDetails || "—",
        },
        { label: "Remarks", value: linkedVisitorView.remarks || "—" },
        {
          label: "Accommodation",
          value: linkedVisitorView.hasAccommodation
            ? linkedVisitorView.accommodation?.name || "Yes"
            : "No",
        },
        ...(linkedVisitorView.hasAccommodation &&
        linkedVisitorView.accommodation?.address
          ? [
              {
                label: "Accommodation address",
                value: linkedVisitorView.accommodation.address,
              },
            ]
          : []),
        ...(linkedVisitorView.hasAccommodation &&
        linkedVisitorView.accommodationNote
          ? [
              {
                label: "Accommodation note",
                value: linkedVisitorView.accommodationNote,
              },
            ]
          : []),
      ]
    : [];

  return (
    <PageShell>
      <PageHeader
        title="Accommodations"
        description={`${total} total accommodations`}
        actions={
          isAdmin ? (
            <Button
              icon={<AddIcon fontSize="small" />}
              onClick={openCreate}
            >
              Add accommodation
            </Button>
          ) : null
        }
      />

      <SearchToolbar
        exportable
        value={q}
        onChange={(e) => {
          const next = e.target.value;
          setQ(next);
          if (!next.trim()) loadAccommodations("", 1);
        }}
        onApply={() => loadAccommodations(q, 1)}
        onReset={resetList}
        mobileFilterModal
        activeFilterCount={regions.length}
      >
        <CustomAutocomplete
          multiple
          selectOnlyOnMobile
          size="small"
          label="Region"
          placeholder="All regions"
          value={regions}
          options={REGION_OPTIONS}
          onChange={handleRegionFilter}
        />
      </SearchToolbar>

      {error ? <p className="mb-3 text-sm text-red-600">{error}</p> : null}

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        loadingText="Loading accommodations..."
        emptyText="No accommodations found."
        selectable
        embedMobileSelection
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        pagination={{
          page,
          limit,
          total,
          loadingMore,
          loadMoreError,
          onResetScroll: resetScroll,
          onLoadMore: () => loadMore(setRows, setTotal),
          onPageChange: (nextPage) => loadAccommodations(q, nextPage),
          onLimitChange: (nextLimit) => loadAccommodations(q, 1, nextLimit),
        }}
        renderMobileCard={(row, selection) => (
          <AccommodationMobileCard
            accommodation={row}
            isAdmin={isAdmin}
            selected={Boolean(selection?.selected)}
            onToggleSelect={selection?.toggle}
            onView={() => openView(row)}
            onEdit={() => openEdit(row)}
            onDelete={() => setDeleteTarget(row)}
          />
        )}
      />

      <DetailModal
        open={Boolean(viewRow)}
        onClose={closeView}
        title={viewRow?.name || "Accommodation details"}
        headerContent={
          viewRow ? (
            <AccommodationDetailHeader
              accommodation={viewRow}
              regions={appliedRegions}
            />
          ) : null
        }
        exportItems={
          viewRow
            ? [
                ...viewExportItems,
                {
                  label: "Players",
                  value: Number(viewRow.playerCount) || linkedPlayers.length || 0,
                },
                {
                  label: "Members",
                  value: Number(viewRow.memberCount) || linkedStaff.length || 0,
                },
                {
                  label: "Karykartas linked",
                  value:
                    Number(viewRow.visitorCount) || linkedVisitors.length || 0,
                },
              ]
            : []
        }
        prepareExport={async () => {
          if (!viewRow?.id) return { extraTables: [] };
          const region = appliedRegionRef.current || undefined;
          const visitors = [];
          let page = 1;
          let total = Infinity;
          while (visitors.length < total) {
            const visitorsRes = await listVisitors({
              accommodation: viewRow.id,
              region,
              page,
              limit: 100,
            });
            const batch = Array.isArray(visitorsRes?.data) ? visitorsRes.data : [];
            visitors.push(...batch);
            const reportedTotal = Number(visitorsRes?.total);
            total = Number.isFinite(reportedTotal) ? reportedTotal : visitors.length;
            if (!batch.length || batch.length < 100) break;
            page += 1;
          }
          const othersRes = await listAccommodationOthers(viewRow.id, { region });
          const others = Array.isArray(othersRes?.data) ? othersRes.data : [];
          const roomWise = viewExportGrouping === "room";
          const report = roomWise
            ? buildAccommodationRoomReport([viewRow], [], visitors, { others })
            : buildAccommodationReport([viewRow], [], visitors, { others });
          const extraTables = report.sections.map((section) => {
            const meta = accommodationSectionMeta(section.kind);
            const count = section.rows.length;
            return {
              sheetName: meta.label,
              title: roomWise ? "Room Wise" : `${meta.label} linked`,
              subtitle: `${count} ${count === 1 ? meta.one : meta.many}`,
              columns: meta.columns,
              rows: section.rows,
              centerCols: meta.centerCols,
            };
          });
          if (roomWise && report.roomSummaryRows?.length) {
            extraTables.unshift({
              sheetName: "Room Summary",
              title: "Room Wise Summary",
              subtitle: `${report.roomSummaryRows.length} ${
                report.roomSummaryRows.length === 1 ? "Room" : "Rooms"
              }`,
              columns: ACCOMMODATION_ROOM_SUMMARY_COLUMNS,
              rows: report.roomSummaryRows,
              centerCols: [0, 1, 2, 3, 4],
            });
          }
          return {
            accommodationReport: report,
            accommodationGrouping: viewExportGrouping,
            extraTables,
          };
        }}
        exportPdf={async (payload) => {
          const report = payload?.meta?.accommodationReport;
          if (!report?.listRows?.length) {
            throw new Error("There are no accommodations to export.");
          }
          const { exportAccommodationReportToPDF } = await import(
            "../../util/export/exportPDF"
          );
          const name = viewRow?.name || "Accommodation";
          const roomWise =
            (payload?.meta?.accommodationGrouping || viewExportGrouping) ===
            "room";
          await exportAccommodationReportToPDF({
            listColumns: ACCOMMODATION_EXPORT_COLUMNS,
            listRows: report.listRows,
            teamColumns: ACCOMMODATION_TEAM_COLUMNS,
            otherColumns: ACCOMMODATION_OTHER_COLUMNS,
            visitorColumns: ACCOMMODATION_VISITOR_COLUMNS,
            roomColumns: ACCOMMODATION_ROOM_COLUMNS,
            roomSummaryColumns: roomWise ? ACCOMMODATION_ROOM_SUMMARY_COLUMNS : [],
            roomSummaryRows: roomWise ? report.roomSummaryRows || [] : [],
            roomSummaries: roomWise ? report.roomSummaries || [] : [],
            sections: report.sections,
            subtitle: `${name} • 1 Accommodation`,
            listTitle: roomWise ? "Accommodation Room Wise" : "Accommodations",
            sectionTitlePrefix: "Accommodation",
            headerVariant: "bar",
            orientation: "landscape",
            fileBase: roomWise ? `${name} Room Wise` : name,
          });
        }}
        footerActions={
          <div
            className="inline-flex h-11 items-center rounded-lg border border-line bg-surface-muted p-0.5 md:h-10"
            role="group"
            aria-label="Accommodation view export option"
          >
            {VIEW_EXPORT_OPTIONS.map((option) => {
              const selected = viewExportGrouping === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setViewExportGrouping(option.value)}
                  className={`h-10 rounded-md px-2.5 text-xs font-semibold transition-colors md:h-9 ${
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
        }
        tabs={[
          {
            id: "players",
            label: (
              <CountTabLabel
                label="Players"
                count={
                  linkedOthersLoading
                    ? Number(viewRow?.playerCount) || 0
                    : linkedPlayers.length
                }
              />
            ),
            content: renderStayTable(
              linkedPlayers,
              linkedPlayerColumns,
              "No players staying here.",
              "Loading players...",
            ),
          },
          {
            id: "members",
            label: (
              <CountTabLabel
                label="Members"
                count={
                  linkedOthersLoading
                    ? Number(viewRow?.memberCount) || 0
                    : linkedStaff.length
                }
              />
            ),
            content: renderStayTable(
              linkedStaff,
              linkedOtherColumns,
              "No managers, coaches, or caretakers staying here.",
              "Loading members...",
            ),
          },
          {
            id: "convenors",
            label: (
              <CountTabLabel
                label="Convenors"
                count={
                  linkedMembersLoading
                    ? Number(viewRow?.convenorCount ?? viewRow?.otherCount) || 0
                    : linkedMembers.length
                }
              />
            ),
            content: linkedMembersContent,
          },
          {
            id: "visitors",
            label: (
              <CountTabLabel
                label="Karykartas"
                count={Number(viewRow?.visitorCount) || linkedVisitors.length}
              />
            ),
            content: linkedVisitorsContent,
          },
        ]}
        fullScreen
      />

      <DetailModal
        key={linkedTeamView?.id || "linked-team-detail"}
        open={Boolean(linkedTeamView)}
        onClose={closeLinkedTeamView}
        title={linkedTeamView?.teamName || "Team details"}
        badge={
          linkedTeamView && !linkedTeamViewLoading
            ? `Total players: ${linkedViewPlayers.length}`
            : undefined
        }
        loading={linkedTeamViewLoading}
        loadingText="Loading team..."
        topContent={
          linkedTeamView && !linkedTeamViewLoading
            ? linkedTeamPhotoContent
            : null
        }
        tabs={[
          {
            id: "info",
            label: "Info",
            content:
              linkedTeamView && !linkedTeamViewLoading ? (
                <TeamDetailInfo team={linkedTeamView} />
              ) : null,
          },
          {
            id: "players",
            label: `Players (${linkedViewPlayers.length})`,
            content: linkedTeamViewLoading ? null : linkedTeamPlayersContent,
          },
        ]}
        exportRecordType="team"
        exportItems={linkedTeamRecord?.items || []}
        exportMeta={linkedTeamRecord?.meta || null}
        exportImages={linkedTeamRecord?.images || []}
        exportExtraTables={linkedTeamRecord?.extraTables || []}
        stickyHeader
        inlineBadge
        compact
        maxWidth="760px"
        fullScreenOnMobile
      />

      <PlayerDetailModal
        player={linkedViewPlayer}
        onClose={() => setLinkedViewPlayer(null)}
        onPreviewPhoto={setPreviewImage}
      />

      <DetailModal
        open={Boolean(linkedVisitorView)}
        onClose={() => setLinkedVisitorView(null)}
        title={linkedVisitorView?.memberName || "Karykarta details"}
        badge={
          linkedVisitorView?.registerId
            ? `ID ${linkedVisitorView.registerId}`
            : undefined
        }
        items={linkedVisitorViewItems}
        exportable={false}
        stickyHeader
        inlineBadge
        maxWidth="640px"
        fullScreenOnMobile
      />

      {canManageLodging ? (
        <>
          <TeamAccommodationModal
            open={Boolean(accommodationTeam)}
            team={accommodationTeam}
            onClose={() => setAccommodationTeam(null)}
            onSuccess={(updated) => {
              if (
                updated?.id &&
                linkedTeamView &&
                String(linkedTeamView.id) === String(updated.id)
              ) {
                setLinkedTeamView(
                  isLinkedToAccommodation(updated, viewRow?.id)
                    ? updated
                    : null,
                );
              }
              setLinkedTeamQ("");
              setLinkedVisitorQ("");
              loadLinkedRecords(viewRow?.id);
            }}
          />

          <OtherAccommodationModal
            open={Boolean(accommodationOther)}
            member={accommodationOther}
            onClose={() => setAccommodationOther(null)}
            onSuccess={() => {
              if (viewRow?.id) loadLinkedOthers(viewRow.id);
              loadAccommodations(q);
            }}
          />

          <VisitorAccommodationModal
            open={Boolean(accommodationMember)}
            visitor={accommodationMember}
            noun="member"
            saveOne={setSportsConvenorAccommodation}
            onClose={() => setAccommodationMember(null)}
            onSuccess={() => {
              if (viewRow?.id) loadLinkedMembers(viewRow.id, linkedMemberQ);
              loadAccommodations(q);
            }}
          />

          <VisitorAccommodationModal
            open={Boolean(accommodationVisitor)}
            visitor={accommodationVisitor}
            onClose={() => setAccommodationVisitor(null)}
            onSuccess={(updated) => {
              const row = Array.isArray(updated) ? updated[0] : updated;
              if (
                row?.id &&
                linkedVisitorView &&
                String(linkedVisitorView.id) === String(row.id)
              ) {
                setLinkedVisitorView(
                  isLinkedToAccommodation(row, viewRow?.id) ? row : null,
                );
              }
              setLinkedTeamQ("");
              setLinkedVisitorQ("");
              loadLinkedRecords(viewRow?.id);
            }}
          />
        </>
      ) : null}

      <PhotoPreviewModal
        image={previewImage}
        onClose={() => setPreviewImage(null)}
        zIndexClass="z-[1400]"
      />

      <FormModal
        open={formOpen}
        onClose={closeForm}
        title={editingRow ? "Edit accommodation" : "Add accommodation"}
        maxWidth="520px"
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
              form="accommodation-form"
              loading={formik.isSubmitting}
            >
              {editingRow ? "Update accommodation" : "Save accommodation"}
            </Button>
          </>
        }
      >
        <form
          id="accommodation-form"
          onSubmit={formik.handleSubmit}
          className="flex flex-col gap-3"
        >
          {formError ? <p className="text-sm text-error">{formError}</p> : null}
          <CustomInput
            label="Name"
            name="name"
            value={formik.values.name}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={formik.touched.name && formik.errors.name}
            helperText={formik.touched.name && formik.errors.name}
            required
          />
          <CustomInput
            label="Address"
            name="address"
            value={formik.values.address}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={formik.touched.address && formik.errors.address}
            helperText={formik.touched.address && formik.errors.address}
            multiline
            rows={3}
            required
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <CustomInput
              label="Contact person name"
              name="contactPersonName"
              value={formik.values.contactPersonName}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
            />
            <CustomInput
              label="Contact person number"
              name="contactPersonNumber"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              placeholder="10-digit mobile number"
              value={formik.values.contactPersonNumber}
              onChange={(event) => {
                formik.setFieldValue(
                  "contactPersonNumber",
                  String(event.target.value || "").replace(/\D/g, "").slice(0, 10),
                );
              }}
              onBlur={formik.handleBlur}
              error={
                formik.touched.contactPersonNumber &&
                formik.errors.contactPersonNumber
              }
              helperText={
                formik.touched.contactPersonNumber &&
                formik.errors.contactPersonNumber
              }
            />
          </div>
          <CustomInput
            label="Map location"
            name="mapLocation"
            inputMode="url"
            placeholder="https://maps.app.goo.gl/..."
            value={formik.values.mapLocation}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={formik.touched.mapLocation && formik.errors.mapLocation}
            helperText={
              (formik.touched.mapLocation && formik.errors.mapLocation) ||
              "Optional. Paste a Google Maps share link."
            }
          />
        </form>
      </FormModal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete accommodation?"
        description={getDeleteDescription(deleteTarget?.name)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </PageShell>
  );
};

export default Accommodations;
