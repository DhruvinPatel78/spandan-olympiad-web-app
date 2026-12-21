import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import AddIcon from "@mui/icons-material/Add";
import DownloadOutlinedIcon from "@mui/icons-material/DownloadOutlined";
import JSZip from "jszip";
import { PageShell } from "../../Component/layout";
import {
  Button,
  ConfirmModal,
  CustomAutocomplete,
  DataTable,
  DetailModal,
  MediaUploadModal,
  getDeleteDescription,
  PageHeader,
  PhotoPreviewModal,
  PlayerFormModal,
  PlayerSelectCard,
  PlayerTeamCard,
  SearchToolbar,
  TableActions,
  TeamAccommodationModal,
  TeamMobileCard,
} from "../../Component/UI";
import { deleteTeams, getTeam, listTeams } from "../../util/teamApi";
import { fetchImageBlob } from "../../util/imageApi";
import { listPlayers } from "../../util/playerApi";
import {
  findPlayerIdByName,
  sortTeamPlayersByRole,
} from "../../util/teamCaptain";
import { getAllSports } from "../../util/sportApi";
import {
  COUNCIL_OPTIONS,
  REGION_OPTIONS,
  councilsForRegions,
  getCouncilLabel,
  getRegionCode,
  getRegionLabel,
  regionsForCouncils,
} from "../../util/locationOptions";
import toPascalCase from "../../util/toPascalCase";
import { useExportRegistration } from "../../util/export/exportContext";
import { StandaloneExportButton } from "../../Component/UI/ExportButton";
import {
  buildPlayerRecord,
  buildTeamRecord,
  formatTShirtLabel,
} from "../../util/export/exportRecords";
import usePagination, {
  DEFAULT_PAGE_SIZE,
  getListSeed,
} from "../../util/usePagination";
import {
  clearListFilterState,
  getListFilterState,
  patchListFilterState,
} from "../../util/listFilterStore";
import useRowSelection from "../../util/useRowSelection";
import { canManageAccommodation, isStaff } from "../../util/roles";

