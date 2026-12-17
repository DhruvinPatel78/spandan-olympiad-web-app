import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { useFormik } from "formik";
import * as Yup from "yup";
import { FormModal } from "./AppModal";
import Button from "./Button";
import CustomAutocomplete from "./CustomAutocomplete";
import CustomInput from "./CustomInput";
import CustomSelect from "./CustomSelect";
import FormSectionHeading from "./FormSectionHeading";
import CameraCaptureModal from "./CameraCaptureModal";
import ImageCropModal from "./ImageCropModal";
import ImageDropZone from "./ImageDropZone";
import { deleteImage, uploadImage } from "../../util/imageApi";
import { addPlayer, checkYskNo, updatePlayer } from "../../util/playerApi";
import {
  COUNCIL_OPTIONS,
  REGION_OPTIONS,
  getRegionCouncil,
} from "../../util/locationOptions";

const TODAY_ISO = new Date().toISOString().slice(0, 10);
const PASSPORT_PHOTO_ASPECT = 35 / 45;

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

const emptyForm = {
  firstName: "",
  middleName: "",
  lastName: "",
  mobile: "",
  dateOfBirth: "",
  familyId: "",
  yskNo: "",
  remarks: "",
  tShirtSize: "M",
  tShirtQuantity: 1,
  gender: "",
  region: "",
  council: "",
};

const emptyFileRef = () => ({ url: "", name: "", awsId: "" });

const toCapitalName = (value) => String(value || "").toUpperCase();

const valuesFromPlayer = (row) => ({
  firstName: toCapitalName(row?.firstName),
  middleName: toCapitalName(row?.middleName),
  lastName: toCapitalName(row?.lastName),
  mobile: row?.mobile || "",
  dateOfBirth: row?.dateOfBirth || "",
  familyId: row?.familyId || "",
  yskNo: row?.yskNo || "",
  remarks: row?.remarks || "",
  tShirtSize: row?.tShirtSize || "M",
  tShirtQuantity: Math.max(1, Math.floor(Number(row?.tShirtQuantity) || 1)),
  gender: row?.gender || "",
  region: row?.region || "",
  council: row?.council || "",
});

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
    sanitizeNamePart(values.middleName),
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

