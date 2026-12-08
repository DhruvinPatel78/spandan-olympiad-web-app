import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import AddIcon from "@mui/icons-material/Add";
import { PageShell } from "../../Component/layout";
import {
    Button,
    ConfirmModal,
    CustomAutocomplete,
    DataTable,
    DetailModal,
    getDeleteDescription,
    PageHeader,
    PhotoPreviewModal,
    PlayerFormModal,
    PlayerMobileCard,
    SearchToolbar,
    TableActions,
} from "../../Component/UI";
import { deletePlayers, listPlayers } from "../../util/playerApi";
import toPascalCase from "../../util/toPascalCase.js";
import { useExportRegistration } from "../../util/export/exportContext";
import { buildPlayerRecord } from "../../util/export/exportRecords";
import usePagination from "../../util/usePagination";
import useRowSelection from "../../util/useRowSelection";
import {
    COUNCIL_OPTIONS,
    REGION_OPTIONS,
    councilsForRegions,
    getCouncilLabel,
    getRegionLabel,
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

    const [rows, setRows] = useState([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(false);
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
    const { page, limit, pageRef, limitRef, loadPage } = usePagination();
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
            setLoading(true);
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
                );
                if (result.aborted) return;
                setAppliedParams(params);
                setRows(result.rows);
                setTotal(result.total);
                setLoading(false);
            } catch (err) {
                setError(err.response?.data?.message || "Could not load players.");
                setRows([]);
                setTotal(0);
                setLoading(false);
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

    const openEdit = (row) => {
        if (!isAdmin) return;
        setEditingRow(row);
        setError("");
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
                                    `${row.firstName || ""} ${row.lastName || ""}`.trim() ||
                                    "Player photo",
                            })
                        }
                        className="block cursor-zoom-in rounded-md border border-line p-0"
                        aria-label="View photo full screen"
                    >
                        <img
                            src={row.photo.url}
                            alt={
                                `${row.firstName || ""} ${row.lastName || ""}`.trim() ||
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
                    {row.firstName} {row.lastName}
                </button>
            ),
        },
        { key: "mobile", label: "Mobile" },
        { key: "dateOfBirth", label: "DOB" },
        { key: "familyId", label: "Family ID" },
        { key: "yskNo", label: "YSK No" },
        { key: "tShirtSize", label: "T-shirt" },
        {
            key: "gender",
            label: "Gender",
            render: (row) => <span className="capitalize">{row.gender}</span>,
        },
        {
            key: "region",
            label: "Region",
            render: (row) => getRegionLabel(row.region) || "—",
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
        `${deleteTarget.firstName || ""} ${deleteTarget.lastName || ""}`.trim();

    const viewName = viewRow
        ? `${viewRow.firstName || ""} ${viewRow.lastName || ""}`.trim()
        : "";

    // Same builder as the bulk Export, so the card and the exports never drift apart.
    const viewRecord = viewRow ? buildPlayerRecord(viewRow) : null;
    const viewItems = viewRecord
        ? viewRecord.items
              .filter((item) => item.label !== "Teams")
              .map((item) =>
                  item.label === "Region"
                      ? { ...item, value: getRegionLabel(viewRow.region) }
                      : item,
              )
        : [];
    const viewTeams = Array.isArray(viewRow?.teams) ? viewRow.teams : [];

    const viewTeamsContent = (
        <div className="grid gap-3">
            {viewTeams.length ? (
                viewTeams.map((team) => {
                    const teamName = team?.teamName || "Team";
                    const photoUrl = team?.photo?.url || "";
                    const initials = String(teamName)
                        .trim()
                        .split(/\s+/)
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((part) => part.charAt(0).toUpperCase())
                        .join("") || "?";
                    return (
                        <div
                            key={team.id || teamName}
                            className="flex gap-3 overflow-hidden rounded-2xl border border-line bg-white p-3"
                        >
                            <button
                                type="button"
                                disabled={!photoUrl}
                                onClick={() => {
                                    if (!photoUrl) return;
                                    setPreviewImage({
                                        url: photoUrl,
                                        awsId: team?.photo?.awsId || "",
                                        alt: teamName,
                                    });
                                }}
                                className={`h-20 w-20 shrink-0 overflow-hidden rounded-xl ${
                                    photoUrl ? "cursor-zoom-in" : "cursor-default"
                                }`}
                                aria-label={
                                    photoUrl ? "View team photo full screen" : "No team photo"
                                }
                            >
                                {photoUrl ? (
                                    <img
                                        src={photoUrl}
                                        alt={teamName}
                                        className="h-full w-full object-cover"
                                    />
                                ) : (
                                    <div className="flex h-full w-full items-center justify-center bg-primary-soft">
                                        <span className="text-xl font-bold tracking-wide text-primary">
                                            {initials}
                                        </span>
                                    </div>
                                )}
                            </button>
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-[15px] font-semibold text-ink">
                                    {teamName}
                                </p>
                                <div className="mt-2 grid gap-1.5 text-sm text-primary sm:grid-cols-2">
                                    <div className="min-w-0">
                                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                                            Type
                                        </p>
                                        <p className="mt-0.5 break-words">
                                            {toPascalCase(team?.teamType) || "—"}
                                        </p>
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                                            Sport
                                        </p>
                                        <p className="mt-0.5 break-words">
                                            {team?.sportName || "—"}
                                        </p>
                                    </div>
                                    <div className="min-w-0 sm:col-span-2">
                                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                                            Region
                                        </p>
                                        <p className="mt-0.5 break-words">
                                            {getRegionLabel(team?.region) ||
                                                team?.region ||
                                                "—"}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    );
                })
            ) : (
                <p className="rounded-xl border border-dashed border-line bg-surface-muted px-3 py-4 text-sm text-ink-muted">
                    No teams linked to this player.
                </p>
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
                    alt: viewName || "Player photo",
                })
            }
            className="mx-auto block cursor-zoom-in rounded-xl border border-line p-0"
            aria-label="View player photo full screen"
        >
            <img
                src={viewRow.photo.url}
                alt={viewName || "Player photo"}
                className="h-40 w-40 rounded-xl object-cover"
            />
        </button>
    ) : (
        <div className="mx-auto flex h-40 w-40 items-center justify-center rounded-xl border border-line bg-surface-muted text-sm text-ink-muted">
            No photo
        </div>
    );

    const viewAadhaarContent = (
        <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Aadhaar
            </p>
            {viewRow?.aadharCard?.url ? (
                <button
                    type="button"
                    onClick={() =>
                        setPreviewImage({
                            url: viewRow.aadharCard.url,
                            awsId: viewRow.aadharCard.awsId || "",
                            alt: viewName ? `${viewName} Aadhaar` : "Aadhaar card",
                        })
                    }
                    className="mt-2 block w-full cursor-zoom-in rounded-xl border border-line p-0"
                    aria-label="View Aadhaar full screen"
                >
                    <img
                        src={viewRow.aadharCard.url}
                        alt="Aadhaar card"
                        className="max-h-56 w-full rounded-xl object-contain bg-surface-muted"
                    />
                </button>
            ) : (
                <p className="mt-2 text-sm text-ink-muted">No Aadhaar image</p>
            )}
        </div>
    );

    return (
        <PageShell>
            <PageHeader
                title="Players"
                description={`${total} total players`}
                actions={
                    <div className="flex flex-wrap gap-2">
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

            <DetailModal
                key={viewRow?.id || "player-detail"}
                open={Boolean(viewRow)}
                onClose={() => setViewRow(null)}
                title={viewName || "Player details"}
                badge={toPascalCase(viewRow?.gender)}
                items={viewItems}
                topContent={viewRow ? viewPhotoContent : null}
                bottomContent={viewRow ? viewAadhaarContent : null}
                tabs={[
                    { id: "info", label: "Info" },
                    {
                        id: "teams",
                        label: `Teams (${viewTeams.length})`,
                        content: viewTeamsContent,
                    },
                ]}
                exportRecordType="player"
                exportItems={viewRecord?.items || []}
                exportMeta={viewRecord?.meta || null}
                exportImages={viewRecord?.images || []}
                stickyHeader
                inlineBadge
                maxWidth="640px"
                fullScreenOnMobile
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