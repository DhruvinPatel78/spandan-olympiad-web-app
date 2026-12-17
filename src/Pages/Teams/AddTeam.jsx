import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { useFormik } from "formik";
import * as Yup from "yup";
import Switch from "@mui/material/Switch";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import { PageShell } from "../../Component/layout";
import {
  Button,
  Card,
  CustomAutocomplete,
  CustomInput,
  CustomSelect,
  ImageCropModal,
  ImageDropZone,
  LoadingSpinner,
  PageHeader,
  PlayerFormModal,
  PlayerSelectCard,
  TeamCaptainControls,
  TeamPlayerPickerModal,
} from "../../Component/UI";
import { deleteImage, uploadImage } from "../../util/imageApi";
import { getAllAccommodations } from "../../util/accommodationApi";
import { getAllSports } from "../../util/sportApi";
import { listPlayers } from "../../util/playerApi";
import { addTeam, getTeam, updateTeam } from "../../util/teamApi";

const toCapitalName = (value) => String(value || "").toUpperCase();
import {
  findPlayerIdByName,
  playerDisplayName,
  sortTeamPlayersByRole,
  validateCaptainSelection,
} from "../../util/teamCaptain";
import { validateTeamPlayers } from "../../util/validateTeamPlayers";
import {
  COUNCIL_OPTIONS,
  REGION_OPTIONS,
  getRegionCouncil,
} from "../../util/locationOptions";

const emptyForm = {
  teamName: "",
  teamType: "",
  sport: "",
  sponsor: "",
  hasAccommodation: false,
  accommodation: "",
  accommodationNote: "",
  region: "",
  council: "",
  contactPersonName: "",
  contactPersonNumber: "",
  managerTShirtSize: "",
  managerTShirtQuantity: 1,
  coachName: "",
  coachNumber: "",
  coachTShirtSize: "M",
  coachTShirtQuantity: 1,
  caretakers: [],
  sponsorTshirts: [],
};

const emptyCaretaker = () => ({
  name: "",
  number: "",
  tShirtSize: "",
  tShirtQuantity: 1,
});

const isEmptyCaretaker = (item) =>
  !String(item?.name || "").trim() &&
  !String(item?.number || "").trim() &&
  !String(item?.tShirtSize || "").trim();

const emptySponsorTshirt = () => ({
  tShirtSize: "",
  tShirtQuantity: 1,
});

const isEmptySponsorTshirt = (item) =>
  !String(item?.tShirtSize || "").trim();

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

const teamTypeOptions = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "mixed", label: "Mixed" },
];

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

