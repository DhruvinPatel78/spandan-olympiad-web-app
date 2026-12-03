import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { useFormik } from "formik";
import * as Yup from "yup";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import { PageShell } from "../../Component/layout";
import {
    Button,
    ConfirmModal,
    CustomAutocomplete,
    CustomInput,
    CustomSelect,
    DataTable,
    DetailModal,
    ExportMenu,
    FormModal,
    FormSectionHeading,
    getDeleteDescription,
    ImageCropModal,
    PageHeader,
    PlayerMobileCard,
    SearchToolbar,
    TableActions,
} from "../../Component/UI";
import { deleteImage, uploadImage } from "../../util/imageApi";
import {
    addPlayer,
    checkYskNo,
    deletePlayers,
    listPlayers,
    updatePlayer,
} from "../../util/playerApi";
import toPascalCase from "../../util/toPascalCase.js";
import {
    COUNCIL_OPTIONS,
    REGION_OPTIONS,
    councilsForRegions,
    getCouncilLabel,
    getRegionLabel,
    regionsForCouncils,
} from "../../util/locationOptions";

const TODAY_ISO = new Date().toISOString().slice(0, 10);

const T_SHIRT_OPTIONS = [
    "XXS",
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

const emptyForm = {
    firstName: "",
    lastName: "",
    mobile: "",
    dateOfBirth: "",
    familyId: "",
    yskNo: "",
    tShirtSize: "M",
    gender: "",
    region: "",
    council: "",
};

const emptyFileRef = () => ({ url: "", name: "", awsId: "" });

const sanitizeNamePart = (value) =>
    String(value || "")
        .trim()
        .replace(/\s+/g, "_")
        .replace(/[^a-zA-Z0-9._-]/g, "_")
        .replace(/_+/g, "_")
        .replace(/^_|_$/g, "");

const buildPlayerFileBase = (values) => {
    const parts = [
        sanitizeNamePart(values.firstName),
        sanitizeNamePart(values.lastName),
        sanitizeNamePart(values.region),
        sanitizeNamePart(values.familyId),
        sanitizeNamePart(values.yskNo),
    ];
    return parts.filter(Boolean).join("_");
};

const areUploadFieldsReady = (values) =>
    Boolean(
        String(values.firstName || "").trim() &&
        String(values.lastName || "").trim() &&
        String(values.mobile || "").trim() &&
        String(values.dateOfBirth || "").trim() &&
        String(values.familyId || "").trim() &&
        String(values.tShirtSize || "").trim() &&
        String(values.gender || "").trim() &&
        String(values.region || "").trim() &&
        String(values.council || "").trim(),
    );

const revokePreview = (url) => {
    if (url && String(url).startsWith("blob:")) {
        URL.revokeObjectURL(url);
    }
};

const normalizeFileRef = (value) => {
    if (!value || typeof value !== "object") return emptyFileRef();
    return {
        url: String(value.url || "").trim(),
        name: String(value.name || "").trim(),
        awsId: String(value.awsId || "").trim(),
    };
};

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
    const filtersRef = useRef(emptyPlayerFilters);
    const [error, setError] = useState("");
    const [photo, setPhoto] = useState(emptyFileRef);
    const [aadharCard, setAadharCard] = useState(emptyFileRef);
    const [photoPreview, setPhotoPreview] = useState("");
    const [aadharPreview, setAadharPreview] = useState("");
    const [photoFileName, setPhotoFileName] = useState("");
    const [aadharFileName, setAadharFileName] = useState("");
    const [uploadingPhoto, setUploadingPhoto] = useState(false);
    const [uploadingAadhar, setUploadingAadhar] = useState(false);
    const [cropState, setCropState] = useState(null);
    const [previewImage, setPreviewImage] = useState(null);

    const savedRef = useRef(false);
    const photoRef = useRef(photo);
    const aadharRef = useRef(aadharCard);
    const sessionUploadsRef = useRef(new Set());
    const baselineRef = useRef({ photo: "", aadhar: "" });
    photoRef.current = photo;
    aadharRef.current = aadharCard;

    const resetPlayerList = () => {
        setQ("");
        filtersRef.current = emptyPlayerFilters;
        setFilters(emptyPlayerFilters);
        loadPlayers("", emptyPlayerFilters);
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

    const loadPlayers = useCallback(async (search = "", activeFilters = filtersRef.current) => {
        const applied = activeFilters || emptyPlayerFilters;
        const asList = (items) => (items?.length ? items.join(",") : undefined);
        setLoading(true);
        setError("");
        try {
            const res = await listPlayers({
                q: search || undefined,
                region: asList(applied.regions),
                council: asList(applied.councils),
                gender: asList(applied.genders),
                tShirtSize: asList(applied.tShirtSizes),
                limit: 100,
            });
            setRows(res.data || []);
            setTotal(res.total || 0);
        } catch (err) {
            setError(err.response?.data?.message || "Could not load players.");
            setRows([]);
            setTotal(0);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadPlayers();
    }, [loadPlayers]);

    useEffect(() => {
        if (!previewImage) return undefined;
        const onKeyDown = (event) => {
            if (event.key === "Escape") setPreviewImage(null);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [previewImage]);

    const closeCropModal = useCallback(() => {
        setCropState((prev) => {
            if (prev?.src) revokePreview(prev.src);
            return null;
        });
    }, []);

    const resetUploadState = useCallback(() => {
        revokePreview(photoPreview);
        revokePreview(aadharPreview);
        setPhoto(emptyFileRef());
        setAadharCard(emptyFileRef());
        setPhotoPreview("");
        setAadharPreview("");
        setPhotoFileName("");
        setAadharFileName("");
        setUploadingPhoto(false);
        setUploadingAadhar(false);
        closeCropModal();
        sessionUploadsRef.current = new Set();
        baselineRef.current = { photo: "", aadhar: "" };
    }, [aadharPreview, closeCropModal, photoPreview]);

    const cleanupUnsavedUploads = useCallback(async () => {
        const ids = Array.from(sessionUploadsRef.current);
        if (!ids.length) return;
        await Promise.all(ids.map((awsId) => deleteImage(awsId).catch(() => null)));
        sessionUploadsRef.current = new Set();
    }, []);

    const closeForm = useCallback(
        async ({ skipCleanup = false } = {}) => {
            if (!skipCleanup && !savedRef.current) {
                await cleanupUnsavedUploads();
            }
            resetUploadState();
            savedRef.current = false;
            setOpen(false);
            setEditingRow(null);
            setError("");
        },
        [cleanupUnsavedUploads, resetUploadState],
    );

    const hydrateUploadsFromRow = (row) => {
        const nextPhoto = normalizeFileRef(row?.photo);
        const nextAadhar = normalizeFileRef(row?.aadharCard);
        baselineRef.current = {
            photo: nextPhoto.awsId || "",
            aadhar: nextAadhar.awsId || "",
        };
        sessionUploadsRef.current = new Set();
        setPhoto(nextPhoto);
        setAadharCard(nextAadhar);
        setPhotoPreview(nextPhoto.url || "");
        setAadharPreview(nextAadhar.url || "");
        setPhotoFileName(nextPhoto.name || "");
        setAadharFileName(nextAadhar.name || "");
    };

    const formik = useFormik({
        initialValues: emptyForm,
        validateOnMount: true,
        validationSchema: Yup.object({
            firstName: Yup.string().required("Required"),
            lastName: Yup.string().required("Required"),
            mobile: Yup.string()
                .matches(/^(\+\d{1,3}[- ]?)?\d{10}$/, "Enter a valid mobile number")
                .required("Required"),
            dateOfBirth: Yup.string().required("Required"),
            familyId: Yup.string()
                .matches(/^\d+$/, "Family ID must contain numbers only")
                .required("Required"),
            yskNo: Yup.string().matches(
                /^\d*$/,
                "YSK number must contain numbers only",
            ),
            tShirtSize: Yup.string().required("Required"),
            gender: Yup.string().required("Required"),
            region: Yup.string().required("Required"),
            council: Yup.string().required("Required"),
        }),
        onSubmit: async (values, { resetForm, setSubmitting }) => {
            if (editingRow && !isAdmin) {
                setError("Admin access required.");
                setSubmitting(false);
                return;
            }
            setError("");
            try {
                const payload = {
                    firstName: values.firstName.trim(),
                    lastName: values.lastName.trim(),
                    mobile: values.mobile.trim(),
                    dateOfBirth: values.dateOfBirth,
                    familyId: values.familyId.trim(),
                    yskNo: values.yskNo.trim(),
                    tShirtSize: values.tShirtSize,
                    gender: values.gender,
                    region: values.region.trim(),
                    council: values.council.trim(),
                    photo,
                    aadharCard,
                };

                if (editingRow) {
                    await updatePlayer(editingRow.id, payload);
                } else {
                    await addPlayer(payload);
                }

                // After a successful save, remove replaced baseline files from R2.
                const replaced = [];
                if (
                    baselineRef.current.photo &&
                    baselineRef.current.photo !== (photo?.awsId || "")
                ) {
                    replaced.push(baselineRef.current.photo);
                }
                if (
                    baselineRef.current.aadhar &&
                    baselineRef.current.aadhar !== (aadharCard?.awsId || "")
                ) {
                    replaced.push(baselineRef.current.aadhar);
                }
                if (replaced.length) {
                    await Promise.all(
                        replaced.map((awsId) => deleteImage(awsId).catch(() => null)),
                    );
                }

                savedRef.current = true;
                sessionUploadsRef.current = new Set();
                resetForm({ values: emptyForm });
                await closeForm({ skipCleanup: true });
                await loadPlayers(q);
            } catch (err) {
                setError(err.response?.data?.message || "Could not save player.");
            } finally {
                setSubmitting(false);
            }
        },
    });

    // Live duplicate check for the YSK number: "idle" | "checking" | "taken" | "available"
    const [yskStatus, setYskStatus] = useState("idle");
    const yskValue = formik.values.yskNo;
    const editingId = editingRow?.id || "";

    useEffect(() => {
        const value = String(yskValue || "").trim();
        if (!open || !value) {
            setYskStatus("idle");
            return undefined;
        }
        let cancelled = false;
        setYskStatus("checking");
        const timer = setTimeout(async () => {
            try {
                const res = await checkYskNo(value, editingId);
                if (!cancelled) {
                    setYskStatus(res?.available === false ? "taken" : "available");
                }
            } catch {
                // The server re-checks on save, so don't block the user here.
                if (!cancelled) setYskStatus("idle");
            }
        }, 400);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [open, yskValue, editingId]);

    const validatePlayerForm = formik.validateForm;
    useEffect(() => {
        if (open) {
            validatePlayerForm();
        }
    }, [open, editingRow, validatePlayerForm]);

    const openCreate = () => {
        setEditingRow(null);
        formik.resetForm({ values: emptyForm });
        resetUploadState();
        savedRef.current = false;
        setError("");
        setOpen(true);
    };

    const openEdit = (row) => {
        if (!isAdmin) return;
        setEditingRow(row);
        formik.resetForm({
            values: {
                firstName: row.firstName || "",
                lastName: row.lastName || "",
                mobile: row.mobile || "",
                dateOfBirth: row.dateOfBirth || "",
                familyId: row.familyId || "",
                yskNo: row.yskNo || "",
                tShirtSize: row.tShirtSize || "M",
                gender: row.gender || "",
                region: row.region || "",
                council: row.council || "",
            },
        });
        hydrateUploadsFromRow(row);
        savedRef.current = false;
        setError("");
        setOpen(true);
    };

    const canUploadImages = useMemo(
        () => areUploadFieldsReady(formik.values),
        [formik.values],
    );

    const replaceAndUpload = async ({
                                        file,
                                        previous,
                                        folder,
                                        filename,
                                        setFileRef,
                                        setPreview,
                                        setDisplayName,
                                        setUploading,
                                    }) => {
        setError("");
        setUploading(true);

        const localPreview = file.type?.startsWith("image/")
            ? URL.createObjectURL(file)
            : "";
        if (localPreview) {
            setPreview((prev) => {
                revokePreview(prev);
                return localPreview;
            });
        }
        setDisplayName(file.name || filename);

        try {
            // Only delete previous if it was uploaded in this form session.
            if (
                previous?.awsId &&
                sessionUploadsRef.current.has(previous.awsId)
            ) {
                await deleteImage(previous.awsId).catch(() => null);
                sessionUploadsRef.current.delete(previous.awsId);
            }

            const uploaded = await uploadImage(file, { folder, filename });
            const data = uploaded?.data || emptyFileRef();
            if (data.awsId) {
                sessionUploadsRef.current.add(data.awsId);
            }
            setFileRef(data);
            setDisplayName(data.name || filename);
            if (data.url) {
                setPreview((prev) => {
                    revokePreview(prev);
                    return data.url;
                });
            }
        } catch (err) {
            setFileRef(previous || emptyFileRef());
            setPreview((prev) => {
                revokePreview(prev);
                return previous?.url || "";
            });
            setDisplayName(previous?.name || "");
            setError(err.response?.data?.message || "Could not upload file.");
        } finally {
            setUploading(false);
        }
    };

    const openCropForFile = (file, kind) => {
        if (!file?.type?.startsWith("image/")) {
            setError("Please choose an image file.");
            return;
        }
        const src = URL.createObjectURL(file);
        setCropState({
            kind,
            src,
            originalName: file.name || "image.jpg",
        });
    };

    const handlePhotoSelect = (event) => {
        const file = event.target.files?.[0] || null;
        event.target.value = "";
        if (!file) return;

        if (!canUploadImages) {
            setError("Fill all fields above before uploading photos.");
            return;
        }

        openCropForFile(file, "photo");
    };

    const handleAadharSelect = (event) => {
        const file = event.target.files?.[0] || null;
        event.target.value = "";
        if (!file) return;

        if (!canUploadImages) {
            setError("Fill all fields above before uploading photos.");
            return;
        }

        openCropForFile(file, "aadhaar");
    };

    const handleCropConfirm = async (croppedFile) => {
        if (!cropState) return;

        const kind = cropState.kind;
        closeCropModal();

        if (kind === "photo") {
            await replaceAndUpload({
                file: croppedFile,
                previous: photoRef.current,
                folder: "player_images",
                filename: buildPlayerFileBase(formik.values),
                setFileRef: setPhoto,
                setPreview: setPhotoPreview,
                setDisplayName: setPhotoFileName,
                setUploading: setUploadingPhoto,
            });
            return;
        }

        await replaceAndUpload({
            file: croppedFile,
            previous: aadharRef.current,
            folder: "player_aadhaar",
            filename: `aadhaar_${buildPlayerFileBase(formik.values)}`,
            setFileRef: setAadharCard,
            setPreview: setAadharPreview,
            setDisplayName: setAadharFileName,
            setUploading: setUploadingAadhar,
        });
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
                    onClick={() => setViewRow(row)}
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
                    onView={() => setViewRow(row)}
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

    const viewItems = viewRow
        ? [
            { label: "Mobile", value: viewRow.mobile },
            { label: "Date of birth", value: viewRow.dateOfBirth },
            { label: "Family ID", value: viewRow.familyId },
            { label: "YSK No", value: viewRow.yskNo },
            { label: "T-shirt size", value: viewRow.tShirtSize },
            { label: "Gender", value: viewRow.gender },
            { label: "Region", value: getRegionLabel(viewRow.region) },
            { label: "Council", value: getCouncilLabel(viewRow.council) },
        ]
        : [];

    const viewPhotoContent = viewRow?.photo?.url ? (
        <button
            type="button"
            onClick={() =>
                setPreviewImage({
                    url: viewRow.photo.url,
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
                            alt: "Aadhaar card",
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
                        <ExportMenu
                            module="players"
                            filters={{ q }}
                            onError={setError}
                        />
                        <Button icon={<AddIcon fontSize="small" />} onClick={openCreate}>
                            Add player
                        </Button>
                    </div>
                }
            />

            <SearchToolbar
                value={q}
                onChange={(e) => {
                    const next = e.target.value;
                    setQ(next);
                    if (!next.trim() && playerFiltersEmpty(filtersRef.current)) {
                        loadPlayers("", emptyPlayerFilters);
                    }
                }}
                onApply={() => {
                    if (!q.trim() && playerFiltersEmpty(filtersRef.current)) {
                        resetPlayerList();
                        return;
                    }
                    loadPlayers(q);
                }}
                onReset={resetPlayerList}
            >
                <CustomAutocomplete
                    multiple
                    size="small"
                    label="Region"
                    placeholder="All regions"
                    value={filters.regions}
                    options={regionFilterOptions}
                    onChange={handleRegionFilter}
                />
                <CustomAutocomplete
                    multiple
                    size="small"
                    label="Council"
                    placeholder="All councils"
                    value={filters.councils}
                    options={COUNCIL_OPTIONS}
                    onChange={handleCouncilFilter}
                />
                <CustomAutocomplete
                    multiple
                    size="small"
                    label="Gender"
                    placeholder="All genders"
                    value={filters.genders}
                    options={GENDER_OPTIONS}
                    onChange={(next) => setFilterValues("genders", next)}
                />
                <CustomAutocomplete
                    multiple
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
                emptyText={loading ? "Loading players..." : "No players found."}
                renderMobileCard={(row) => (
                    <PlayerMobileCard
                        player={row}
                        isAdmin={isAdmin}
                        onView={() => setViewRow(row)}
                        onEdit={() => openEdit(row)}
                        onDelete={() => setDeleteTarget(row)}
                        onPreviewPhoto={setPreviewImage}
                    />
                )}
            />

            <FormModal
                open={open}
                onClose={() => {
                    closeForm();
                }}
                title={editingRow ? "Edit player" : "Add player"}
                maxWidth="720px"
                fullScreenOnMobile
            >
                <form onSubmit={formik.handleSubmit} autoComplete="off" className="flex flex-col gap-5">
                    {error ? <p className="text-sm text-red-600">{error}</p> : null}

                    <div className="flex flex-col gap-3">
                        <FormSectionHeading title="Personal details" />
                        <div className="grid gap-3 sm:grid-cols-2">
                            <CustomInput
                                label="First name"
                                name="firstName"
                                placeholder="e.g. Aarav"
                                value={formik.values.firstName}
                                onChange={formik.handleChange}
                                onBlur={formik.handleBlur}
                                error={formik.touched.firstName && formik.errors.firstName}
                                helperText={formik.touched.firstName && formik.errors.firstName}
                                required
                            />
                            <CustomInput
                                label="Last name"
                                name="lastName"
                                placeholder="e.g. Patel"
                                value={formik.values.lastName}
                                onChange={formik.handleChange}
                                onBlur={formik.handleBlur}
                                error={formik.touched.lastName && formik.errors.lastName}
                                helperText={formik.touched.lastName && formik.errors.lastName}
                                required
                            />
                            <CustomInput
                                label="Mobile number"
                                name="mobile"
                                type="tel"
                                inputMode="numeric"
                                placeholder="10-digit mobile number"
                                value={formik.values.mobile}
                                onChange={formik.handleChange}
                                onBlur={formik.handleBlur}
                                error={formik.touched.mobile && formik.errors.mobile}
                                helperText={formik.touched.mobile && formik.errors.mobile}
                                required
                            />
                            <CustomInput
                                label="Date of birth"
                                name="dateOfBirth"
                                type="date"
                                max={TODAY_ISO}
                                value={formik.values.dateOfBirth}
                                onChange={formik.handleChange}
                                onBlur={formik.handleBlur}
                                error={formik.touched.dateOfBirth && formik.errors.dateOfBirth}
                                helperText={
                                    formik.touched.dateOfBirth && formik.errors.dateOfBirth
                                }
                                required
                            />
                            <CustomSelect
                                label="T-shirt size"
                                name="tShirtSize"
                                value={formik.values.tShirtSize}
                                onChange={formik.handleChange}
                                onBlur={formik.handleBlur}
                                error={formik.touched.tShirtSize && formik.errors.tShirtSize}
                                helperText={formik.touched.tShirtSize && formik.errors.tShirtSize}
                                options={T_SHIRT_OPTIONS}
                                required
                            />
                            <CustomSelect
                                label="Gender"
                                name="gender"
                                value={formik.values.gender}
                                onChange={formik.handleChange}
                                onBlur={formik.handleBlur}
                                error={formik.touched.gender && formik.errors.gender}
                                helperText={formik.touched.gender && formik.errors.gender}
                                options={GENDER_OPTIONS}
                                required
                            />
                        </div>
                    </div>

                    <div className="flex flex-col gap-3">
                        <FormSectionHeading title="Registration & location" />
                        <div className="grid gap-3 sm:grid-cols-2">
                            <CustomInput
                                label="Family ID"
                                name="familyId"
                                inputMode="numeric"
                                placeholder="e.g. 425050"
                                value={formik.values.familyId}
                                onChange={(e) => {
                                    const next = String(e.target.value || "").replace(/\D/g, "");
                                    formik.setFieldValue("familyId", next);
                                }}
                                onBlur={formik.handleBlur}
                                error={formik.touched.familyId && formik.errors.familyId}
                                helperText={formik.touched.familyId && formik.errors.familyId}
                                required
                            />
                            <CustomInput
                                label="YSK No"
                                name="yskNo"
                                inputMode="numeric"
                                placeholder="e.g. 123456"
                                value={formik.values.yskNo}
                                onChange={(e) => {
                                    const next = String(e.target.value || "").replace(/\D/g, "");
                                    formik.setFieldValue("yskNo", next);
                                }}
                                onBlur={formik.handleBlur}
                                error={
                                    (formik.touched.yskNo && formik.errors.yskNo) ||
                                    (yskStatus === "taken" &&
                                        "YSK number already exists")
                                }
                                helperText={
                                    (formik.touched.yskNo && formik.errors.yskNo) ||
                                    (yskStatus === "taken" &&
                                        "YSK number already exists")
                                }
                            />
                            <CustomAutocomplete
                                label="Region"
                                name="region"
                                placeholder="Select region"
                                value={formik.values.region}
                                options={REGION_OPTIONS}
                                onChange={(next) => {
                                    const council = getRegionCouncil(next);
                                    formik.setValues((values) => ({
                                        ...values,
                                        region: next,
                                        council,
                                    }));
                                    formik.setFieldTouched("region", true, false);
                                    formik.setFieldTouched("council", true, false);
                                }}
                                onBlur={formik.handleBlur}
                                error={formik.touched.region && formik.errors.region}
                                helperText={formik.touched.region && formik.errors.region}
                                required
                            />
                            <CustomAutocomplete
                                label="Council"
                                name="council"
                                placeholder="Set from region"
                                value={formik.values.council}
                                options={COUNCIL_OPTIONS}
                                readOnly
                                onChange={() => {}}
                                onBlur={formik.handleBlur}
                                error={formik.touched.council && formik.errors.council}
                                helperText={formik.touched.council && formik.errors.council}
                                required
                            />
                        </div>
                    </div>

                    <div className="flex flex-col gap-3">
                        <FormSectionHeading title="Documents" />
                        <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                            <CustomInput
                                label="Photo"
                                name="photoFile"
                                type="file"
                                value={photoFileName}
                                onChange={handlePhotoSelect}
                                disabled={
                                    !canUploadImages ||
                                    uploadingPhoto ||
                                    formik.isSubmitting ||
                                    Boolean(cropState)
                                }
                                helperText={
                                    !canUploadImages
                                        ? "Fill all fields above to enable photo upload."
                                        : uploadingPhoto
                                            ? "Uploading photo..."
                                            : photo.awsId
                                                ? photo.name
                                                : " "
                                }
                            />
                            {photoPreview ? (
                                <img
                                    src={photoPreview}
                                    alt="Player photo preview"
                                    className="mt-2 h-28 w-28 rounded-lg border border-line object-cover"
                                />
                            ) : null}
                        </div>

                        <div>
                            <CustomInput
                                label="Aadhaar card"
                                name="aadharFile"
                                type="file"
                                value={aadharFileName}
                                onChange={handleAadharSelect}
                                disabled={
                                    !canUploadImages ||
                                    uploadingAadhar ||
                                    formik.isSubmitting ||
                                    Boolean(cropState)
                                }
                                helperText={
                                    !canUploadImages
                                        ? "Fill all fields above to enable Aadhaar upload."
                                        : uploadingAadhar
                                            ? "Uploading Aadhaar..."
                                            : aadharCard.awsId
                                                ? aadharCard.name
                                                : " "
                                }
                            />
                            {aadharPreview ? (
                                <img
                                    src={aadharPreview}
                                    alt="Aadhaar preview"
                                    className="mt-2 h-28 w-full max-w-[220px] rounded-lg border border-line object-cover"
                                />
                            ) : aadharCard.awsId ? (
                                <p className="mt-2 text-xs text-ink-muted">
                                    Uploaded: {aadharCard.name}
                                </p>
                            ) : null}
                        </div>
                        </div>
                    </div>

                    <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
                        <Button
                            variant="secondary"
                            onClick={() => closeForm()}
                            disabled={
                                formik.isSubmitting || uploadingPhoto || uploadingAadhar
                            }
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            disabled={
                                !formik.isValid ||
                                yskStatus === "taken" ||
                                yskStatus === "checking" ||
                                uploadingPhoto ||
                                uploadingAadhar ||
                                Boolean(cropState)
                            }
                            loading={formik.isSubmitting}
                        >
                            {editingRow ? "Update player" : "Save player"}
                        </Button>
                    </div>
                </form>
            </FormModal>

            <ImageCropModal
                open={Boolean(cropState)}
                imageSrc={cropState?.src || ""}
                title={
                    cropState?.kind === "aadhaar" ? "Crop Aadhaar card" : "Crop photo"
                }
                aspect={cropState?.kind === "aadhaar" ? 1.586 : 1}
                cropShape="rect"
                confirmLabel="Upload"
                onCancel={closeCropModal}
                onConfirm={handleCropConfirm}
            />

            <DetailModal
                open={Boolean(viewRow)}
                onClose={() => setViewRow(null)}
                title={viewName || "Player details"}
                badge={toPascalCase(viewRow?.gender)}
                items={viewItems}
                topContent={viewRow ? viewPhotoContent : null}
                bottomContent={viewRow ? viewAadhaarContent : null}
                exportRecordType="player"
                exportImages={
                    viewRow?.photo?.url || viewRow?.photo?.awsId
                        ? [
                              {
                                  label: "Player Photo",
                                  url: viewRow.photo.url,
                                  awsId: viewRow.photo.awsId,
                                  placement: "header",
                              },
                          ]
                        : []
                }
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

            {previewImage ? (
                <div
                    className="fixed inset-0 z-[1400] flex items-center justify-center bg-black/80 p-4"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Photo preview"
                    onClick={() => setPreviewImage(null)}
                >
                    <button
                        type="button"
                        aria-label="Close photo preview"
                        className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
                        onClick={() => setPreviewImage(null)}
                    >
                        <CloseIcon />
                    </button>
                    <img
                        src={previewImage.url}
                        alt={previewImage.alt}
                        className="max-h-[90vh] max-w-[92vw] rounded-lg object-contain shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    />
                </div>
            ) : null}
        </PageShell>
    );
};

export default Players;
