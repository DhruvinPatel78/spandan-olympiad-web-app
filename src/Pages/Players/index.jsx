import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import AddIcon from "@mui/icons-material/Add";
import { PageShell } from "../../Component/layout";
import {
    Button,
    ConfirmModal,
    CustomAutocomplete,
    DataTable,
    getDeleteDescription,
    OtherMembersModal,
    PageHeader,
    PhotoPreviewModal,
    PlayerDetailModal,
    PlayerFormModal,
    PlayerMobileCard,
    SearchToolbar,
    TableActions,
} from "../../Component/UI";
import { deletePlayers, listPlayers } from "../../util/playerApi";
import { formatDisplayDate } from "../../util/formatDate";
import { playerFullName } from "../../util/teamCaptain";
import { useExportRegistration } from "../../util/export/exportContext";
import { formatTShirtLabel } from "../../util/export/exportRecords";
import usePagination, {
    getListSeed,
} from "../../util/usePagination";
import useRowSelection from "../../util/useRowSelection";
import {
    COUNCIL_OPTIONS,
    REGION_OPTIONS,
    councilsForRegions,
    getCouncilLabel,
    getRegionCode,
    regionsForCouncils,
} from "../../util/locationOptions";

const T_SHIRT_OPTIONS = [
    "XS",
    "S",
    "M",
    "L",
    "XL",
    "XXL",
    "3XL",
    "4XL",
    "5XL",
    "6XL",
    "34",
    "36",
    "38",
    "40",
    "42",
    "44",
    "46",
].map((size) => ({ value: size, label: size }));

const GENDER_OPTIONS = [
    { value: "male", label: "Male" },
    { value: "female", label: "Female" },
    { value: "other", label: "Other" },
];

const emptyPlayerFilters = {
    regions: [],
    councils: [],
    genders: [],
    tShirtSizes: [],
};

const playerFiltersEmpty = (value = emptyPlayerFilters) =>
    !value.regions.length &&
    !value.councils.length &&
    !value.genders.length &&
    !value.tShirtSizes.length;