const safeDownloadName = (value, fallback) =>
  String(value || "")
    .replace(/[\\/:*?"<>|]+/g, "_")
    .replace(/\s+/g, " ")
    .trim() || fallback;

const teamHdZipName = (team) => {
  const part = (value, fallback) =>
    String(value || "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "_")
      .replace(/^_|_$/g, "") || fallback;
  const region = part(getRegionCode(team?.region), "");
  const teamName = part(team?.teamName, "TEAM");
  return `${region ? `${region}_` : ""}${teamName}.zip`;
};

const playerHdFileName = (player, used) => {
  const stored = String(player?.photoHd?.name || "").trim();
  const fallback = `${safeDownloadName(
    [player?.firstName, player?.middleName, player?.lastName]
      .filter(Boolean)
      .join("_"),
    "player",
  )}.jpg`;
  const base = safeDownloadName(stored || fallback, fallback);
  if (!used.has(base)) {
    used.add(base);
    return base;
  }
  const dot = base.lastIndexOf(".");
  const stem = dot > 0 ? base.slice(0, dot) : base;
  const ext = dot > 0 ? base.slice(dot) : "";
  let index = 2;
  let next = `${stem}_${index}${ext}`;
  while (used.has(next)) {
    index += 1;
    next = `${stem}_${index}${ext}`;
  }
  used.add(next);
  return next;
};

const downloadBlob = (blob, fileName) => {
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
};

const TEAM_TYPE_OPTIONS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "mixed", label: "Mixed" },
];

const emptyTeamFilters = {
  regions: [],
  councils: [],
  sports: [],
  teamTypes: [],
};

const teamFiltersEmpty = (value = emptyTeamFilters) =>
  !value.regions.length &&
  !value.councils.length &&
  !value.sports.length &&
  !value.teamTypes.length;

/** Separate stay rows for players whose gender differs from a male/female team. */
const playerAccommodationItems = (team) => {
  const teamType = String(team?.teamType || "").toLowerCase();
  if (!team?.hasAccommodation || (teamType !== "male" && teamType !== "female")) {
    return [];
  }
  const stays = new Map(
    (team.playerAccommodations || []).map((entry) => [String(entry.player), entry]),
  );
  return (Array.isArray(team.players) ? team.players : []).flatMap((player) => {
    const gender = String(player?.gender || "").toLowerCase();
    if (!player || typeof player !== "object" || !gender || gender === teamType) {
      return [];
    }
    const name =
      [player.firstName, player.lastName].filter(Boolean).join(" ") || "Player";
    const stay = stays.get(String(player.id || player._id));
    return [
      {
        label: `${name} (${toPascalCase(gender)} player) accommodation`,
        value: stay?.accommodation?.name || "Not set",
      },
      ...(stay?.accommodation?.address
        ? [
            {
              label: `${name} accommodation address`,
              value: stay.accommodation.address,
            },
          ]
        : []),
      ...(stay?.accommodationNote
        ? [{ label: `${name} accommodation note`, value: stay.accommodationNote }]
        : []),
    ];
  });
};

/** Separate stay rows for a manager/coach whose gender differs from the team. */
const staffAccommodationItems = (team, role, label) => {
  if (!team?.[`${role}GenderMismatch`] || !team?.hasAccommodation) return [];
  const stay = team[`${role}Accommodation`];
  const note = team[`${role}AccommodationNote`];
  return [
    { label: `${label} accommodation`, value: stay?.name || "Not set" },
    ...(stay?.address
      ? [{ label: `${label} accommodation address`, value: stay.address }]
      : []),
    ...(note ? [{ label: `${label} accommodation note`, value: note }] : []),
  ];
};

const Teams = () => {
  const navigate = useNavigate();
  const { user: currentUser } = useSelector((state) => state.auth);
  const isAdmin = String(currentUser?.role || "").toLowerCase() === "admin";
  const canAddTeam = isStaff(currentUser?.role);
  const canEditAccommodation = canManageAccommodation(currentUser?.role);
  const [savedState] = useState(() => getListFilterState("teams"));
  const initialFilters = savedState?.filters || emptyTeamFilters;
  const initialAppliedParams = savedState?.appliedParams || {};
  const initialPage = savedState?.page || 1;
  const initialLimit = savedState?.limit || DEFAULT_PAGE_SIZE;

  const listSeed = getListSeed(
    listTeams,
    initialAppliedParams,
    initialPage,
    initialLimit,
  );
  const [rows, setRows] = useState(listSeed.rows);
  const [total, setTotal] = useState(listSeed.total);
  const [loading, setLoading] = useState(!listSeed.hit);
  const [viewRow, setViewRow] = useState(null);
  const [viewLoading, setViewLoading] = useState(false);
  const [viewPlayer, setViewPlayer] = useState(null);
  const [downloadingHd, setDownloadingHd] = useState(false);
  const [hdDownloadError, setHdDownloadError] = useState("");
  const [editingPlayer, setEditingPlayer] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [accommodationTeam, setAccommodationTeam] = useState(null);
  const [q, setQ] = useState(savedState?.q ?? "");
  const [filters, setFilters] = useState(initialFilters);
  const [appliedParams, setAppliedParams] = useState(initialAppliedParams);
  const [sports, setSports] = useState([]);
  const [error, setError] = useState("");
  const [previewImage, setPreviewImage] = useState(null);
  const [mediaOpen, setMediaOpen] = useState(false);
  const filtersRef = useRef(initialFilters);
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
    module: "teams",
    selectedIds,
    params: appliedParams,
    total,
  });

  const openTeamView = async (row) => {
    if (!row?.id) return;
    setViewPlayer(null);
    setViewRow(row);
    setHdDownloadError("");
    setViewLoading(true);
    try {
      const full = await getTeam(row.id);
      setViewRow((prev) =>
        prev && String(prev.id) === String(row.id) ? full : prev,
      );
    } catch {
      // Keep the list row summary if detail fetch fails.
    } finally {
      setViewLoading(false);
    }
  };

  const openPlayerView = async (player) => {
    if (!player?.id) return;
    setViewPlayer(player);
    try {
      const res = await listPlayers({
        ids: player.id,
        includeTeams: 1,
        includeAadhaar: 1,
        limit: 1,
      });
      const full = res?.data?.[0];
      if (full) {
        setViewPlayer((prev) =>
          prev && String(prev.id) === String(player.id) ? full : prev,
        );
      }
    } catch {
      // Keep the team-roster summary if the detail fetch fails.
    }
  };

  const openPlayerEdit = async (player) => {
    if (!isAdmin || !player?.id) return;
    if (player.aadharCard !== undefined) {
      setEditingPlayer(player);
      return;
    }
    try {
      const res = await listPlayers({
        ids: player.id,
        includeAadhaar: 1,
        limit: 1,
      });
      setEditingPlayer(res?.data?.[0] || player);
    } catch {
      setEditingPlayer(player);
    }
  };

  const handlePlayerSaved = async (saved) => {
    if (viewRow?.id) {
      try {
        const full = await getTeam(viewRow.id);
        setViewRow(full);
      } catch {
        // Keep the open team detail if refresh fails.
      }
    }
    if (saved?.id && viewPlayer && String(viewPlayer.id) === String(saved.id)) {
      setViewPlayer(saved);
      try {
        const res = await listPlayers({
          ids: saved.id,
          includeTeams: 1,
          includeAadhaar: 1,
          limit: 1,
        });
        const full = res?.data?.[0];
        if (full) {
          setViewPlayer((prev) =>
            prev && String(prev.id) === String(saved.id) ? full : prev,
          );
        }
      } catch {
        // Keep the saved payload if detail refresh fails.
      }
    }
  };

  const resetTeamList = () => {
    setQ("");
    filtersRef.current = emptyTeamFilters;
    setFilters(emptyTeamFilters);
    clearListFilterState("teams");
    loadTeams("", emptyTeamFilters, 1);
  };

  const commitTeamFilters = (previous, next) => {
    filtersRef.current = next;
    setFilters(next);
    if (!teamFiltersEmpty(previous) && teamFiltersEmpty(next)) {
      resetTeamList();
    }
  };

  const setFilterValues = (key, values) => {
    const previous = filtersRef.current;
    commitTeamFilters(previous, { ...previous, [key]: values });
  };

  const handleRegionFilter = (regions) => {
    const previous = filtersRef.current;
    commitTeamFilters(previous, {
      ...previous,
      regions,
      councils: regions.length ? councilsForRegions(regions) : previous.councils,
    });
  };

  const handleCouncilFilter = (councils) => {
    const previous = filtersRef.current;
    const allowed = regionsForCouncils(councils);
    commitTeamFilters(previous, {
      ...previous,
      councils,
      regions: councils.length
        ? previous.regions.filter((code) => allowed.has(String(code).toUpperCase()))
        : previous.regions,
    });
  };

  const regionFilterOptions = useMemo(() => {
    if (!filters.councils.length || filters.regions.length) return REGION_OPTIONS;
    const allowed = regionsForCouncils(filters.councils);
    return REGION_OPTIONS.filter((option) => allowed.has(option.value));
  }, [filters.councils, filters.regions]);

  const sportOptions = useMemo(
    () =>
      sports.map((sport) => ({
        value: String(sport.id),
        label: sport.sportName,
      })),
    [sports],
  );

  const loadTeams = useCallback(
    async (
      search = "",
      activeFilters = filtersRef.current,
      nextPage = pageRef.current,
      nextLimit = limitRef.current,
    ) => {
      const applied = activeFilters || emptyTeamFilters;
      const asList = (items) => (items?.length ? items.join(",") : undefined);
      setError("");
      try {
        const params = {
          q: search || undefined,
          region: asList(applied.regions),
          council: asList(applied.councils),
          sport: asList(applied.sports),
          teamType: asList(applied.teamTypes),
        };
        const result = await loadPage(listTeams, params, nextPage, nextLimit, {
          setLoading,
        });
        if (result.aborted) return;
        setAppliedParams(params);
        setRows(result.rows);
        setTotal(result.total);
        patchListFilterState("teams", {
          appliedQ: search,
          appliedFilters: applied,
          appliedParams: params,
          page: result.page,
          limit: result.limit,
        });
      } catch (err) {
        setError(err.response?.data?.message || "Could not load teams.");
        setRows([]);
        setTotal(0);
      }
    },
    [limitRef, loadPage, pageRef],
  );

  useEffect(() => {
    patchListFilterState("teams", { q, filters });
  }, [q, filters]);

  useEffect(() => {
    loadTeams(
      savedState?.appliedQ ?? "",
      savedState?.appliedFilters || emptyTeamFilters,
      savedState?.page || 1,
      savedState?.limit || DEFAULT_PAGE_SIZE,
    );
  }, [loadTeams, savedState]);

  useEffect(() => {
    let cancelled = false;
    const loadSports = async () => {
      try {
        const res = await getAllSports();
        if (cancelled) return;
        setSports(Array.isArray(res) ? res : res?.data || []);
      } catch {
        if (!cancelled) setSports([]);
      }
    };
    loadSports();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleDelete = async () => {
    if (!isAdmin || !deleteTarget?.id) return;
    setError("");
    try {
      await deleteTeams([deleteTarget.id]);
      setDeleteTarget(null);
      await loadTeams(q);
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete team.");
      setDeleteTarget(null);
    }
  };

  const columns = [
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
              className="h-20 w-20 rounded-md object-cover md:h-24 md:w-22"
            />
          </button>
        ) : (
          <span className="inline-flex h-20 w-20 items-center justify-center rounded-md border border-line bg-surface-muted text-xs text-ink-muted md:h-16 md:w-16">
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
          onClick={() => openTeamView(row)}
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
          <div className="text-xs text-ink-muted">
            {row.coachNumber || "—"}
          </div>
          <div className="text-xs text-ink-muted">
            {row.coachName || row.coachNumber
              ? formatTShirtLabel(row.coachTShirtSize, row.coachTShirtQuantity)
              : "—"}
          </div>
        </div>
      ),
    },
    {
      key: "accommodation",
      label: "Accommodation",
      render: (row) => {
        const name = row.hasAccommodation
          ? row.accommodation?.name || "Yes"
          : "";
        const note = row.hasAccommodation ? row.accommodationNote : "";
        if (!name && !note) return "—";
        return (
          <div>
            <div>{name || "—"}</div>
            {note ? (
              <div className="text-xs text-ink-muted">{note}</div>
            ) : null}
          </div>
        );
      },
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
          onView={() => openTeamView(row)}
          onAccommodation={
            canEditAccommodation ? () => setAccommodationTeam(row) : undefined
          }
          onEdit={
            isAdmin ? () => navigate(`/teams/${row.id}/edit`) : undefined
          }
          onDelete={isAdmin ? () => setDeleteTarget(row) : undefined}
        />
      ),
    },
  ];

  const rawViewPlayers = Array.isArray(viewRow?.players)
    ? viewRow.players.filter((player) => player && typeof player === "object")
    : [];
  const viewPlayers = sortTeamPlayersByRole(rawViewPlayers, {
    captainName: viewRow?.captain,
    viceCaptainName: viewRow?.viceCaptain,
  });
  const viewCaptainId = findPlayerIdByName(viewPlayers, viewRow?.captain);
  const viewViceCaptainId = findPlayerIdByName(
    viewPlayers,
    viewRow?.viceCaptain,
  );

  const getViewPlayerRole = (playerId) => {
    if (viewCaptainId && String(playerId) === String(viewCaptainId)) {
      return "captain";
    }
    if (viewViceCaptainId && String(playerId) === String(viewViceCaptainId)) {
      return "viceCaptain";
    }
    return null;
  };

  // Same builder as the bulk Export, so the card and the exports never drift apart.
  const viewRecord = viewRow ? buildTeamRecord(viewRow) : null;
  // const viewItems = viewRecord?.items || [];
  const viewItems = viewRow
    ? [
        {
          label: "Team type",
          value: toPascalCase(viewRow.teamType) || "—",
        },
        { label: "Sport", value: viewRow.sport?.sportName || "—" },
        { label: "Sponsor", value: viewRow.sponsor },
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
        { label: "Region", value: getRegionLabel(viewRow.region) },
        { label: "Council", value: getCouncilLabel(viewRow.council) },
        { label: "Captain", value: viewRow.captain },
        { label: "Vice captain", value: viewRow.viceCaptain },
        {
          label: "Manager",
          value: viewRow.managerName || viewRow.contactPersonName,
        },
        {
          label: "Manager number",
          value: viewRow.managerNumber || viewRow.contactPersonNumber,
        },
        {
          label: "Manager gender",
          value: toPascalCase(viewRow.managerGender) || "—",
        },
        ...staffAccommodationItems(viewRow, "manager", "Manager"),
        {
          label: "Manager T-shirt size",
          value: viewRow.managerTShirtSize || "—",
        },
        {
          label: "Manager T-shirt Quantity",
          value: viewRow.managerTShirtSize
            ? String(Math.max(1, Math.floor(Number(viewRow.managerTShirtQuantity) || 1)))
            : "—",
        },
        { label: "Coach", value: viewRow.coachName || "—" },
        { label: "Coach number", value: viewRow.coachNumber || "—" },
        {
          label: "Coach gender",
          value: toPascalCase(viewRow.coachGender) || "—",
        },
        ...staffAccommodationItems(viewRow, "coach", "Coach"),
        {
          label: "Coach T-shirt size",
          value:
            viewRow.coachName || viewRow.coachNumber
              ? viewRow.coachTShirtSize || "M"
              : "—",
        },
        {
          label: "Coach T-shirt Quantity",
          value:
            viewRow.coachName || viewRow.coachNumber
              ? String(
                  Math.max(
                    1,
                    Math.floor(Number(viewRow.coachTShirtQuantity) || 1),
                  ),
                )
              : "—",
        },
        ...(Array.isArray(viewRow.caretakers) ? viewRow.caretakers : []).flatMap(
          (caretaker, index, list) => [
            {
              label: list.length > 1 ? `Caretaker ${index + 1}` : "Caretaker",
              value: caretaker?.name || "—",
            },
            {
              label:
                list.length > 1
                  ? `Caretaker ${index + 1} number`
                  : "Caretaker number",
              value: caretaker?.number || "—",
            },
            {
              label:
                list.length > 1
                  ? `Caretaker ${index + 1} gender`
                  : "Caretaker gender",
              value: toPascalCase(caretaker?.gender) || "—",
            },
            {
              label:
                list.length > 1
                  ? `Caretaker ${index + 1} T-shirt size`
                  : "Caretaker T-shirt size",
              value: caretaker?.tShirtSize || "—",
            },
            {
              label:
                list.length > 1
                  ? `Caretaker ${index + 1} T-shirt Quantity`
                  : "Caretaker T-shirt Quantity",
              value: caretaker?.tShirtSize
                ? String(
                    Math.max(
                      1,
                      Math.floor(Number(caretaker?.tShirtQuantity) || 1),
                    ),
                  )
                : "—",
            },
            ...(caretaker?.genderMismatch && viewRow.hasAccommodation
              ? [
                  {
                    label:
                      list.length > 1
                        ? `Caretaker ${index + 1} accommodation`
                        : "Caretaker accommodation",
                    value: caretaker?.accommodation?.name || "Not set",
                  },
                  ...(caretaker?.accommodation?.address
                    ? [
                        {
                          label:
                            list.length > 1
                              ? `Caretaker ${index + 1} accommodation address`
                              : "Caretaker accommodation address",
                          value: caretaker.accommodation.address,
                        },
                      ]
                    : []),
                  ...(caretaker?.accommodationNote
                    ? [
                        {
                          label:
                            list.length > 1
                              ? `Caretaker ${index + 1} accommodation note`
                              : "Caretaker accommodation note",
                          value: caretaker.accommodationNote,
                        },
                      ]
                    : []),
                ]
              : []),
          ],
        ),
        ...playerAccommodationItems(viewRow),
      ]
    : [];

  const downloadPlayerHdImages = async () => {
    if (!viewRow || downloadingHd) return;
    const playersWithHd = viewPlayers.filter((player) =>
      String(player?.photoHd?.awsId || "").trim(),
    );
    if (!playersWithHd.length) {
      setHdDownloadError("No HD player photos are available for this team.");
      return;
    }
    setDownloadingHd(true);
    setHdDownloadError("");
    try {
      const zip = new JSZip();
      const used = new Set();
      for (const player of playersWithHd) {
        const blob = await fetchImageBlob(player.photoHd.awsId);
        zip.file(playerHdFileName(player, used), blob);
      }
      const zipBlob = await zip.generateAsync({ type: "blob" });
      downloadBlob(
        zipBlob,
        teamHdZipName(viewRow),
      );
      const missing = viewPlayers.length - playersWithHd.length;
      if (missing > 0) {
        setHdDownloadError(
          `${missing} player${missing === 1 ? "" : "s"} ${
            missing === 1 ? "has" : "have"
          } no HD photo and ${missing === 1 ? "was" : "were"} skipped.`,
        );
      }
    } catch {
      setHdDownloadError("Could not download HD player photos.");
    } finally {
      setDownloadingHd(false);
    }
  };

  const viewPlayersContent = viewPlayers.length ? (
    <div className="grid gap-3 sm:grid-cols-2">
      {viewPlayers.map((player) => (
        <PlayerSelectCard
          key={player.id}
          player={player}
          role={getViewPlayerRole(player.id)}
          onView={() => openPlayerView(player)}
          onEdit={isAdmin ? () => openPlayerEdit(player) : undefined}
        />
      ))}
    </div>
  ) : (
    <p className="rounded-xl border border-dashed border-line bg-surface-muted px-3 py-4 text-sm text-ink-muted">
      No players added.
    </p>
  );

  const viewPlayerName = viewPlayer
    ? [viewPlayer.firstName, viewPlayer.middleName, viewPlayer.lastName]
        .map((part) => String(part || "").trim())
        .filter(Boolean)
        .join(" ")
    : "";
  const viewPlayerRecord = viewPlayer ? buildPlayerRecord(viewPlayer) : null;
  const viewPlayerItems = viewPlayerRecord
    ? viewPlayerRecord.items
        .filter((item) => item.label !== "Teams")
        .map((item) =>
          item.label === "Region"
            ? { ...item, value: getRegionLabel(viewPlayer.region) }
            : item,
        )
    : [];
  const viewPlayerTeams = Array.isArray(viewPlayer?.teams)
    ? viewPlayer.teams
    : [];

  const viewPlayerTeamsContent = (
    <div className="grid gap-2.5">
      {viewPlayerTeams.length ? (
        viewPlayerTeams.map((team) => (
          <PlayerTeamCard
            key={team.id || team.teamName}
            team={team}
            onPreviewPhoto={setPreviewImage}
          />
        ))
      ) : (
        <p className="rounded-xl border border-dashed border-line bg-surface-muted px-3 py-4 text-sm text-ink-muted">
          No teams linked to this player.
        </p>
      )}
    </div>
  );

  const viewPlayerPhotoContent = viewPlayer?.photo?.url ? (
    <button
      type="button"
      onClick={() =>
        setPreviewImage({
          url: viewPlayer.photo.url,
          awsId: viewPlayer.photo.awsId || "",
          alt: viewPlayerName || "Player photo",
        })
      }
      className="mx-auto block h-40 w-40 shrink-0 cursor-zoom-in overflow-hidden rounded-xl border border-line bg-surface-muted p-0"
      aria-label="View player photo full screen"
    >
      <img
        src={viewPlayer.photo.url}
        alt={viewPlayerName || "Player photo"}
        className="h-full w-full object-cover"
      />
    </button>
  ) : (
    <div className="mx-auto flex h-40 w-40 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-muted text-sm text-ink-muted">
      No photo
    </div>
  );

  const viewPlayerAadhaarContent = (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
        Aadhaar
      </p>
      {viewPlayer?.aadharCard?.url ? (
        <button
          type="button"
          onClick={() =>
            setPreviewImage({
              url: viewPlayer.aadharCard.url,
              awsId: viewPlayer.aadharCard.awsId || "",
              alt: viewPlayerName
                ? `${viewPlayerName} Aadhaar`
                : "Aadhaar card",
            })
          }
          className="mt-2 block h-56 w-full cursor-zoom-in overflow-hidden rounded-xl border border-line bg-surface-muted p-0"
          aria-label="View Aadhaar full screen"
        >
          <img
            src={viewPlayer.aadharCard.url}
            alt="Aadhaar card"
            className="h-full w-full object-contain"
          />
        </button>
      ) : (
        <div className="mt-2 flex h-56 w-full items-center justify-center rounded-xl border border-line bg-surface-muted text-sm text-ink-muted">
          No Aadhaar image
        </div>
      )}
    </div>
  );

  const viewPhotoContent = viewRow?.photo?.url ? (
    <button
      type="button"
      onClick={() =>
        setPreviewImage({
          url: viewRow.photo.url,
          awsId: viewRow.photo.awsId || "",
          alt: viewRow.teamName || "Team photo",
        })
      }
      className="mx-auto block h-40 w-40 shrink-0 cursor-zoom-in overflow-hidden rounded-xl border border-line bg-surface-muted p-0"
      aria-label="View team photo full screen"
    >
      <img
        src={viewRow.photo.url}
        alt={viewRow.teamName || "Team photo"}
        className="h-full w-full object-cover"
      />
    </button>
  ) : (
    <div className="mx-auto flex h-40 w-40 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-muted text-sm text-ink-muted">
      No photo
    </div>
  );

  return (
    <PageShell>
      <PageHeader
        title="Teams"
        description={`${total} total teams`}
        actions={
          isAdmin || canAddTeam ? (
            <div className="flex flex-wrap gap-2">
              {isAdmin ? (
                <Button variant="secondary" onClick={() => setMediaOpen(true)}>
                  Media Upload
                </Button>
              ) : null}
              {canAddTeam ? (
                <Button
                  icon={<AddIcon fontSize="small" />}
                  onClick={() => navigate("/teams/new")}
                >
                  Add team
                </Button>
              ) : null}
            </div>
          ) : undefined
        }
      />

      <SearchToolbar
        mobileFilterModal
        activeFilterCount={
          filters.regions.length +
          filters.councils.length +
          filters.sports.length +
          filters.teamTypes.length
        }
        exportable
        exportBefore={
          <>
            <StandaloneExportButton
              module="teamData"
              buttonLabel="Team Data"
              params={appliedParams}
              caption={
                Object.values(appliedParams).some(Boolean)
                  ? "Team & player summaries + team rosters for filtered teams"
                  : "Team & player summaries + team rosters for all teams"
              }
              className="max-md:w-full"
            />
            <StandaloneExportButton
              module="teamTshirts"
              buttonLabel="Team Tshirts"
              params={appliedParams}
              caption={
                Object.values(appliedParams).some(Boolean)
                  ? "Players, manager, coach & caretaker t-shirts for filtered teams"
                  : "Players, manager, coach & caretaker t-shirts for all teams"
              }
              className="max-md:w-full"
            />
          </>
        }
        value={q}
        onChange={(e) => {
          const next = e.target.value;
          setQ(next);
          if (!next.trim() && teamFiltersEmpty(filtersRef.current)) {
            loadTeams("", emptyTeamFilters, 1);
          }
        }}
        onApply={() => {
          if (!q.trim() && teamFiltersEmpty(filtersRef.current)) {
            resetTeamList();
            return;
          }
          loadTeams(q, filtersRef.current, 1);
        }}
        onReset={resetTeamList}
      >
        <CustomAutocomplete
          multiple
          selectOnlyOnMobile
          size="small"
          label="Region"
          placeholder="All regions"
          value={filters.regions}
          options={regionFilterOptions}
          onChange={handleRegionFilter}
        />
        <CustomAutocomplete
          multiple
          selectOnlyOnMobile
          size="small"
          label="Council"
          placeholder="All councils"
          value={filters.councils}
          options={COUNCIL_OPTIONS}
          onChange={handleCouncilFilter}
        />
        <CustomAutocomplete
          multiple
          selectOnlyOnMobile
          size="small"
          label="Sport"
          placeholder="All sports"
          value={filters.sports}
          options={sportOptions}
          onChange={(next) => setFilterValues("sports", next)}
        />
        <CustomAutocomplete
          multiple
          selectOnlyOnMobile
          size="small"
          label="Type"
          placeholder="All types"
          value={filters.teamTypes}
          options={TEAM_TYPE_OPTIONS}
          onChange={(next) => setFilterValues("teamTypes", next)}
        />
      </SearchToolbar>

      {error ? <p className="mb-3 text-sm text-red-600">{error}</p> : null}

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        loadingText="Loading teams..."
        emptyText="No teams found."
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
          onPageChange: (nextPage) => loadTeams(q, filtersRef.current, nextPage),
          onLimitChange: (nextLimit) => loadTeams(q, filtersRef.current, 1, nextLimit),
        }}
        renderMobileCard={(row, selection) => (
          <TeamMobileCard
            team={row}
            isAdmin={isAdmin}
            selected={Boolean(selection?.selected)}
            onToggleSelect={selection?.toggle}
            onView={() => openTeamView(row)}
            onAccommodation={
              canEditAccommodation ? () => setAccommodationTeam(row) : undefined
            }
            onEdit={() => navigate(`/teams/${row.id}/edit`)}
            onDelete={() => setDeleteTarget(row)}
            onPreviewPhoto={setPreviewImage}
          />
        )}
      />

      <DetailModal
        key={viewRow?.id || "team-detail"}
        open={Boolean(viewRow)}
        onClose={() => {
          setViewRow(null);
          setViewPlayer(null);
          setViewLoading(false);
          setDownloadingHd(false);
          setHdDownloadError("");
        }}
        title={viewRow?.teamName || "Team details"}
        badge={
          viewRow && !viewLoading
            ? `Total players: ${viewPlayers.length}`
            : undefined
        }
        loading={viewLoading}
        loadingText="Loading team..."
        items={viewItems}
        topContent={viewRow && !viewLoading ? viewPhotoContent : null}
        tabs={[
          { id: "info", label: "Info" },
          {
            id: "players",
            label: `Players (${viewPlayers.length})`,
            content: viewLoading ? null : viewPlayersContent,
          },
        ]}
        exportRecordType="team"
        exportItems={viewRecord?.items || []}
        exportMeta={viewRecord?.meta || null}
        exportImages={viewRecord?.images || []}
        exportExtraTables={viewRecord?.extraTables || []}
        footerNotice={viewLoading ? "" : hdDownloadError}
        footerActions={
          viewRow && !viewLoading ? (
            <Button
              variant="secondary"
              loading={downloadingHd}
              disabled={downloadingHd}
              icon={<DownloadOutlinedIcon fontSize="small" />}
              onClick={downloadPlayerHdImages}
            >
              Download Player Images
            </Button>
          ) : null
        }
        stickyHeader
        inlineBadge
        maxWidth="760px"
        fullScreenOnMobile
      />

      <DetailModal
        key={viewPlayer?.id || "team-player-detail"}
        open={Boolean(viewPlayer)}
        onClose={() => setViewPlayer(null)}
        title={viewPlayerName || "Player details"}
        badge={toPascalCase(viewPlayer?.gender)}
        items={viewPlayerItems}
        topContent={viewPlayer ? viewPlayerPhotoContent : null}
        bottomContent={viewPlayer ? viewPlayerAadhaarContent : null}
        tabs={[
          { id: "info", label: "Info" },
          {
            id: "teams",
            label: `Teams (${viewPlayerTeams.length})`,
            content: viewPlayerTeamsContent,
          },
        ]}
        exportRecordType="player"
        exportItems={viewPlayerRecord?.items || []}
        exportMeta={viewPlayerRecord?.meta || null}
        exportImages={viewPlayerRecord?.images || []}
        stickyHeader
        inlineBadge
        maxWidth="640px"
        fullScreenOnMobile
      />

      <PlayerFormModal
        open={Boolean(editingPlayer)}
        player={editingPlayer}
        onClose={() => setEditingPlayer(null)}
        onSaved={async (saved) => {
          setEditingPlayer(null);
          await handlePlayerSaved(saved);
        }}
      />

      <TeamAccommodationModal
        open={Boolean(accommodationTeam)}
        team={accommodationTeam}
        onClose={() => setAccommodationTeam(null)}
        onSuccess={(updated) => {
          if (!updated?.id) {
            loadTeams(q);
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

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete team?"
        description={getDeleteDescription(deleteTarget?.teamName)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />

      <PhotoPreviewModal
        image={previewImage}
        onClose={() => setPreviewImage(null)}
      />

      <MediaUploadModal open={mediaOpen} onClose={() => setMediaOpen(false)} />
    </PageShell>
  );
};

export default Teams;