/** Shared Add/Edit player modal used by Players and Teams. */
export default function PlayerFormModal({
  open,
  player = null,
  onClose,
  onSaved,
}) {
  const { user: currentUser } = useSelector((state) => state.auth);
  const isAdmin = String(currentUser?.role || "").toLowerCase() === "admin";
  const editingRow = player;

  const [error, setError] = useState("");
  const [photo, setPhoto] = useState(emptyFileRef);
  const [photoHd, setPhotoHd] = useState(emptyFileRef);
  const [aadharCard, setAadharCard] = useState(emptyFileRef);
  const [photoPreview, setPhotoPreview] = useState("");
  const [aadharPreview, setAadharPreview] = useState("");
  const [photoFileName, setPhotoFileName] = useState("");
  const [aadharFileName, setAadharFileName] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingAadhar, setUploadingAadhar] = useState(false);
  const [photoProgress, setPhotoProgress] = useState(null);
  const [aadharProgress, setAadharProgress] = useState(null);
  const [cropState, setCropState] = useState(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [yskStatus, setYskStatus] = useState("idle");

  const savedRef = useRef(false);
  const photoRef = useRef(photo);
  const photoHdRef = useRef(photoHd);
  const aadharRef = useRef(aadharCard);
  const sessionUploadsRef = useRef(new Set());
  const baselineRef = useRef({ photo: "", photoHd: "", aadhar: "" });
  photoRef.current = photo;
  photoHdRef.current = photoHd;
  aadharRef.current = aadharCard;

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
    setPhotoHd(emptyFileRef());
    setAadharCard(emptyFileRef());
    setPhotoPreview("");
    setAadharPreview("");
    setPhotoFileName("");
    setAadharFileName("");
    setUploadingPhoto(false);
    setUploadingAadhar(false);
    setPhotoProgress(null);
    setAadharProgress(null);
    closeCropModal();
    setCameraOpen(false);
    sessionUploadsRef.current = new Set();
    baselineRef.current = { photo: "", photoHd: "", aadhar: "" };
  }, [aadharPreview, closeCropModal, photoPreview]);

  const cleanupUnsavedUploads = useCallback(async () => {
    const ids = Array.from(sessionUploadsRef.current);
    if (!ids.length) return;
    await Promise.all(ids.map((awsId) => deleteImage(awsId).catch(() => null)));
    sessionUploadsRef.current = new Set();
  }, []);

  const hydrateUploadsFromRow = useCallback((row) => {
    const nextPhoto = normalizeFileRef(row?.photo);
    const nextPhotoHd = normalizeFileRef(row?.photoHd);
    const nextAadhar = normalizeFileRef(row?.aadharCard);
    baselineRef.current = {
      photo: nextPhoto.awsId || "",
      photoHd: nextPhotoHd.awsId || "",
      aadhar: nextAadhar.awsId || "",
    };
    sessionUploadsRef.current = new Set();
    setPhoto(nextPhoto);
    setPhotoHd(nextPhotoHd);
    setAadharCard(nextAadhar);
    setPhotoPreview(nextPhoto.url || "");
    setAadharPreview(nextAadhar.url || "");
    setPhotoFileName(nextPhoto.name || "");
    setAadharFileName(nextAadhar.name || "");
  }, []);

  const handleClose = useCallback(
    async ({ skipCleanup = false } = {}) => {
      if (!skipCleanup && !savedRef.current) {
        await cleanupUnsavedUploads();
      }
      resetUploadState();
      savedRef.current = false;
      setError("");
      setYskStatus("idle");
      onClose?.();
    },
    [cleanupUnsavedUploads, onClose, resetUploadState],
  );

  const formik = useFormik({
    initialValues: emptyForm,
    validateOnMount: true,
    validationSchema: Yup.object({
      firstName: Yup.string().required("Required"),
      middleName: Yup.string(),
      lastName: Yup.string().required("Required"),
      mobile: Yup.string()
        .matches(/^\d{10}$/, "Enter a valid 10-digit mobile number")
        .required("Required"),
      dateOfBirth: Yup.string().required("Required"),
      familyId: Yup.string()
        .matches(/^\d+$/, "Family ID must contain numbers only")
        .required("Required"),
      yskNo: Yup.string(),
      remarks: Yup.string(),
      tShirtSize: Yup.string().required("Required"),
      tShirtQuantity: Yup.number()
        .typeError("Must be a number")
        .integer("Must be a whole number")
        .min(1, "Minimum is 1")
        .required("Required"),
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
          firstName: toCapitalName(values.firstName).trim(),
          middleName: toCapitalName(values.middleName).trim(),
          lastName: toCapitalName(values.lastName).trim(),
          mobile: values.mobile.trim(),
          dateOfBirth: values.dateOfBirth,
          familyId: values.familyId.trim(),
          yskNo: values.yskNo.trim(),
          remarks: values.remarks.trim(),
          tShirtSize: values.tShirtSize,
          tShirtQuantity: Math.max(1, Math.floor(Number(values.tShirtQuantity) || 1)),
          gender: values.gender,
          region: values.region.trim(),
          council: values.council.trim(),
          photo,
          photoHd,
          aadharCard,
        };

        let saved = null;
        if (editingRow) {
          const res = await updatePlayer(editingRow.id, payload);
          saved = res?.data || { ...editingRow, ...payload };
        } else {
          const res = await addPlayer(payload);
          saved = res?.data || payload;
        }

        const replaced = [];
        if (
          baselineRef.current.photo &&
          baselineRef.current.photo !== (photo?.awsId || "")
        ) {
          replaced.push(baselineRef.current.photo);
        }
        if (
          baselineRef.current.photoHd &&
          baselineRef.current.photoHd !== (photoHd?.awsId || "")
        ) {
          replaced.push(baselineRef.current.photoHd);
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
        await handleClose({ skipCleanup: true });
        await onSaved?.(saved);
      } catch (err) {
        setError(err.response?.data?.message || "Could not save player.");
      } finally {
        setSubmitting(false);
      }
    },
  });

  const yskValue = formik.values.yskNo;
  const editingId = editingRow?.id || "";

  useEffect(() => {
    if (!open) return;
    savedRef.current = false;
    setError("");
    setYskStatus("idle");
    if (editingRow) {
      const nextValues = valuesFromPlayer(editingRow);
      formik.resetForm({ values: nextValues });
      // Validate the hydrated values directly. resetForm updates state
      // asynchronously, so validating current state would keep the empty-form
      // "Required" errors and leave Update player disabled.
      formik.validateForm(nextValues);
      hydrateUploadsFromRow(editingRow);
    } else {
      formik.resetForm({ values: emptyForm });
      formik.validateForm(emptyForm);
      resetUploadState();
    }
    // Only re-hydrate when the modal opens or the player identity changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingRow?.id]);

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
        if (!cancelled) setYskStatus("idle");
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, yskValue, editingId]);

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
    setProgress,
  }) => {
    setError("");
    setUploading(true);
    setProgress(0);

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
      if (previous?.awsId && sessionUploadsRef.current.has(previous.awsId)) {
        await deleteImage(previous.awsId).catch(() => null);
        sessionUploadsRef.current.delete(previous.awsId);
      }
      const previousHd = folder === "player_images" ? photoHdRef.current : null;
      if (
        previousHd?.awsId &&
        sessionUploadsRef.current.has(previousHd.awsId)
      ) {
        await deleteImage(previousHd.awsId).catch(() => null);
        sessionUploadsRef.current.delete(previousHd.awsId);
      }

      const uploaded = await uploadImage(file, {
        folder,
        filename,
        onProgress: setProgress,
      });
      const data = uploaded?.data || emptyFileRef();
      const fileRef = normalizeFileRef(data);
      if (fileRef.awsId) {
        sessionUploadsRef.current.add(fileRef.awsId);
      }
      setFileRef(fileRef);
      if (folder === "player_images") {
        const nextHd = normalizeFileRef(data.photoHd);
        setPhotoHd(nextHd);
        if (nextHd.awsId) sessionUploadsRef.current.add(nextHd.awsId);
      }
      setDisplayName(fileRef.name || filename);
      if (fileRef.url) {
        setPreview((prev) => {
          revokePreview(prev);
          return fileRef.url;
        });
      }
      // Photo and Aadhaar live outside Formik, so revalidate current values
      // after a successful upload. Otherwise stale errors keep Update disabled.
      formik.validateForm(formik.values);
    } catch (err) {
      setFileRef(previous || emptyFileRef());
      if (folder === "player_images") {
        setPhotoHd(photoHdRef.current || emptyFileRef());
      }
      setPreview((prev) => {
        revokePreview(prev);
        return previous?.url || "";
      });
      setDisplayName(previous?.name || "");
      setError(err.response?.data?.message || "Could not upload file.");
    } finally {
      setUploading(false);
      setProgress(null);
    }
  };

  const openCropForFile = (file, kind, fromCamera = false) => {
    const looksLikeImage =
      file?.type?.startsWith("image/") ||
      /\.(avif|bmp|gif|heic|heif|jpe?g|png|webp)$/i.test(file?.name || "");
    if (!looksLikeImage) {
      setError("Please choose an image file.");
      return;
    }
    const src = URL.createObjectURL(file);
    setCropState({
      kind,
      src,
      originalName: file.name || "image.jpg",
      fromCamera,
    });
  };

  const discardSessionUpload = async (awsId, baselineId) => {
    if (!awsId || !sessionUploadsRef.current.has(awsId)) return;
    sessionUploadsRef.current.delete(awsId);
    if (awsId !== baselineId) {
      await deleteImage(awsId).catch(() => null);
    }
  };

  const handleRemovePhoto = async () => {
    const current = photoRef.current;
    const currentHd = photoHdRef.current;
    setPhoto(emptyFileRef());
    setPhotoHd(emptyFileRef());
    setPhotoPreview((prev) => {
      revokePreview(prev);
      return "";
    });
    setPhotoFileName("");
    setError("");
    await discardSessionUpload(current?.awsId, baselineRef.current.photo);
    await discardSessionUpload(currentHd?.awsId, baselineRef.current.photoHd);
    formik.validateForm(formik.values);
  };

  const handleRemoveAadhar = async () => {
    const current = aadharRef.current;
    setAadharCard(emptyFileRef());
    setAadharPreview((prev) => {
      revokePreview(prev);
      return "";
    });
    setAadharFileName("");
    setError("");
    await discardSessionUpload(current?.awsId, baselineRef.current.aadhar);
    formik.validateForm(formik.values);
  };

  const handlePhotoFile = (file) => {
    if (!file) return;
    if (!canUploadImages) {
      setError("Fill all fields above before uploading photos.");
      return;
    }
    openCropForFile(file, "photo");
  };

  const handleAadharFile = (file) => {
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
        filename: buildPlayerFileBase(formik.values).toUpperCase(),
        setFileRef: setPhoto,
        setPreview: setPhotoPreview,
        setDisplayName: setPhotoFileName,
        setUploading: setUploadingPhoto,
        setProgress: setPhotoProgress,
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
      setProgress: setAadharProgress,
    });
  };

  return (
    <>
      <FormModal
        open={Boolean(open)}
        onClose={() => {
          handleClose();
        }}
        title={editingRow ? "Edit player" : "Add player"}
        maxWidth="720px"
        fullScreenOnMobile
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => handleClose()}
              disabled={
                formik.isSubmitting || uploadingPhoto || uploadingAadhar
              }
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="player-form"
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
          </>
        }
      >
        <form
          id="player-form"
          onSubmit={formik.handleSubmit}
          autoComplete="off"
          className="flex flex-col gap-5"
        >
          {error ? <p className="text-sm text-red-600">{error}</p> : null}

          <div className="flex flex-col gap-3">
            <FormSectionHeading title="Personal details" />
            <div className="grid gap-3 sm:grid-cols-2">
              <CustomInput
                label="First name"
                name="firstName"
                placeholder="e.g. AARAV"
                value={formik.values.firstName}
                onChange={(event) =>
                  formik.setFieldValue(
                    "firstName",
                    toCapitalName(event.target.value),
                  )
                }
                onBlur={formik.handleBlur}
                error={formik.touched.firstName && formik.errors.firstName}
                helperText={formik.touched.firstName && formik.errors.firstName}
                required
              />
              <CustomInput
                label="Middle name"
                name="middleName"
                placeholder="e.g. KUMAR"
                value={formik.values.middleName}
                onChange={(event) =>
                  formik.setFieldValue(
                    "middleName",
                    toCapitalName(event.target.value),
                  )
                }
                onBlur={formik.handleBlur}
                error={formik.touched.middleName && formik.errors.middleName}
                helperText={
                  formik.touched.middleName && formik.errors.middleName
                }
              />
              <CustomInput
                label="Last name"
                name="lastName"
                placeholder="e.g. PATEL"
                value={formik.values.lastName}
                onChange={(event) =>
                  formik.setFieldValue(
                    "lastName",
                    toCapitalName(event.target.value),
                  )
                }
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
                maxLength={10}
                placeholder="10-digit mobile number"
                value={formik.values.mobile}
                onChange={(event) => {
                  formik.setFieldValue(
                    "mobile",
                    String(event.target.value || "").replace(/\D/g, "").slice(0, 10),
                  );
                }}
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
              <div className="grid grid-cols-2 gap-3">
                <CustomSelect
                  label="T-shirt size"
                  name="tShirtSize"
                  value={formik.values.tShirtSize}
                  onChange={(event) => {
                    const nextSize = event.target.value;
                    formik.setFieldValue("tShirtSize", nextSize);
                    if (!String(nextSize || "").trim()) {
                      formik.setFieldValue("tShirtQuantity", 1);
                    }
                  }}
                  onBlur={formik.handleBlur}
                  error={formik.touched.tShirtSize && formik.errors.tShirtSize}
                  helperText={
                    formik.touched.tShirtSize && formik.errors.tShirtSize
                  }
                  options={T_SHIRT_OPTIONS}
                  required
                />
                <CustomInput
                  label="T-shirt Quantity"
                  name="tShirtQuantity"
                  type="text"
                  inputMode="numeric"
                  value={formik.values.tShirtQuantity}
                  disabled={!String(formik.values.tShirtSize || "").trim()}
                  onChange={(event) => {
                    const digits = String(event.target.value || "").replace(
                      /\D/g,
                      "",
                    );
                    if (digits === "") {
                      formik.setFieldValue("tShirtQuantity", "");
                      return;
                    }
                    const next = Math.floor(Number(digits));
                    formik.setFieldValue(
                      "tShirtQuantity",
                      Number.isFinite(next) ? Math.max(1, next) : 1,
                    );
                  }}
                  onBlur={(event) => {
                    formik.handleBlur(event);
                    if (
                      formik.values.tShirtQuantity === "" ||
                      !Number.isFinite(Number(formik.values.tShirtQuantity))
                    ) {
                      formik.setFieldValue("tShirtQuantity", 1);
                    }
                  }}
                  error={
                    formik.touched.tShirtQuantity &&
                    formik.errors.tShirtQuantity
                  }
                  helperText={
                    formik.touched.tShirtQuantity &&
                    formik.errors.tShirtQuantity
                  }
                  required
                />
              </div>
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
                placeholder="e.g. YSK-123"
                value={formik.values.yskNo}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                error={
                  (formik.touched.yskNo && formik.errors.yskNo) ||
                  (yskStatus === "taken" && "YSK number already exists")
                }
                helperText={
                  (formik.touched.yskNo && formik.errors.yskNo) ||
                  (yskStatus === "taken" && "YSK number already exists")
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
            <CustomInput
              label="Remarks"
              name="remarks"
              placeholder="Notes about this player"
              value={formik.values.remarks}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              multiline
              rows={3}
            />
          </div>

          <div className="flex flex-col gap-3">
            <FormSectionHeading title="Documents" />
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
              <ImageDropZone
                label="Photo"
                name="photoFile"
                previewUrl={photoPreview}
                emptyHint="or click to browse · passport size"
                frameClassName="aspect-[35/45] w-36"
                disabled={
                  !canUploadImages ||
                  formik.isSubmitting ||
                  Boolean(cropState) ||
                  cameraOpen
                }
                uploading={uploadingPhoto}
                progress={photoProgress}
                helperText={
                  !canUploadImages
                    ? "Fill all fields above to enable photo upload."
                    : uploadingPhoto
                      ? "Uploading photo..."
                      : photo.awsId
                        ? photoFileName || photo.name
                        : " "
                }
                onFile={handlePhotoFile}
                onRemove={handleRemovePhoto}
                removeDisabled={
                  formik.isSubmitting || uploadingPhoto || Boolean(cropState)
                }
              />
              <Button
                variant="secondary"
                className="mt-1"
                disabled={
                  !canUploadImages ||
                  formik.isSubmitting ||
                  uploadingPhoto ||
                  Boolean(cropState) ||
                  cameraOpen
                }
                onClick={() => setCameraOpen(true)}
              >
                Take photo
              </Button>
              </div>
              <ImageDropZone
                label="Aadhaar card"
                name="aadharFile"
                previewUrl={aadharPreview}
                emptyHint="or click to browse"
                frameClassName="aspect-[1.586/1] w-full max-w-[280px]"
                disabled={
                  !canUploadImages ||
                  formik.isSubmitting ||
                  Boolean(cropState)
                }
                uploading={uploadingAadhar}
                progress={aadharProgress}
                helperText={
                  !canUploadImages
                    ? "Fill all fields above to enable Aadhaar upload."
                    : uploadingAadhar
                      ? "Uploading Aadhaar..."
                      : aadharCard.awsId
                        ? aadharFileName || aadharCard.name
                        : " "
                }
                onFile={handleAadharFile}
                onRemove={handleRemoveAadhar}
                removeDisabled={
                  formik.isSubmitting || uploadingAadhar || Boolean(cropState)
                }
              />
            </div>
          </div>
        </form>
      </FormModal>

      <ImageCropModal
        open={Boolean(cropState)}
        imageSrc={cropState?.src || ""}
        title={
          cropState?.kind === "aadhaar" ? "Crop Aadhaar card" : "Crop photo"
        }
        aspect={cropState?.kind === "aadhaar" ? 1.586 : PASSPORT_PHOTO_ASPECT}
        cropShape="rect"
        confirmLabel="Upload"
        onCancel={closeCropModal}
        onConfirm={handleCropConfirm}
        onRetake={
          cropState?.kind === "photo" && cropState?.fromCamera
            ? () => {
                closeCropModal();
                setCameraOpen(true);
              }
            : undefined
        }
      />
      <CameraCaptureModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(file) => {
          setCameraOpen(false);
          openCropForFile(file, "photo", true);
        }}
      />
    </>
  );
}
