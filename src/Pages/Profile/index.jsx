import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { useFormik } from "formik";
import * as Yup from "yup";
import { Alert } from "@mui/material";
import { PageShell } from "../../Component/layout";
import {
  Button,
  Card,
  CustomInput,
  CustomSelect,
  FormSectionHeading,
  PageHeader,
} from "../../Component/UI";
import { updateProfile } from "../../util/authApi";
import { checkUsername } from "../../util/userApi";
import { logout, setUser } from "../../store/authSlice";
import ChangePasswordModal from "./ChangePasswordModal";

const ROLE_OPTIONS = [
  { value: "admin", label: "Admin" },
  { value: "manager", label: "Manager" },
  { value: "participant", label: "Participant" },
];

const deriveNameParts = (user) => {
  const first = String(user?.firstName || "").trim();
  const last = String(user?.lastName || "").trim();
  if (first || last) return { firstName: first, lastName: last };
  const parts = String(user?.name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return {
    firstName: parts[0] || "",
    lastName: parts.slice(1).join(" "),
  };
};

const Profile = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);

  const currentRole = String(
    user?.userType || user?.role || "participant"
  ).toLowerCase();
  const isAdmin = currentRole === "admin";
  const isStaff = currentRole === "admin" || currentRole === "manager";

  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [serverError, setServerError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [usernameStatus, setUsernameStatus] = useState({
    state: "idle",
    message: "",
  });

  const initials = String(user?.name || "U")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  const validationSchema = useMemo(
    () =>
      Yup.object({
        firstName: Yup.string().trim().required("First name is required"),
        lastName: Yup.string().trim().required("Last name is required"),
        userName: Yup.string()
          .trim()
          .min(3, "Username must be at least 3 characters")
          .matches(
            /^[a-z0-9._-]+$/i,
            "Use letters, numbers, dots, underscores, or hyphens"
          )
          .required("Username is required"),
        email: Yup.string()
          .trim()
          .test(
            "valid-email-when-filled",
            "Enter a valid email address",
            (value) => !value || Yup.string().email().isValidSync(value)
          ),
        city: Yup.string().trim(),
        mobile: isAdmin
          ? Yup.string()
              .trim()
              .required("Mobile number is required")
              .matches(/^\d{10}$/, "Enter a valid 10-digit mobile number")
          : Yup.string(),
        role: isAdmin
          ? Yup.string()
              .oneOf(["admin", "manager", "participant"], "Select a valid role")
              .required("Role is required")
          : Yup.string(),
      }),
    [isAdmin]
  );

  const initialFormValues = useMemo(() => {
    const { firstName, lastName } = deriveNameParts(user);
    return {
      firstName,
      lastName,
      userName: user?.userName || "",
      email: user?.email || "",
      city: user?.city || "",
      mobile: user?.mobile || "",
      role: currentRole,
    };
  }, [user, currentRole]);

  const currentUserName = String(user?.userName || "")
    .trim()
    .toLowerCase();
  const currentUserId = user?.id;

  const formik = useFormik({
    initialValues: initialFormValues,
    enableReinitialize: true,
    validateOnMount: true,
    validationSchema,
    onSubmit: async (values, { setSubmitting }) => {
      const candidateUserName = String(values.userName || "")
        .trim()
        .toLowerCase();
      if (
        candidateUserName !== currentUserName &&
        usernameStatus.state === "exists"
      ) {
        setSubmitting(false);
        return;
      }

      setServerError("");
      setSuccessMessage("");
      try {
        const payload = {
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
          userName: candidateUserName,
          email: values.email.trim(),
          city: values.city.trim(),
        };

        if (isAdmin) {
          payload.mobile = values.mobile.trim();
          payload.role = values.role;
        }

        const res = await updateProfile(payload);
        if (res?.data) {
          dispatch(setUser(res.data));
        }
        setUsernameStatus({ state: "idle", message: "" });
        setSuccessMessage(res?.message || "Profile updated.");
      } catch (err) {
        setServerError(
          err?.response?.data?.message || "Unable to update profile."
        );
      } finally {
        setSubmitting(false);
      }
    },
  });

  const {
    values: formValues,
    touched,
    errors,
    isSubmitting,
    isValid,
  } = formik;

  useEffect(() => {
    const normalized = String(formValues.userName || "")
      .trim()
      .toLowerCase();

    if (
      !isStaff ||
      !normalized ||
      normalized.length < 3 ||
      !/^[a-z0-9._-]+$/i.test(normalized) ||
      normalized === currentUserName
    ) {
      return undefined;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setUsernameStatus({ state: "checking", message: "Checking username..." });
      try {
        const res = await checkUsername(normalized, currentUserId);
        if (cancelled) return;
        if (res?.exists) {
          setUsernameStatus({
            state: "exists",
            message: res.message || "Username exists",
          });
        } else {
          setUsernameStatus({
            state: "available",
            message: res?.message || "Username success",
          });
        }
      } catch {
        if (!cancelled) {
          setUsernameStatus({ state: "idle", message: "" });
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isStaff, formValues.userName, currentUserId, currentUserName]);

  const normalizedFormUserName = String(formValues.userName || "")
    .trim()
    .toLowerCase();
  const shouldShowUsernameStatus =
    isStaff &&
    normalizedFormUserName.length >= 3 &&
    /^[a-z0-9._-]+$/i.test(normalizedFormUserName) &&
    normalizedFormUserName !== currentUserName;

  const activeUsernameStatus = shouldShowUsernameStatus
    ? usernameStatus
    : { state: "idle", message: "" };

  const usernameError =
    touched.userName && errors.userName
      ? errors.userName
      : activeUsernameStatus.state === "exists"
        ? activeUsernameStatus.message
        : "";

  const usernameHelper =
    usernameError ||
    (activeUsernameStatus.state === "checking" ||
    activeUsernameStatus.state === "available"
      ? activeUsernameStatus.message
      : "");

  const submitDisabled =
    isSubmitting ||
    !isValid ||
    activeUsernameStatus.state === "exists" ||
    activeUsernameStatus.state === "checking";

  return (
    <PageShell>
      <PageHeader
        eyebrow="Account"
        title="Profile"
        description="Your account details used across Spandan Olympiad."
      />

      <Card padded={false} className="w-full overflow-hidden">
        <div className="bg-hero-brand px-5 py-7 text-white sm:px-8">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 text-xl font-bold backdrop-blur-sm">
              {initials || "U"}
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-2xl font-semibold">
                {user?.name || "Participant"}
              </h2>
              <p className="mt-0.5 text-sm capitalize text-white/75">
                {currentRole}
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={formik.handleSubmit} noValidate autoComplete="off">
          <div className="flex flex-col gap-5 p-5 sm:p-8">
            {serverError ? (
              <Alert severity="error" onClose={() => setServerError("")}>
                {serverError}
              </Alert>
            ) : null}

            {successMessage ? (
              <Alert severity="success" onClose={() => setSuccessMessage("")}>
                {successMessage}
              </Alert>
            ) : null}

            <div className="flex flex-col gap-3.5">
              <FormSectionHeading title="Account details" />
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <CustomInput
                  label="First name"
                  name="firstName"
                  placeholder="e.g. Spandan"
                  required
                  value={formValues.firstName}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  error={touched.firstName && Boolean(errors.firstName)}
                  helperText={touched.firstName ? errors.firstName : ""}
                />
                <CustomInput
                  label="Last name"
                  name="lastName"
                  placeholder="e.g. Admin"
                  required
                  value={formValues.lastName}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  error={touched.lastName && Boolean(errors.lastName)}
                  helperText={touched.lastName ? errors.lastName : ""}
                />
                <CustomInput
                  label="Username"
                  name="userName"
                  placeholder="e.g. spandan.admin"
                  required
                  value={formValues.userName}
                  onChange={(e) => {
                    formik.setFieldTouched("userName", true, false);
                    formik.handleChange(e);
                  }}
                  onBlur={formik.handleBlur}
                  error={Boolean(usernameError)}
                  success={
                    !usernameError && activeUsernameStatus.state === "available"
                  }
                  helperText={usernameHelper}
                />
                <CustomInput
                  label="Email"
                  name="email"
                  type="email"
                  placeholder="name@example.com"
                  value={formValues.email}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  error={touched.email && Boolean(errors.email)}
                  helperText={touched.email ? errors.email : ""}
                />
              </div>
            </div>

            <div className="flex flex-col gap-3.5">
              <FormSectionHeading title="Contact & role" />
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <CustomInput
                  label="Mobile number"
                  name="mobile"
                  type="tel"
                  inputMode="numeric"
                  placeholder="10-digit mobile number"
                  maxLength={10}
                  required={isAdmin}
                  disabled={!isAdmin}
                  value={formValues.mobile}
                  onChange={(event) => {
                    formik.setFieldValue(
                      "mobile",
                      String(event.target.value || "").replace(/\D/g, "").slice(0, 10),
                    );
                  }}
                  onBlur={formik.handleBlur}
                  error={isAdmin && touched.mobile && Boolean(errors.mobile)}
                  helperText={
                    !isAdmin
                      ? "Only admin can change mobile number."
                      : touched.mobile
                        ? errors.mobile
                        : ""
                  }
                />
                <CustomInput
                  label="City"
                  name="city"
                  placeholder="e.g. Ahmedabad"
                  value={formValues.city}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  error={touched.city && Boolean(errors.city)}
                  helperText={touched.city ? errors.city : ""}
                />
                <CustomSelect
                  label="Role"
                  name="role"
                  required={isAdmin}
                  disabled={!isAdmin}
                  options={ROLE_OPTIONS}
                  value={formValues.role}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  error={isAdmin && touched.role && Boolean(errors.role)}
                  helperText={
                    !isAdmin
                      ? "Only admin can change role."
                      : touched.role
                        ? errors.role
                        : ""
                  }
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-4 sm:px-8">
            <Button
              variant="secondary"
              type="button"
              onClick={() => navigate("/dashboard")}
            >
              Dashboard
            </Button>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                type="button"
                onClick={() => {
                  setServerError("");
                  setPasswordModalOpen(true);
                }}
              >
                Change password
              </Button>
              <Button
                type="submit"
                disabled={submitDisabled}
                loading={isSubmitting}
              >
                Update profile
              </Button>
            </div>
          </div>
        </form>
      </Card>

      {passwordModalOpen ? (
        <ChangePasswordModal
          open
          onClose={() => setPasswordModalOpen(false)}
          defaultMobile={user?.mobile}
          onSuccess={(msg) => {
            setPasswordModalOpen(false);
            navigate("/login", {
              replace: true,
              state: {
                notice:
                  msg ||
                  "Password updated successfully. Please sign in with your new password.",
              },
            });
            dispatch(logout());
          }}
        />
      ) : null}
    </PageShell>
  );
};

export default Profile;
