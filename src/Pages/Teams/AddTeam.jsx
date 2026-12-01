import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useFormik } from "formik";
import * as Yup from "yup";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import { PageShell } from "../../Component/layout";
import {
  Button,
  Card,
  CustomInput,
  ImageCropModal,
  PageHeader,
} from "../../Component/UI";
import { deleteImage, uploadImage } from "../../util/imageApi";
import { addTeam } from "../../util/teamApi";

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

const AddTeam = () => {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [photo, setPhoto] = useState(emptyFileRef);
  const [photoPreview, setPhotoPreview] = useState("");
  const [photoFileName, setPhotoFileName] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [cropState, setCropState] = useState(null);
  const [dragActive, setDragActive] = useState(false);

  const savedRef = useRef(false);
  const photoRef = useRef(photo);
  const photoInputRef = useRef(null);
  const sessionUploadsRef = useRef(new Set());
  photoRef.current = photo;

  const closeCropModal = useCallback(() => {
    setCropState((prev) => {
      if (prev?.src) revokePreview(prev.src);
      return null;
    });
  }, []);

  const cleanupUnsavedUploads = useCallback(async () => {
    const ids = Array.from(sessionUploadsRef.current);
    if (!ids.length) return;
    await Promise.all(ids.map((awsId) => deleteImage(awsId).catch(() => null)));
    sessionUploadsRef.current = new Set();
  }, []);

  const goBack = useCallback(async () => {
    if (!savedRef.current) {
      await cleanupUnsavedUploads();
    }
    revokePreview(photoPreview);
    closeCropModal();
    navigate("/teams");
  }, [cleanupUnsavedUploads, closeCropModal, navigate, photoPreview]);

  useEffect(() => {
    return () => {
      if (!savedRef.current) {
        const ids = Array.from(sessionUploadsRef.current);
        ids.forEach((awsId) => {
          deleteImage(awsId).catch(() => null);
        });
      }
    };
  }, []);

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
    onSubmit: async (values, { setSubmitting }) => {
      setError("");
      try {
        const players = values.playersText
          .split(",")
          .map((name) => name.trim())
          .filter(Boolean);
        await addTeam({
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
        savedRef.current = true;
        sessionUploadsRef.current = new Set();
        navigate("/teams");
      } catch (err) {
        setError(err.response?.data?.message || "Could not save team.");
      } finally {
        setSubmitting(false);
      }
    },
  });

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

  return (
    <PageShell>
      <PageHeader
        title="Add team"
        description="Create a new team record"
        leading={
          <Button
            variant="secondary"
            icon={<ArrowBackIcon fontSize="small" />}
            onClick={goBack}
            className="!px-3"
          >
            Back
          </Button>
        }
      />

      <Card>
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

          <div className="grid gap-3 sm:grid-cols-2">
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

          <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              variant="secondary"
              onClick={goBack}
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
              Save team
            </Button>
          </div>
        </form>
      </Card>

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
    </PageShell>
  );
};

export default AddTeam;