const AddTeam = () => {
  const navigate = useNavigate();
  const { id: teamId } = useParams();
  const isEdit = Boolean(teamId);
  const { user: currentUser } = useSelector((state) => state.auth);
  const isAdmin = String(currentUser?.role || "").toLowerCase() === "admin";

  const [loadingTeam, setLoadingTeam] = useState(isEdit);
  const [sports, setSports] = useState([]);
  const [accommodations, setAccommodations] = useState([]);
  const [error, setError] = useState("");
  const [photo, setPhoto] = useState(emptyFileRef);
  const [photoHd, setPhotoHd] = useState(emptyFileRef);
  const [photoPreview, setPhotoPreview] = useState("");
  const [photoFileName, setPhotoFileName] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoProgress, setPhotoProgress] = useState(null);
  const [cropState, setCropState] = useState(null);
  const [selectedPlayers, setSelectedPlayers] = useState([]);
  const [playerPickerOpen, setPlayerPickerOpen] = useState(false);
  const [editingPlayer, setEditingPlayer] = useState(null);
  const [playersError, setPlayersError] = useState("");
  const [captainId, setCaptainId] = useState("");
  const [viceCaptainId, setViceCaptainId] = useState("");
  const [assignMode, setAssignMode] = useState(null);
  const [captainError, setCaptainError] = useState("");

  const savedRef = useRef(false);
  const photoRef = useRef(photo);
  const photoHdRef = useRef(photoHd);
  const sessionUploadsRef = useRef(new Set());
  const baselineRef = useRef({ photo: "", photoHd: "" });
  photoRef.current = photo;
  photoHdRef.current = photoHd;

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
    enableReinitialize: true,
    validateOnMount: true,
    validationSchema: Yup.object({
      teamName: Yup.string().required("Required"),
      teamType: Yup.string()
        .oneOf(["male", "female", "mixed"], "Select Male, Female, or Mixed")
        .required("Required"),
      sport: Yup.string().required("Required"),
      sponsor: Yup.string(),
      hasAccommodation: Yup.boolean(),
      accommodation: Yup.string(),
      accommodationNote: Yup.string(),
      region: Yup.string().required("Required"),
      council: Yup.string().required("Required"),
      contactPersonName: Yup.string().required("Required"),
      contactPersonNumber: Yup.string()
        .matches(/^\d{10}$/, "Enter a valid 10-digit mobile number")
        .required("Required"),
      managerTShirtSize: Yup.string(),
      managerTShirtQuantity: Yup.number()
        .transform((value, original) =>
          original === "" || original == null ? undefined : value,
        )
        .typeError("Must be a number")
        .integer("Must be a whole number")
        .min(1, "Minimum is 1")
        .nullable(),
      coachName: Yup.string(),
      coachNumber: Yup.string().test(
        "coach-number",
        "Enter a valid 10-digit mobile number",
        (value) => {
          const number = String(value || "").trim();
          return !number || /^\d{10}$/.test(number);
        },
      ),
      coachTShirtSize: Yup.string(),
      coachTShirtQuantity: Yup.number()
        .transform((value, original) =>
          original === "" || original == null ? undefined : value,
        )
        .typeError("Must be a number")
        .integer("Must be a whole number")
        .min(1, "Minimum is 1")
        .nullable(),
      caretakers: Yup.array().of(
        Yup.object({
          name: Yup.string(),
          number: Yup.string().test(
            "caretaker-number",
            "Enter a valid 10-digit mobile number",
            (value) => {
              const number = String(value || "").trim();
              return !number || /^\d{10}$/.test(number);
            },
          ),
          tShirtSize: Yup.string(),
          tShirtQuantity: Yup.number()
            .transform((value, original) =>
              original === "" || original == null ? undefined : value,
            )
            .typeError("Must be a number")
            .integer("Must be a whole number")
            .min(1, "Minimum is 1")
            .nullable(),
        }),
      ),
      sponsorTshirts: Yup.array().of(
        Yup.object({
          tShirtSize: Yup.string(),
          tShirtQuantity: Yup.number()
            .transform((value, original) =>
              original === "" || original == null ? undefined : value,
            )
            .typeError("Must be a number")
            .integer("Must be a whole number")
            .min(1, "Minimum is 1")
            .nullable(),
        }),
      ),
    }),
    onSubmit: async (values, { setSubmitting }) => {
      setError("");
      const playersCheck = validateTeamPlayers(
        selectedPlayers,
        values.region,
        values.council,
      );
      if (!playersCheck.valid) {
        setPlayersError(playersCheck.message);
        setSubmitting(false);
        return;
      }
      const captainCheck = validateCaptainSelection({
        captainId,
        viceCaptainId,
        players: selectedPlayers,
      });
      if (!captainCheck.valid) {
        setCaptainError(captainCheck.message);
        setSubmitting(false);
        return;
      }
      setPlayersError("");
      setCaptainError("");

      const captainPlayer = selectedPlayers.find(
        (player) => String(player.id) === String(captainId),
      );
      const viceCaptainPlayer = viceCaptainId
        ? selectedPlayers.find(
            (player) => String(player.id) === String(viceCaptainId),
          )
        : null;

      const payload = {
        teamName: values.teamName.trim(),
        teamType: values.teamType,
        sport: values.sport,
        sponsor: values.sponsor.trim(),
        hasAccommodation: values.hasAccommodation,
        accommodation: values.hasAccommodation ? values.accommodation : null,
        accommodationNote: values.hasAccommodation
          ? values.accommodationNote.trim()
          : "",
        region: values.region.trim(),
        council: values.council.trim(),
        captain: playerDisplayName(captainPlayer),
        viceCaptain: viceCaptainPlayer
          ? playerDisplayName(viceCaptainPlayer)
          : "",
        contactPersonName: toCapitalName(values.contactPersonName).trim(),
        contactPersonNumber: values.contactPersonNumber.trim(),
        managerName: toCapitalName(values.contactPersonName).trim(),
        managerNumber: values.contactPersonNumber.trim(),
        managerTShirtSize: String(values.managerTShirtSize || "").trim(),
        managerTShirtQuantity: String(values.managerTShirtSize || "").trim()
          ? Math.max(
              1,
              Math.floor(Number(values.managerTShirtQuantity) || 1),
            )
          : 1,
        coachName: toCapitalName(values.coachName).trim(),
        coachNumber: values.coachNumber.trim(),
        coachTShirtSize: values.coachTShirtSize || "M",
        coachTShirtQuantity: Math.max(
          1,
          Math.floor(Number(values.coachTShirtQuantity) || 1),
        ),
        caretakers: (values.caretakers || [])
          .map((item) => {
            const tShirtSize = String(item?.tShirtSize || "").trim();
            return {
              name: toCapitalName(item?.name).trim(),
              number: String(item?.number || "").trim(),
              tShirtSize,
              tShirtQuantity: tShirtSize
                ? Math.max(1, Math.floor(Number(item?.tShirtQuantity) || 1))
                : 1,
            };
          })
          .filter((item) => !isEmptyCaretaker(item)),
        sponsorTshirts: (values.sponsorTshirts || [])
          .map((item) => {
            const tShirtSize = String(item?.tShirtSize || "").trim();
            return {
              tShirtSize,
              tShirtQuantity: tShirtSize
                ? Math.max(1, Math.floor(Number(item?.tShirtQuantity) || 1))
                : 1,
            };
          })
          .filter((item) => !isEmptySponsorTshirt(item)),
        players: selectedPlayers.map((player) => player.id),
        photo,
        photoHd,
      };

      try {
        if (isEdit) {
          await updateTeam(teamId, payload);
          if (
            baselineRef.current.photo &&
            baselineRef.current.photo !== (photo?.awsId || "")
          ) {
            await deleteImage(baselineRef.current.photo).catch(() => null);
          }
          if (
            baselineRef.current.photoHd &&
            baselineRef.current.photoHd !== (photoHd?.awsId || "")
          ) {
            await deleteImage(baselineRef.current.photoHd).catch(() => null);
          }
        } else {
          await addTeam(payload);
        }
        savedRef.current = true;
        sessionUploadsRef.current = new Set();
        navigate("/teams");
      } catch (err) {
        setError(
          err.response?.data?.message ||
            (isEdit ? "Could not update team." : "Could not save team."),
        );
      } finally {
        setSubmitting(false);
      }
    },
  });

  useEffect(() => {
    if (!isEdit) {
      setLoadingTeam(false);
      return undefined;
    }

    let cancelled = false;
    const load = async () => {
      setLoadingTeam(true);
      setError("");
      try {
        const row = await getTeam(teamId);
        if (cancelled) return;
        const players = Array.isArray(row?.players)
          ? row.players.filter((player) => player && typeof player === "object")
          : [];
        const nextPhoto = normalizeFileRef(row?.photo);
        const nextPhotoHd = normalizeFileRef(row?.photoHd);
        baselineRef.current = {
          photo: nextPhoto.awsId || "",
          photoHd: nextPhotoHd.awsId || "",
        };
        sessionUploadsRef.current = new Set();

        formik.resetForm({
          values: {
            teamName: row?.teamName || "",
            teamType: row?.teamType || "",
            sport:
              row?.sport && typeof row.sport === "object"
                ? String(row.sport.id || row.sport._id || "")
                : String(row?.sport || ""),
            sponsor: row?.sponsor || "",
            hasAccommodation: Boolean(row?.hasAccommodation),
            accommodation:
              row?.accommodation && typeof row.accommodation === "object"
                ? String(row.accommodation.id || row.accommodation._id || "")
                : String(row?.accommodation || ""),
            accommodationNote: row?.accommodationNote || "",
            region: row?.region || "",
            council: row?.council || "",
            contactPersonName: toCapitalName(
              row?.managerName || row?.contactPersonName || "",
            ),
            contactPersonNumber:
              row?.managerNumber || row?.contactPersonNumber || "",
            managerTShirtSize: row?.managerTShirtSize || "",
            managerTShirtQuantity: Math.max(
              1,
              Math.floor(Number(row?.managerTShirtQuantity) || 1),
            ),
            coachName: toCapitalName(row?.coachName || ""),
            coachNumber: row?.coachNumber || "",
            coachTShirtSize: row?.coachTShirtSize || "M",
            coachTShirtQuantity: Math.max(
              1,
              Math.floor(Number(row?.coachTShirtQuantity) || 1),
            ),
            caretakers: Array.isArray(row?.caretakers)
              ? row.caretakers
                  .map((item) => ({
                    name: toCapitalName(item?.name || ""),
                    number: String(item?.number || ""),
                    tShirtSize: String(item?.tShirtSize || ""),
                    tShirtQuantity: Math.max(
                      1,
                      Math.floor(Number(item?.tShirtQuantity) || 1),
                    ),
                  }))
                  .filter((item) => !isEmptyCaretaker(item))
              : [],
            sponsorTshirts: Array.isArray(row?.sponsorTshirts)
              ? row.sponsorTshirts
                  .map((item) => ({
                    tShirtSize: String(item?.tShirtSize || ""),
                    tShirtQuantity: Math.max(
                      1,
                      Math.floor(Number(item?.tShirtQuantity) || 1),
                    ),
                  }))
                  .filter((item) => !isEmptySponsorTshirt(item))
              : [],
          },
        });
        setPhoto(nextPhoto);
        setPhotoHd(nextPhotoHd);
        setPhotoPreview(nextPhoto.url || "");
        setPhotoFileName(nextPhoto.name || "");
        setSelectedPlayers(players);
        setCaptainId(findPlayerIdByName(players, row?.captain));
        setViceCaptainId(findPlayerIdByName(players, row?.viceCaptain));
        setAssignMode(null);
        setCaptainError("");
        setPlayersError("");
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || "Could not load team.");
        }
      } finally {
        if (!cancelled) setLoadingTeam(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
    // formik identity is stable enough for this mount/load flow
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEdit, teamId]);

  useEffect(() => {
    let cancelled = false;
    const loadSports = async () => {
      try {
        const res = await getAllSports();
        if (cancelled) return;
        setSports(Array.isArray(res) ? res : res?.data || []);
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || "Could not load sports.");
        }
      }
    };
    loadSports();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadAccommodations = async () => {
      try {
        const res = await getAllAccommodations();
        if (cancelled) return;
        setAccommodations(Array.isArray(res) ? res : res?.data || []);
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message || "Could not load accommodations.",
          );
        }
      }
    };
    loadAccommodations();
    return () => {
      cancelled = true;
    };
  }, []);

  const accommodationOptions = useMemo(
    () =>
      accommodations.map((item) => ({
        value: String(item.id),
        label: item.name,
      })),
    [accommodations],
  );

  const sportOptions = useMemo(
    () =>
      sports.map((sport) => ({
        value: String(sport.id),
        label: sport.sportName,
      })),
    [sports],
  );

  const playersValidation = useMemo(
    () =>
      validateTeamPlayers(
        selectedPlayers,
        formik.values.region,
        formik.values.council,
      ),
    [selectedPlayers, formik.values.region, formik.values.council],
  );

  const captainValidation = useMemo(
    () =>
      validateCaptainSelection({
        captainId,
        viceCaptainId,
        players: selectedPlayers,
      }),
    [captainId, viceCaptainId, selectedPlayers],
  );

  useEffect(() => {
    if (!selectedPlayers.length) {
      setPlayersError("");
      return;
    }
    setPlayersError(playersValidation.message);
  }, [selectedPlayers.length, playersValidation]);

  useEffect(() => {
    const ids = new Set(selectedPlayers.map((player) => String(player.id)));
    if (captainId && !ids.has(String(captainId))) {
      setCaptainId("");
    }
    if (viceCaptainId && !ids.has(String(viceCaptainId))) {
      setViceCaptainId("");
    }
  }, [selectedPlayers, captainId, viceCaptainId]);

  useEffect(() => {
    if (!selectedPlayers.length) {
      setCaptainError("");
      return;
    }
    setCaptainError(captainValidation.message);
  }, [selectedPlayers.length, captainValidation]);

  const captainName = useMemo(() => {
    const player = selectedPlayers.find(
      (row) => String(row.id) === String(captainId),
    );
    return player ? playerDisplayName(player) : "";
  }, [selectedPlayers, captainId]);

  const viceCaptainName = useMemo(() => {
    const player = selectedPlayers.find(
      (row) => String(row.id) === String(viceCaptainId),
    );
    return player ? playerDisplayName(player) : "";
  }, [selectedPlayers, viceCaptainId]);

  const canSaveTeam =
    formik.isValid &&
    playersValidation.valid &&
    captainValidation.valid &&
    !uploadingPhoto &&
    !cropState &&
    !loadingTeam;

  const openPlayerPicker = () => {
    setPlayersError("");
    if (!formik.values.region.trim() || !formik.values.council.trim()) {
      setPlayersError("Enter region and council before adding players.");
      return;
    }
    setPlayerPickerOpen(true);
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

  const resetCaptainSelection = () => {
    setCaptainId("");
    setViceCaptainId("");
    setAssignMode(null);
    setCaptainError("");
  };

  useEffect(() => {
    if (selectedPlayers.length > 1) return;
    if (viceCaptainId) setViceCaptainId("");
    if (assignMode === "viceCaptain") setAssignMode(null);
  }, [selectedPlayers.length, viceCaptainId, assignMode]);

  const handlePlayerAssign = (player) => {
    if (!assignMode) return;
    const id = String(player.id);
    if (assignMode === "captain") {
      setCaptainId(id);
      if (String(viceCaptainId) === id) setViceCaptainId("");
      setAssignMode(null);
      return;
    }
    if (assignMode === "viceCaptain") {
      if (selectedPlayers.length < 2) {
        setCaptainError("Add at least 2 players to choose a vice captain.");
        return;
      }
      if (String(captainId) === id) {
        setCaptainError("Captain and vice captain must be different players.");
        return;
      }
      setViceCaptainId(id);
      setAssignMode(null);
    }
  };

  const removeSelectedPlayer = (playerId) => {
    const removedIsCaptain = String(captainId) === String(playerId);
    const removedIsViceCaptain = String(viceCaptainId) === String(playerId);
    setSelectedPlayers((prev) =>
      prev.filter((row) => String(row.id) !== String(playerId)),
    );
    if (removedIsCaptain) {
      setCaptainId("");
      setAssignMode(null);
    }
    if (removedIsViceCaptain) {
      setViceCaptainId("");
      if (assignMode === "viceCaptain") setAssignMode(null);
    }
  };

  const getPlayerRole = (playerId) => {
    if (String(captainId) === String(playerId)) return "captain";
    if (String(viceCaptainId) === String(playerId)) {
      return "viceCaptain";
    }
    return null;
  };

  const orderedSelectedPlayers = useMemo(
    () =>
      sortTeamPlayersByRole(selectedPlayers, {
        captainId,
        viceCaptainId,
      }),
    [selectedPlayers, captainId, viceCaptainId],
  );

  const replaceAndUpload = async ({ file, previous }) => {
    setError("");
    setUploadingPhoto(true);
    setPhotoProgress(0);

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
      const previousHd = photoHdRef.current;
      if (
        previousHd?.awsId &&
        sessionUploadsRef.current.has(previousHd.awsId)
      ) {
        await deleteImage(previousHd.awsId).catch(() => null);
        sessionUploadsRef.current.delete(previousHd.awsId);
      }

      const uploaded = await uploadImage(file, {
        folder: "team_images",
        filename: buildTeamFileBase(formik.values),
        onProgress: setPhotoProgress,
      });
      const data = uploaded?.data || emptyFileRef();
      const fileRef = normalizeFileRef(data);
      const nextHd = normalizeFileRef(data.photoHd);
      if (fileRef.awsId) sessionUploadsRef.current.add(fileRef.awsId);
      if (nextHd.awsId) sessionUploadsRef.current.add(nextHd.awsId);
      setPhoto(fileRef);
      setPhotoHd(nextHd);
      setPhotoFileName(fileRef.name || buildTeamFileBase(formik.values));
      if (fileRef.url) {
        setPhotoPreview((prev) => {
          revokePreview(prev);
          return fileRef.url;
        });
      }
    } catch (err) {
      setPhoto(previous || emptyFileRef());
      setPhotoHd(photoHdRef.current || emptyFileRef());
      setPhotoPreview((prev) => {
        revokePreview(prev);
        return previous?.url || "";
      });
      setPhotoFileName(previous?.name || "");
      setError(err.response?.data?.message || "Could not upload file.");
    } finally {
      setUploadingPhoto(false);
      setPhotoProgress(null);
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
    if (
      current?.awsId &&
      sessionUploadsRef.current.has(current.awsId)
    ) {
      sessionUploadsRef.current.delete(current.awsId);
      if (current.awsId !== baselineRef.current.photo) {
        await deleteImage(current.awsId).catch(() => null);
      }
    }
    if (
      currentHd?.awsId &&
      sessionUploadsRef.current.has(currentHd.awsId)
    ) {
      sessionUploadsRef.current.delete(currentHd.awsId);
      if (currentHd.awsId !== baselineRef.current.photoHd) {
        await deleteImage(currentHd.awsId).catch(() => null);
      }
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
        title={isEdit ? "Edit team" : "Add team"}
        description={
          isEdit ? "Update team record" : "Create a new team record"
        }
        onBack={goBack}
      />

      <Card>
        {loadingTeam ? (
          <LoadingSpinner label="Loading team..." />
        ) : (
          <form onSubmit={formik.handleSubmit} className="flex flex-col gap-3">
            {error ? <p className="text-sm text-red-600">{error}</p> : null}

            <ImageDropZone
              label="Team image"
              name="teamPhoto"
              previewUrl={photoPreview}
              emptyHint={
                <>
                  or click to browse
                  <br />
                  200 × 200
                </>
              }
              align="center"
              frameClassName="h-[200px] w-[200px]"
              disabled={formik.isSubmitting || Boolean(cropState) || loadingTeam}
              uploading={uploadingPhoto}
              progress={photoProgress}
              helperText={
                uploadingPhoto
                  ? "Uploading team image..."
                  : photo.awsId
                    ? photoFileName || photo.name
                    : "Square image recommended"
              }
              onFile={openCropForFile}
              onRemove={handleRemovePhoto}
              removeDisabled={
                formik.isSubmitting || uploadingPhoto || Boolean(cropState)
              }
            />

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
              <CustomSelect
                label="Team type"
                name="teamType"
                value={formik.values.teamType}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                error={formik.touched.teamType && formik.errors.teamType}
                helperText={formik.touched.teamType && formik.errors.teamType}
                options={teamTypeOptions}
                required
              />
              <CustomSelect
                label="Sport"
                name="sport"
                value={formik.values.sport}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                error={formik.touched.sport && formik.errors.sport}
                helperText={formik.touched.sport && formik.errors.sport}
                options={sportOptions}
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

            <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface-muted/60 p-3">
              <label className="inline-flex items-center gap-2 text-sm text-ink">
                <Switch
                  checked={formik.values.hasAccommodation}
                  onChange={(event) => {
                    const enabled = event.target.checked;
                    formik.setValues((values) => ({
                      ...values,
                      hasAccommodation: enabled,
                      accommodation: enabled ? values.accommodation : "",
                      accommodationNote: enabled ? values.accommodationNote : "",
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
                      formik.setFieldValue("accommodation", next);
                      formik.setFieldTouched("accommodation", true, false);
                    }}
                    onBlur={formik.handleBlur}
                    error={
                      formik.touched.accommodation &&
                      formik.errors.accommodation
                    }
                    helperText={
                      formik.touched.accommodation &&
                      formik.errors.accommodation
                    }
                    noOptionsText="No accommodations. Add one from Teams > Accommodations."
                  />
                  <CustomInput
                    label="Accommodation note"
                    name="accommodationNote"
                    value={formik.values.accommodationNote}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    multiline
                    rows={3}
                  />
                </div>
              ) : null}
            </div>
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-medium text-ink-muted">
                  Players ({selectedPlayers.length})
                </p>
              </div>

              <TeamCaptainControls
                assignMode={assignMode}
                onAssignModeChange={setAssignMode}
                captainName={captainName}
                viceCaptainName={viceCaptainName}
                onReset={resetCaptainSelection}
                disabled={
                  formik.isSubmitting ||
                  uploadingPhoto ||
                  !selectedPlayers.length
                }
              />

              {orderedSelectedPlayers.length ? (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {orderedSelectedPlayers.map((player) => (
                    <PlayerSelectCard
                      key={player.id}
                      player={player}
                      role={getPlayerRole(player.id)}
                      assignMode={assignMode}
                      onAssign={assignMode ? handlePlayerAssign : undefined}
                      showRemove
                      onRemove={() => removeSelectedPlayer(player.id)}
                      onEdit={
                        isAdmin ? () => openPlayerEdit(player) : undefined
                      }
                    />
                  ))}
                </div>
              ) : (
                <p className="rounded-xl border border-dashed border-line bg-surface-muted px-3 py-4 text-sm text-ink-muted">
                  No players added yet.
                </p>
              )}

              {playersError ? (
                <p className="text-sm text-error">{playersError}</p>
              ) : null}
              {captainError ? (
                <p className="text-sm text-error">{captainError}</p>
              ) : null}

              <Button
                type="button"
                fullWidth
                onClick={openPlayerPicker}
                disabled={formik.isSubmitting || uploadingPhoto}
              >
                Add player
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <CustomInput
                label="Manager name"
                name="contactPersonName"
                value={formik.values.contactPersonName}
                onChange={(event) => {
                  formik.setFieldValue(
                    "contactPersonName",
                    toCapitalName(event.target.value),
                  );
                }}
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
                label="Manager number"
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
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <CustomSelect
                label="T-shirt size"
                name="managerTShirtSize"
                value={formik.values.managerTShirtSize}
                onChange={(event) => {
                  const nextSize = event.target.value;
                  formik.setFieldValue("managerTShirtSize", nextSize);
                  if (!String(nextSize || "").trim()) {
                    formik.setFieldValue("managerTShirtQuantity", 1);
                  }
                }}
                onBlur={formik.handleBlur}
                error={
                  formik.touched.managerTShirtSize &&
                  formik.errors.managerTShirtSize
                }
                helperText={
                  formik.touched.managerTShirtSize &&
                  formik.errors.managerTShirtSize
                }
                options={T_SHIRT_OPTIONS}
              />
              <CustomInput
                label="T-shirt Quantity"
                name="managerTShirtQuantity"
                type="text"
                inputMode="numeric"
                value={formik.values.managerTShirtQuantity}
                disabled={!String(formik.values.managerTShirtSize || "").trim()}
                onChange={(event) => {
                  const digits = String(event.target.value || "").replace(
                    /\D/g,
                    "",
                  );
                  if (digits === "") {
                    formik.setFieldValue("managerTShirtQuantity", "");
                    return;
                  }
                  const next = Math.floor(Number(digits));
                  formik.setFieldValue(
                    "managerTShirtQuantity",
                    Number.isFinite(next) ? Math.max(1, next) : 1,
                  );
                }}
                onBlur={(event) => {
                  formik.handleBlur(event);
                  if (
                    formik.values.managerTShirtQuantity === "" ||
                    !Number.isFinite(Number(formik.values.managerTShirtQuantity))
                  ) {
                    formik.setFieldValue("managerTShirtQuantity", 1);
                  }
                }}
                error={
                  formik.touched.managerTShirtQuantity &&
                  formik.errors.managerTShirtQuantity
                }
                helperText={
                  formik.touched.managerTShirtQuantity &&
                  formik.errors.managerTShirtQuantity
                }
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <CustomInput
                label="Coach name"
                name="coachName"
                value={formik.values.coachName}
                onChange={(event) => {
                  formik.setFieldValue(
                    "coachName",
                    toCapitalName(event.target.value),
                  );
                }}
                onBlur={formik.handleBlur}
                error={formik.touched.coachName && formik.errors.coachName}
                helperText={formik.touched.coachName && formik.errors.coachName}
              />
              <CustomInput
                label="Coach number"
                name="coachNumber"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                placeholder="10-digit mobile number"
                value={formik.values.coachNumber}
                onChange={(event) => {
                  formik.setFieldValue(
                    "coachNumber",
                    String(event.target.value || "").replace(/\D/g, "").slice(0, 10),
                  );
                }}
                onBlur={formik.handleBlur}
                error={formik.touched.coachNumber && formik.errors.coachNumber}
                helperText={
                  formik.touched.coachNumber && formik.errors.coachNumber
                }
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <CustomSelect
                label="T-shirt size"
                name="coachTShirtSize"
                value={formik.values.coachTShirtSize}
                onChange={(event) => {
                  const nextSize = event.target.value;
                  formik.setFieldValue("coachTShirtSize", nextSize);
                  if (!String(nextSize || "").trim()) {
                    formik.setFieldValue("coachTShirtQuantity", 1);
                  }
                }}
                onBlur={formik.handleBlur}
                error={
                  formik.touched.coachTShirtSize &&
                  formik.errors.coachTShirtSize
                }
                helperText={
                  formik.touched.coachTShirtSize &&
                  formik.errors.coachTShirtSize
                }
                options={T_SHIRT_OPTIONS}
              />
              <CustomInput
                label="T-shirt Quantity"
                name="coachTShirtQuantity"
                type="text"
                inputMode="numeric"
                value={formik.values.coachTShirtQuantity}
                disabled={!String(formik.values.coachTShirtSize || "").trim()}
                onChange={(event) => {
                  const digits = String(event.target.value || "").replace(
                    /\D/g,
                    "",
                  );
                  if (digits === "") {
                    formik.setFieldValue("coachTShirtQuantity", "");
                    return;
                  }
                  const next = Math.floor(Number(digits));
                  formik.setFieldValue(
                    "coachTShirtQuantity",
                    Number.isFinite(next) ? Math.max(1, next) : 1,
                  );
                }}
                onBlur={(event) => {
                  formik.handleBlur(event);
                  if (
                    formik.values.coachTShirtQuantity === "" ||
                    !Number.isFinite(Number(formik.values.coachTShirtQuantity))
                  ) {
                    formik.setFieldValue("coachTShirtQuantity", 1);
                  }
                }}
                error={
                  formik.touched.coachTShirtQuantity &&
                  formik.errors.coachTShirtQuantity
                }
                helperText={
                  formik.touched.coachTShirtQuantity &&
                  formik.errors.coachTShirtQuantity
                }
              />
            </div>

            <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface-muted/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xl text-ink">Caretaker Info</p>
                <button
                  type="button"
                  aria-label="Add caretaker"
                  disabled={formik.isSubmitting}
                  onClick={() => {
                    const rows = formik.values.caretakers || [];
                    if (rows.length && isEmptyCaretaker(rows[rows.length - 1])) {
                      return;
                    }
                    formik.setFieldValue("caretakers", [
                      ...rows,
                      emptyCaretaker(),
                    ]);
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white text-primary hover:border-primary hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <AddIcon fontSize="small" />
                </button>
              </div>

              {(formik.values.caretakers || []).map((caretaker, index) => {
                const nameError =
                  formik.touched.caretakers?.[index]?.name &&
                  formik.errors.caretakers?.[index]?.name;
                const numberError =
                  formik.touched.caretakers?.[index]?.number &&
                  formik.errors.caretakers?.[index]?.number;
                const sizeError =
                  formik.touched.caretakers?.[index]?.tShirtSize &&
                  formik.errors.caretakers?.[index]?.tShirtSize;
                const quantityError =
                  formik.touched.caretakers?.[index]?.tShirtQuantity &&
                  formik.errors.caretakers?.[index]?.tShirtQuantity;
                return (
                  <div key={index} className="flex items-start gap-2">
                    <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
                      <CustomInput
                        label="Caretaker name"
                        name={`caretakers.${index}.name`}
                        value={caretaker.name}
                        onChange={(event) => {
                          formik.setFieldValue(
                            `caretakers.${index}.name`,
                            toCapitalName(event.target.value),
                          );
                        }}
                        onBlur={formik.handleBlur}
                        error={nameError}
                        helperText={nameError}
                      />
                      <CustomInput
                        label="Caretaker number"
                        name={`caretakers.${index}.number`}
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        placeholder="10-digit mobile number"
                        value={caretaker.number}
                        onChange={(event) => {
                          formik.setFieldValue(
                            `caretakers.${index}.number`,
                            String(event.target.value || "")
                              .replace(/\D/g, "")
                              .slice(0, 10),
                          );
                        }}
                        onBlur={formik.handleBlur}
                        error={numberError}
                        helperText={numberError}
                      />
                      <CustomSelect
                        label="T-shirt size"
                        name={`caretakers.${index}.tShirtSize`}
                        value={caretaker.tShirtSize || ""}
                        onChange={(event) => {
                          const nextSize = event.target.value;
                          formik.setFieldValue(
                            `caretakers.${index}.tShirtSize`,
                            nextSize,
                          );
                          if (!String(nextSize || "").trim()) {
                            formik.setFieldValue(
                              `caretakers.${index}.tShirtQuantity`,
                              1,
                            );
                          }
                        }}
                        onBlur={formik.handleBlur}
                        error={sizeError}
                        helperText={sizeError}
                        options={T_SHIRT_OPTIONS}
                      />
                      <CustomInput
                        label="T-shirt Quantity"
                        name={`caretakers.${index}.tShirtQuantity`}
                        type="text"
                        inputMode="numeric"
                        value={caretaker.tShirtQuantity ?? 1}
                        disabled={!String(caretaker.tShirtSize || "").trim()}
                        onChange={(event) => {
                          const digits = String(event.target.value || "").replace(
                            /\D/g,
                            "",
                          );
                          if (digits === "") {
                            formik.setFieldValue(
                              `caretakers.${index}.tShirtQuantity`,
                              "",
                            );
                            return;
                          }
                          const next = Math.floor(Number(digits));
                          formik.setFieldValue(
                            `caretakers.${index}.tShirtQuantity`,
                            Number.isFinite(next) ? Math.max(1, next) : 1,
                          );
                        }}
                        onBlur={(event) => {
                          formik.handleBlur(event);
                          if (
                            caretaker.tShirtQuantity === "" ||
                            !Number.isFinite(Number(caretaker.tShirtQuantity))
                          ) {
                            formik.setFieldValue(
                              `caretakers.${index}.tShirtQuantity`,
                              1,
                            );
                          }
                        }}
                        error={quantityError}
                        helperText={quantityError}
                      />
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove caretaker ${index + 1}`}
                      disabled={formik.isSubmitting}
                      onClick={() => {
                        formik.setFieldValue(
                          "caretakers",
                          (formik.values.caretakers || []).filter(
                            (_, rowIndex) => rowIndex !== index,
                          ),
                        );
                      }}
                      className="mt-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-white text-ink-muted hover:border-error hover:text-error disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <CloseIcon fontSize="small" />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface-muted/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xl text-ink">Sponsor T-shirt</p>
                <button
                  type="button"
                  aria-label="Add sponsor t-shirt"
                  disabled={formik.isSubmitting}
                  onClick={() => {
                    const rows = formik.values.sponsorTshirts || [];
                    if (
                      rows.length &&
                      isEmptySponsorTshirt(rows[rows.length - 1])
                    ) {
                      return;
                    }
                    formik.setFieldValue("sponsorTshirts", [
                      ...rows,
                      emptySponsorTshirt(),
                    ]);
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white text-primary hover:border-primary hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <AddIcon fontSize="small" />
                </button>
              </div>

              {(formik.values.sponsorTshirts || []).map((sponsorTshirt, index) => {
                const sizeError =
                  formik.touched.sponsorTshirts?.[index]?.tShirtSize &&
                  formik.errors.sponsorTshirts?.[index]?.tShirtSize;
                const quantityError =
                  formik.touched.sponsorTshirts?.[index]?.tShirtQuantity &&
                  formik.errors.sponsorTshirts?.[index]?.tShirtQuantity;
                return (
                  <div key={index} className="flex items-start gap-2">
                    <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
                      <CustomSelect
                        label="T-shirt size"
                        name={`sponsorTshirts.${index}.tShirtSize`}
                        value={sponsorTshirt.tShirtSize || ""}
                        onChange={(event) => {
                          const nextSize = event.target.value;
                          formik.setFieldValue(
                            `sponsorTshirts.${index}.tShirtSize`,
                            nextSize,
                          );
                          if (!String(nextSize || "").trim()) {
                            formik.setFieldValue(
                              `sponsorTshirts.${index}.tShirtQuantity`,
                              1,
                            );
                          }
                        }}
                        onBlur={formik.handleBlur}
                        error={sizeError}
                        helperText={sizeError}
                        options={T_SHIRT_OPTIONS}
                      />
                      <CustomInput
                        label="T-shirt Quantity"
                        name={`sponsorTshirts.${index}.tShirtQuantity`}
                        type="text"
                        inputMode="numeric"
                        value={sponsorTshirt.tShirtQuantity ?? 1}
                        disabled={!String(sponsorTshirt.tShirtSize || "").trim()}
                        onChange={(event) => {
                          const digits = String(event.target.value || "").replace(
                            /\D/g,
                            "",
                          );
                          if (digits === "") {
                            formik.setFieldValue(
                              `sponsorTshirts.${index}.tShirtQuantity`,
                              "",
                            );
                            return;
                          }
                          const next = Math.floor(Number(digits));
                          formik.setFieldValue(
                            `sponsorTshirts.${index}.tShirtQuantity`,
                            Number.isFinite(next) ? Math.max(1, next) : 1,
                          );
                        }}
                        onBlur={(event) => {
                          formik.handleBlur(event);
                          if (
                            sponsorTshirt.tShirtQuantity === "" ||
                            !Number.isFinite(Number(sponsorTshirt.tShirtQuantity))
                          ) {
                            formik.setFieldValue(
                              `sponsorTshirts.${index}.tShirtQuantity`,
                              1,
                            );
                          }
                        }}
                        error={quantityError}
                        helperText={quantityError}
                      />
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove sponsor t-shirt ${index + 1}`}
                      disabled={formik.isSubmitting}
                      onClick={() => {
                        formik.setFieldValue(
                          "sponsorTshirts",
                          (formik.values.sponsorTshirts || []).filter(
                            (_, rowIndex) => rowIndex !== index,
                          ),
                        );
                      }}
                      className="mt-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-white text-ink-muted hover:border-error hover:text-error disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <CloseIcon fontSize="small" />
                    </button>
                  </div>
                );
              })}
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
                disabled={!canSaveTeam}
                loading={formik.isSubmitting}
              >
                {isEdit ? "Update team" : "Save team"}
              </Button>
            </div>
          </form>
        )}
      </Card>

      <TeamPlayerPickerModal
        open={playerPickerOpen}
        onClose={() => setPlayerPickerOpen(false)}
        region={formik.values.region}
        council={formik.values.council}
        selectedPlayers={selectedPlayers}
        onSave={(players) => {
          const validation = validateTeamPlayers(
            players,
            formik.values.region,
            formik.values.council,
          );
          const ids = new Set(players.map((player) => String(player.id)));
          setSelectedPlayers(players);
          setPlayersError(validation.valid ? "" : validation.message);
          if (captainId && !ids.has(String(captainId))) {
            setCaptainId("");
            setAssignMode(null);
          }
          if (viceCaptainId && !ids.has(String(viceCaptainId))) {
            setViceCaptainId("");
            if (assignMode === "viceCaptain") setAssignMode(null);
          }
        }}
      />

      <PlayerFormModal
        open={Boolean(editingPlayer)}
        player={editingPlayer}
        onClose={() => setEditingPlayer(null)}
        onSaved={(saved) => {
          if (!saved?.id) return;
          setSelectedPlayers((prev) =>
            prev.map((row) =>
              String(row.id) === String(saved.id) ? { ...row, ...saved } : row,
            ),
          );
          setEditingPlayer(null);
        }}
      />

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