const Players = () => {
    const { user: currentUser } = useSelector((state) => state.auth);
    const isAdmin = String(currentUser?.role || "").toLowerCase() === "admin";

    const listSeed = getListSeed(listPlayers);
    const [rows, setRows] = useState(listSeed.rows);
    const [total, setTotal] = useState(listSeed.total);
    const [loading, setLoading] = useState(!listSeed.hit);
    const [open, setOpen] = useState(false);
    const [editingRow, setEditingRow] = useState(null);
    const [viewRow, setViewRow] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [q, setQ] = useState("");
    const [filters, setFilters] = useState(emptyPlayerFilters);
    const [appliedParams, setAppliedParams] = useState({});
    const filtersRef = useRef(emptyPlayerFilters);
    const [error, setError] = useState("");
    const [previewImage, setPreviewImage] = useState(null);
    const [otherMembersOpen, setOtherMembersOpen] = useState(false);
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
        module: "players",
        selectedIds,
        params: appliedParams,
        total,
    });

    const openPlayerView = async (row) => {
        if (!row?.id) return;
        setViewRow(row);
        try {
            const res = await listPlayers({
                ids: row.id,
                includeTeams: 1,
                includeAadhaar: 1,
                limit: 1,
            });
            const full = res?.data?.[0];
            if (full) {
                setViewRow((prev) =>
                    prev && String(prev.id) === String(row.id) ? full : prev,
                );
            }
        } catch {
            // Keep the list row if the detail fetch fails.
        }
    };

    const resetPlayerList = () => {
        setQ("");
        filtersRef.current = emptyPlayerFilters;
        setFilters(emptyPlayerFilters);
        loadPlayers("", emptyPlayerFilters, 1);
    };

    const commitPlayerFilters = (previous, next) => {
        filtersRef.current = next;
        setFilters(next);
        if (!playerFiltersEmpty(previous) && playerFiltersEmpty(next)) {
            resetPlayerList();
        }
    };

    const setFilterValues = (key, values) => {
        const previous = filtersRef.current;
        commitPlayerFilters(previous, { ...previous, [key]: values });
    };

    const handleRegionFilter = (regions) => {
        const previous = filtersRef.current;
        commitPlayerFilters(previous, {
            ...previous,
            regions,
            councils: regions.length ? councilsForRegions(regions) : [],
        });
    };

    const handleCouncilFilter = (councils) => {
        const previous = filtersRef.current;
        const allowed = regionsForCouncils(councils);
        commitPlayerFilters(previous, {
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

    const loadPlayers = useCallback(
        async (
            search = "",
            activeFilters = filtersRef.current,
            nextPage = pageRef.current,
            nextLimit = limitRef.current,
        ) => {
            const applied = activeFilters || emptyPlayerFilters;
            const asList = (items) => (items?.length ? items.join(",") : undefined);
            setError("");
            try {
                const params = {
                    q: search || undefined,
                    region: asList(applied.regions),
                    council: asList(applied.councils),
                    gender: asList(applied.genders),
                    tShirtSize: asList(applied.tShirtSizes),
                };
                const result = await loadPage(
                    listPlayers,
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
                setError(err.response?.data?.message || "Could not load players.");
                setRows([]);
                setTotal(0);
            }
        },
        [limitRef, loadPage, pageRef],
    );

    useEffect(() => {
        loadPlayers();
    }, [loadPlayers]);

    const openCreate = () => {
        setEditingRow(null);
        setError("");
        setOpen(true);
    };

    const openEdit = async (row) => {
        if (!isAdmin || !row?.id) return;
        setError("");
        try {
            const res = await listPlayers({
                ids: row.id,
                includeAadhaar: 1,
                limit: 1,
            });
            setEditingRow(res?.data?.[0] || row);
        } catch {
            setEditingRow(row);
        }
        setOpen(true);
    };

    const handleDelete = async () => {
        if (!isAdmin || !deleteTarget?.id) return;
        setError("");
        try {
            await deletePlayers([deleteTarget.id]);
            setDeleteTarget(null);
            await loadPlayers(q);
        } catch (err) {
            setError(err.response?.data?.message || "Could not delete player.");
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
                                alt:
                                    playerFullName(row) ||
                                    "Player photo",
                            })
                        }
                        className="block cursor-zoom-in rounded-md border border-line p-0"
                        aria-label="View photo full screen"
                    >
                        <img
                            src={row.photo.url}
                            alt={
                                playerFullName(row) ||
                                "Player"
                            }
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
            key: "name",
            label: "Name",
            cardTitle: true,
            render: (row) => (
                <button
                    type="button"
                    onClick={() => openPlayerView(row)}
                    className="cursor-pointer text-left font-semibold text-primary hover:underline"
                >
                    {playerFullName(row) || "Player"}
                </button>
            ),
        },
        { key: "mobile", label: "Mobile" },
        {
            key: "dateOfBirth",
            label: "DOB",
            render: (row) => formatDisplayDate(row.dateOfBirth) || "—",
        },
        { key: "familyId", label: "Family ID" },
        { key: "yskNo", label: "YSK No" },
        {
            key: "tShirtSize",
            label: "T-shirt",
            render: (row) => formatTShirtLabel(row.tShirtSize, row.tShirtQuantity),
        },
        {
            key: "gender",
            label: "Gender",
            render: (row) => <span className="capitalize">{row.gender}</span>,
        },
        {
            key: "region",
            label: "Region",
            render: (row) => getRegionCode(row.region) || "—",
        },
        {
            key: "council",
            label: "Council",
            render: (row) => getCouncilLabel(row.council) || "—",
        },
        {
            key: "action",
            label: "Action",
            align: "right",
            render: (row) => (
                <TableActions
                    onView={() => openPlayerView(row)}
                    onEdit={isAdmin ? () => openEdit(row) : undefined}
                    onDelete={isAdmin ? () => setDeleteTarget(row) : undefined}
                />
            ),
        },
    ];

    const deleteName =
        deleteTarget &&
        playerFullName(deleteTarget);

    return (
        <PageShell>
            <PageHeader
                title="Players"
                description={`${total} total players`}
                actions={
                    <div className="flex flex-wrap gap-2">
                        <Button
                            variant="secondary"
                            onClick={() => setOtherMembersOpen(true)}
                        >
                            Other Members
                        </Button>
                        <Button icon={<AddIcon fontSize="small" />} onClick={openCreate}>
                            Add player
                        </Button>
                    </div>
                }
            />

            <SearchToolbar
                exportable
                mobileFilterModal
                activeFilterCount={
                    filters.regions.length +
                    filters.councils.length +
                    filters.genders.length +
                    filters.tShirtSizes.length
                }
                value={q}
                onChange={(e) => {
                    const next = e.target.value;
                    setQ(next);
                    if (!next.trim() && playerFiltersEmpty(filtersRef.current)) {
                        loadPlayers("", emptyPlayerFilters, 1);
                    }
                }}
                onApply={() => {
                    if (!q.trim() && playerFiltersEmpty(filtersRef.current)) {
                        resetPlayerList();
                        return;
                    }
                    loadPlayers(q, filtersRef.current, 1);
                }}
                onReset={resetPlayerList}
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
                    label="Gender"
                    placeholder="All genders"
                    value={filters.genders}
                    options={GENDER_OPTIONS}
                    onChange={(next) => setFilterValues("genders", next)}
                />
                <CustomAutocomplete
                    multiple
                    selectOnlyOnMobile
                    size="small"
                    label="T-shirt size"
                    placeholder="All sizes"
                    value={filters.tShirtSizes}
                    options={T_SHIRT_OPTIONS}
                    onChange={(next) => setFilterValues("tShirtSizes", next)}
                />
            </SearchToolbar>

            {error && !open ? (
                <p className="mb-3 text-sm text-red-600">{error}</p>
            ) : null}

            <DataTable
                columns={columns}
                rows={rows}
                loading={loading}
                loadingText="Loading players..."
                emptyText="No players found."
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
                    onPageChange: (nextPage) => loadPlayers(q, filtersRef.current, nextPage),
                    onLimitChange: (nextLimit) => loadPlayers(q, filtersRef.current, 1, nextLimit),
                }}
                renderMobileCard={(row, selection) => (
                    <PlayerMobileCard
                        player={row}
                        isAdmin={isAdmin}
                        selected={Boolean(selection?.selected)}
                        onToggleSelect={selection?.toggle}
                        onView={() => openPlayerView(row)}
                        onEdit={() => openEdit(row)}
                        onDelete={() => setDeleteTarget(row)}
                        onPreviewPhoto={setPreviewImage}
                    />
                )}
            />

            <OtherMembersModal
                open={otherMembersOpen}
                onClose={() => setOtherMembersOpen(false)}
            />

            <PlayerFormModal
                open={open}
                player={editingRow}
                onClose={() => {
                    setOpen(false);
                    setEditingRow(null);
                    setError("");
                }}
                onSaved={async () => {
                    await loadPlayers(q);
                }}
            />

            <PlayerDetailModal
                player={viewRow}
                onClose={() => setViewRow(null)}
                onPreviewPhoto={setPreviewImage}
            />

            <ConfirmModal
                open={Boolean(deleteTarget)}
                title="Delete player?"
                description={getDeleteDescription(deleteName)}
                onClose={() => setDeleteTarget(null)}
                onConfirm={handleDelete}
            />

            <PhotoPreviewModal
                image={previewImage}
                onClose={() => setPreviewImage(null)}
                zIndexClass="z-[1400]"
            />
        </PageShell>
    );
};

export default Players;