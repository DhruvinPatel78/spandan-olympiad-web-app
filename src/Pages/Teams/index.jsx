import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { useFormik } from "formik";
import * as Yup from "yup";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import { PageShell } from "../../Component/layout";
import {
  Button,
  ConfirmModal,
  CustomInput,
  DataTable,
  DetailModal,
  FormModal,
  getDeleteDescription,
  ImageCropModal,
  PageHeader,
  SearchToolbar,
  TableActions,
} from "../../Component/UI";
import { deleteImage, uploadImage } from "../../util/imageApi";
import {
  deleteTeams,
  listTeams,
  updateTeam,
} from "../../util/teamApi";

const emptyForm = {
  teamName: "",
  sponsor: "",
  region: "",
  council: "",
  captain: "",
  viceCaptain: "",
  contactPersonName: "",
  contactPersonNumber: "",
  playersText: "",
};

const emptyFileRef = () => ({ url: "", name: "", awsId: "" });

const sanitizeNamePart = (value) =>
  String(value || "")
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");

const buildTeamFileBase = (values) =>
  [
    sanitizeNamePart(values.teamName) || "team",
    sanitizeNamePart(values.region),
    sanitizeNamePart(values.council),
  ]
    .filter(Boolean)
    .join("_");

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

const Teams = () => {
  const navigate = useNavigate();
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
  const [error, setError] = useState("");
  const [photo, setPhoto] = useState(emptyFileRef);
  const [photoPreview, setPhotoPreview] = useState("");
  const [photoFileName, setPhotoFileName] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [cropState, setCropState] = useState(null);
  const [previewImage, setPreviewImage] = useState(null);
  const [dragActive, setDragActive] = useState(false);

  const savedRef = useRef(false);
  const photoRef = useRef(photo);
  const photoInputRef = useRef(null);
  const sessionUploadsRef = useRef(new Set());
  const baselineRef = useRef({ photo: "" });
  photoRef.current = photo;

  const loadTeams = useCallback(async (search = "") => {
    setLoading(true);
    setError("");
    try {
      const res = await listTeams({
        q: search || undefined,
        limit: 100,
      });
      setRows(res.data || []);
      setTotal(res.total || 0);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load teams.");
      setRows([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTeams();
  }, [loadTeams]);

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
    setPhoto(emptyFileRef());
    setPhotoPreview("");
    setPhotoFileName("");
    setUploadingPhoto(false);
    setDragActive(false);
    closeCropModal();
    sessionUploadsRef.current = new Set();
    baselineRef.current = { photo: "" };
  }, [closeCropModal, photoPreview]);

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
    baselineRef.current = { photo: nextPhoto.awsId || "" };
    sessionUploadsRef.current = new Set();
    setPhoto(nextPhoto);
    setPhotoPreview(nextPhoto.url || "");
    setPhotoFileName(nextPhoto.name || "");
  };

  const formik = useFormik({
    initialValues: emptyForm,
    validateOnMount: true,
    validationSchema: Yup.object({
      teamName: Yup.string().required("Required"),
      sponsor: Yup.string().required("Required"),
      region: Yup.string().required("Required"),
      council: Yup.string().required("Required"),
      captain: Yup.string().required("Required"),
      viceCaptain: Yup.string().required("Required"),
      contactPersonName: Yup.string().required("Required"),
      contactPersonNumber: Yup.string()
        .matches(/^(\+\d{1,3}[- ]?)?\d{10}$/, "Enter a valid mobile number")
        .required("Required"),
      playersText: Yup.string().required("Add at least one player"),
    }),
    onSubmit: async (values, { resetForm, setSubmitting }) => {
      if (!isAdmin || !editingRow) {
        setError("Admin access required.");
        setSubmitting(false);
        return;
      }
      setError("");
      try {
        const players = values.playersText
          .split(",")
          .map((name) => name.trim())
          .filter(Boolean);
        await updateTeam(editingRow.id, {
          teamName: values.teamName.trim(),
          sponsor: values.sponsor.trim(),
          region: values.region.trim(),
          council: values.council.trim(),
          captain: values.captain.trim(),
          viceCaptain: values.viceCaptain.trim(),
          contactPersonName: values.contactPersonName.trim(),
          contactPersonNumber: values.contactPersonNumber.trim(),
          players,
          photo,
        });

        if (
          baselineRef.current.photo &&
          baselineRef.current.photo !== (photo?.awsId || "")
        ) {
          await deleteImage(baselineRef.current.photo).catch(() => null);
        }

        savedRef.current = true;
        sessionUploadsRef.current = new Set();
        resetForm({ values: emptyForm });
        await closeForm({ skipCleanup: true });
        await loadTeams(q);
      } catch (err) {
        setError(err.response?.data?.message || "Could not save team.");
      } finally {
        setSubmitting(false);
      }
    },
  });

  const openEdit = (row) => {
    if (!isAdmin) return;
    setEditingRow(row);
    formik.resetForm({
      values: {
        teamName: row.teamName || "",
        sponsor: row.sponsor || "",
        region: row.region || "",
        council: row.council || "",
        captain: row.captain || "",
        viceCaptain: row.viceCaptain || "",
        contactPersonName: row.contactPersonName || "",
        contactPersonNumber: row.contactPersonNumber || "",
        playersText: Array.isArray(row.players) ? row.players.join(", ") : "",
      },
    });
    hydrateUploadsFromRow(row);
    savedRef.current = false;
    setError("");
    setOpen(true);
  };

  const replaceAndUpload = async ({ file, previous }) => {
    setError("");
    setUploadingPhoto(true);

    const localPreview = file.type?.startsWith("image/")
      ? URL.createObjectURL(file)
      : "";
    if (localPreview) {
      setPhotoPreview((prev) => {
        revokePreview(prev);
        return localPreview;
      });
    }
    setPhotoFileName(file.name || buildTeamFileBase(formik.values));

    try {
      if (previous?.awsId && sessionUploadsRef.current.has(previous.awsId)) {
        await deleteImage(previous.awsId).catch(() => null);
        sessionUploadsRef.current.delete(previous.awsId);
      }

      const uploaded = await uploadImage(file, {
        folder: "team_images",
        filename: buildTeamFileBase(formik.values),
      });
      const data = uploaded?.data || emptyFileRef();
      if (data.awsId) sessionUploadsRef.current.add(data.awsId);
      setPhoto(data);
      setPhotoFileName(data.name || buildTeamFileBase(formik.values));
      if (data.url) {
        setPhotoPreview((prev) => {
          revokePreview(prev);
          return data.url;
        });
      }
    } catch (err) {
      setPhoto(previous || emptyFileRef());
      setPhotoPreview((prev) => {
        revokePreview(prev);
        return previous?.url || "";
      });
      setPhotoFileName(previous?.name || "");
      setError(err.response?.data?.message || "Could not upload file.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const openCropForFile = (file) => {
    if (!file) return;
    if (!file.type?.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    setError("");
    const src = URL.createObjectURL(file);
    setCropState({ src });
  };

  const handlePhotoSelect = (event) => {
    const file = event.target.files?.[0] || null;
    event.target.value = "";
    openCropForFile(file);
  };

  const handlePhotoDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setDragActive(false);
    if (uploadingPhoto || formik.isSubmitting || cropState) return;
    const file = event.dataTransfer?.files?.[0] || null;
    openCropForFile(file);
  };

  const handleCropConfirm = async (croppedFile) => {
    closeCropModal();
    await replaceAndUpload({
      file: croppedFile,
      previous: photoRef.current,
    });
  };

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
          onClick={() => setViewRow(row)}
          className="cursor-pointer text-left font-semibold text-primary hover:underline"
        >
          {row.teamName}
        </button>
      ),
    },
    { key: "sponsor", label: "Sponsor" },
    { key: "region", label: "Region" },
    { key: "council", label: "Council" },
    { key: "captain", label: "Captain" },
    { key: "viceCaptain", label: "Vice captain" },
    {
      key: "contact",
      label: "Contact person",
      render: (row) => (
        <div>
          <div>{row.contactPersonName}</div>
          <div className="text-xs text-ink-muted">
            {row.contactPersonNumber}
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
          onView={() => setViewRow(row)}
          onEdit={isAdmin ? () => openEdit(row) : undefined}
          onDelete={isAdmin ? () => setDeleteTarget(row) : undefined}
        />
      ),
    },
  ];

  const viewItems = viewRow
    ? [
        { label: "Sponsor", value: viewRow.sponsor },
        { label: "Region", value: viewRow.region },
        { label: "Council", value: viewRow.council },
        { label: "Captain", value: viewRow.captain },
        { label: "Vice captain", value: viewRow.viceCaptain },
        { label: "Contact person", value: viewRow.contactPersonName },
        { label: "Contact number", value: viewRow.contactPersonNumber },
        {
          label: "Players",
          value: Array.isArray(viewRow.players)
            ? viewRow.players.join(", ")
            : "—",
          fullWidth: true,
        },
      ]
    : [];

  const viewPhotoContent = viewRow?.photo?.url ? (
    <button
      type="button"
      onClick={() =>
        setPreviewImage({
          url: viewRow.photo.url,
          alt: viewRow.teamName || "Team photo",
        })
      }
      className="mx-auto block cursor-zoom-in rounded-xl border border-line p-0"
      aria-label="View team photo full screen"
    >
      <img
        src={viewRow.photo.url}
        alt={viewRow.teamName || "Team photo"}
        className="h-40 w-40 rounded-xl object-cover"
      />
    </button>
  ) : (
    <div className="mx-auto flex h-40 w-40 items-center justify-center rounded-xl border border-line bg-surface-muted text-sm text-ink-muted">
      No photo
    </div>
  );

  return (
    <PageShell>
      <PageHeader
        title="Teams"
        description={`${total} total teams`}
        actions={
          <Button
            icon={<AddIcon fontSize="small" />}
            onClick={() => navigate("/teams/new")}
          >
            Add team
          </Button>
        }
      />

      <SearchToolbar
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onApply={() => loadTeams(q)}
        onReset={() => {
          setQ("");
          loadTeams("");
        }}
      />

      {error && !open ? (
        <p className="mb-3 text-sm text-red-600">{error}</p>
      ) : null}

      <DataTable
        columns={columns}
        rows={rows}
        emptyText={loading ? "Loading teams..." : "No teams found."}
      />

      <FormModal
        open={open}
        onClose={() => {
          closeForm();
        }}
        title="Edit team"
        maxWidth="720px"
      >
        <form onSubmit={formik.handleSubmit} className="flex flex-col gap-3">
          {error ? <p className="text-sm text-red-600">{error}</p> : null}

          <div className="flex flex-col items-center gap-2">
            <p className="w-full text-[13px] font-medium text-ink-muted">
              Team image
            </p>
            <div
              role="button"
              tabIndex={0}
              onClick={() => {
                if (uploadingPhoto || formik.isSubmitting || cropState) return;
                photoInputRef.current?.click();
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  if (uploadingPhoto || formik.isSubmitting || cropState) return;
                  photoInputRef.current?.click();
                }
              }}
              onDragEnter={(event) => {
                event.preventDefault();
                event.stopPropagation();
                if (uploadingPhoto || formik.isSubmitting || cropState) return;
                setDragActive(true);
              }}
              onDragOver={(event) => {
                event.preventDefault();
                event.stopPropagation();
                if (uploadingPhoto || formik.isSubmitting || cropState) return;
                setDragActive(true);
              }}
              onDragLeave={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setDragActive(false);
              }}
              onDrop={handlePhotoDrop}
              className={`relative flex h-[200px] w-[200px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed transition ${
                dragActive
                  ? "border-primary bg-primary-soft"
                  : "border-line bg-surface-muted hover:border-primary hover:bg-primary-soft/60"
              } ${
                uploadingPhoto || formik.isSubmitting || cropState
                  ? "pointer-events-none opacity-60"
                  : ""
              }`}
              aria-label="Upload team image"
            >
              {photoPreview ? (
                <img
                  src={photoPreview}
                  alt="Team preview"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 px-4 text-center">
                  <CloudUploadOutlinedIcon className="text-primary" />
                  <p className="text-sm font-semibold text-primary">
                    Drag & drop
                  </p>
                  <p className="text-xs text-ink-muted">
                    or click to browse
                    <br />
                    200 × 200
                  </p>
                </div>
              )}
              {uploadingPhoto ? (
                <div className="absolute inset-0 flex items-center justify-center bg-white/70 text-sm font-semibold text-primary">
                  Uploading...
                </div>
              ) : null}
            </div>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePhotoSelect}
            />
            <p className="text-xs text-ink-muted">
              {photo.awsId
                ? photoFileName || photo.name
                : "Square image recommended"}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <CustomInput
              label="Team name"
              name="teamName"
              value={formik.values.teamName}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.teamName && formik.errors.teamName}
              helperText={formik.touched.teamName && formik.errors.teamName}
              required
            />
            <CustomInput
              label="Sponsor"
              name="sponsor"
              value={formik.values.sponsor}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.sponsor && formik.errors.sponsor}
              helperText={formik.touched.sponsor && formik.errors.sponsor}
              required
            />
            <CustomInput
              label="Region"
              name="region"
              value={formik.values.region}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.region && formik.errors.region}
              helperText={formik.touched.region && formik.errors.region}
              required
            />
            <CustomInput
              label="Council"
              name="council"
              value={formik.values.council}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.council && formik.errors.council}
              helperText={formik.touched.council && formik.errors.council}
              required
            />
            <CustomInput
              label="Captain"
              name="captain"
              value={formik.values.captain}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.captain && formik.errors.captain}
              helperText={formik.touched.captain && formik.errors.captain}
              required
            />
            <CustomInput
              label="Vice captain"
              name="viceCaptain"
              value={formik.values.viceCaptain}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.viceCaptain && formik.errors.viceCaptain}
              helperText={
                formik.touched.viceCaptain && formik.errors.viceCaptain
              }
              required
            />
            <CustomInput
              label="Contact person name"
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
              required
            />
            <CustomInput
              label="Contact person number"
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
              required
            />
          </div>
          <CustomInput
            label="Players"
            name="playersText"
            placeholder="Comma separated names"
            multiline
            rows={3}
            value={formik.values.playersText}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={formik.touched.playersText && formik.errors.playersText}
            helperText={
              (formik.touched.playersText && formik.errors.playersText) ||
              "Example: Aarav Patel, Rohan Mehta"
            }
            required
          />

          <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              variant="secondary"
              onClick={() => closeForm()}
              disabled={formik.isSubmitting || uploadingPhoto}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                !formik.isValid || uploadingPhoto || Boolean(cropState)
              }
              loading={formik.isSubmitting}
            >
              Update team
            </Button>
          </div>
        </form>
      </FormModal>

      <ImageCropModal
        open={Boolean(cropState)}
        imageSrc={cropState?.src || ""}
        title="Crop team image"
        aspect={1}
        cropShape="rect"
        confirmLabel="Upload"
        onCancel={closeCropModal}
        onConfirm={handleCropConfirm}
      />

      <DetailModal
        open={Boolean(viewRow)}
        onClose={() => setViewRow(null)}
        title={viewRow?.teamName || "Team details"}
        subtitle={viewRow?.sponsor}
        badge={
          viewRow
            ? `${Array.isArray(viewRow.players) ? viewRow.players.length : 0} players`
            : undefined
        }
        items={viewItems}
        topContent={viewRow ? viewPhotoContent : null}
        maxWidth="640px"
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete team?"
        description={getDeleteDescription(deleteTarget?.teamName)}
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

export default Teams;
