import { Link, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { useFormik } from "formik";
import * as Yup from "yup";
import { Alert } from "@mui/material";
import { useEffect, useRef, useState } from "react";
import { AuthShell, Button, CustomInput, OTPInput } from "../../Component/UI";
import {
  resetForgotPassword,
  sendForgotPasswordOtp,
  verifyForgotPasswordOtp,
} from "../../util/authApi";
import { logout } from "../../store/authSlice";

const STEPS = {
  IDENTIFIER: 0,
  OTP: 1,
  PASSWORD: 2,
};

// Keep in sync with RESEND_COOLDOWN_MS on the backend.
const RESEND_SECONDS = 30;

const stepMeta = {
  [STEPS.IDENTIFIER]: {
    title: "Forgot password",
    subtitle: "Enter your username or mobile number to generate an OTP.",
  },
  [STEPS.OTP]: {
    title: "Verify OTP",
    subtitle: "Enter the 6-digit OTP from the backend server logs.",
  },
  [STEPS.PASSWORD]: {
    title: "Change password",
    subtitle: "Create a new password for your account.",
  },
};

const ForgotPassword = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const otpRef = useRef();
  const [step, setStep] = useState(STEPS.IDENTIFIER);
  const [identifier, setIdentifier] = useState("");
  const [otp, setOtp] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const timer = setTimeout(() => setResendIn((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const identifierForm = useFormik({
    initialValues: { identifier: "" },
    validateOnMount: true,
    validationSchema: Yup.object({
      identifier: Yup.string()
        .trim()
        .required("Required")
        .test(
          "username-or-mobile",
          "Enter a valid username or mobile number.",
          (value) => {
            const trimmed = String(value || "").trim();
            if (!trimmed) return false;
            const phoneRegex = /^(\+\d{1,3}[- ]?)?\d{10}$/;
            const userNameRegex = /^[a-zA-Z0-9._@-]{3,}$/;
            return phoneRegex.test(trimmed) || userNameRegex.test(trimmed);
          },
        ),
    }),
    onSubmit: async (values, { setSubmitting }) => {
      setError("");
      setBusy(true);
      try {
        const cleanIdentifier = String(values.identifier || "").trim();
        await sendForgotPasswordOtp({ identifier: cleanIdentifier });
        setIdentifier(cleanIdentifier);
        setOtp("");
        setResendIn(RESEND_SECONDS);
        setStep(STEPS.OTP);
      } catch (err) {
        setError(err?.response?.data?.message || "Could not send OTP.");
      } finally {
        setBusy(false);
        setSubmitting(false);
      }
    },
  });

  const passwordForm = useFormik({
    initialValues: { password: "", confirmPassword: "" },
    validateOnMount: true,
    validationSchema: Yup.object({
      password: Yup.string().min(6, "Min 6 characters").required("Required"),
      confirmPassword: Yup.string()
        .oneOf([Yup.ref("password")], "Passwords do not match")
        .required("Required"),
    }),
    onSubmit: async (values, { setSubmitting }) => {
      setError("");
      setBusy(true);
      try {
        const res = await resetForgotPassword({
          identifier,
          resetToken,
          password: values.password,
          confirmPassword: values.confirmPassword,
        });
        dispatch(logout());
        navigate("/login", {
          replace: true,
          state: {
            notice:
              res?.message ||
              "Password updated successfully. Please sign in with your new password.",
          },
        });
      } catch (err) {
        setError(err?.response?.data?.message || "Could not update password.");
      } finally {
        setBusy(false);
        setSubmitting(false);
      }
    },
  });

  const verifyOtp = async () => {
    setError("");
    if (otp.length !== 6) {
      setError("Enter the complete 6-digit OTP.");
      return;
    }
    setBusy(true);
    try {
      const res = await verifyForgotPasswordOtp({ identifier, otp });
      setResetToken(res?.resetToken || "");
      setStep(STEPS.PASSWORD);
    } catch (err) {
      setError(err?.response?.data?.message || "Invalid OTP. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleResendOtp = async () => {
    if (!identifier || busy || resendIn > 0) return;
    setError("");
    setBusy(true);
    try {
      await sendForgotPasswordOtp({ identifier });
      setOtp("");
      otpRef.current?.resetOtp();
      setResendIn(RESEND_SECONDS);
    } catch (err) {
      if (err?.response?.status === 429) setResendIn(RESEND_SECONDS);
      setError(err?.response?.data?.message || "Could not resend OTP.");
    } finally {
      setBusy(false);
    }
  };

  const meta = stepMeta[step];

  return (
    <AuthShell title={meta.title} subtitle={meta.subtitle}>
      <div className="mb-5 flex items-center justify-center gap-2">
        {[STEPS.IDENTIFIER, STEPS.OTP, STEPS.PASSWORD].map((s) => (
          <span
            key={s}
            className={`h-1.5 w-8 rounded-full transition ${
              step >= s ? "bg-primary" : "bg-line"
            }`}
          />
        ))}
      </div>

      {error ? (
        <Alert severity="error" className="mb-4">
          {error}
        </Alert>
      ) : null}

      {step === STEPS.IDENTIFIER ? (
        <form
          onSubmit={identifierForm.handleSubmit}
          className="flex flex-col gap-1"
        >
          <CustomInput
            label="Username / Mobile Number"
            name="identifier"
            autoComplete="username"
            placeholder="Enter username or mobile number"
            value={identifierForm.values.identifier}
            onChange={identifierForm.handleChange}
            onBlur={identifierForm.handleBlur}
            error={
              identifierForm.touched.identifier &&
              identifierForm.errors.identifier
            }
            helperText={
              identifierForm.touched.identifier &&
              identifierForm.errors.identifier
            }
          />
          <Button
            type="submit"
            fullWidth
            disabled={!identifierForm.isValid || busy}
            loading={busy || identifierForm.isSubmitting}
            className="mt-1"
          >
            Send OTP
          </Button>
        </form>
      ) : null}

      {step === STEPS.OTP ? (
        <div className="flex flex-col gap-5">
          <div className="rounded-lg bg-primary-soft px-3 py-2.5 text-center">
            <p className="break-all text-[13px] font-semibold text-primary">
              {identifier}
            </p>
          </div>
          <OTPInput ref={otpRef} length={6} onChange={setOtp} disabled={busy} />
          <p className="text-center text-sm text-ink-muted">
            Didn&apos;t get a code?
            <button
              type="button"
              disabled={busy || resendIn > 0}
              className="ml-1 font-semibold text-primary underline underline-offset-2 disabled:no-underline disabled:opacity-50"
              onClick={handleResendOtp}
            >
              {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend"}
            </button>
          </p>
          <Button
            fullWidth
            disabled={otp.length !== 6 || busy}
            loading={busy}
            onClick={verifyOtp}
          >
            Verify OTP
          </Button>
          <button
            type="button"
            disabled={busy}
            className="text-sm font-medium text-primary hover:underline disabled:opacity-50"
            onClick={() => {
              setError("");
              setOtp("");
              setResendIn(0);
              setStep(STEPS.IDENTIFIER);
            }}
          >
            Change username / mobile
          </button>
        </div>
      ) : null}

      {step === STEPS.PASSWORD ? (
        <form
          onSubmit={passwordForm.handleSubmit}
          className="flex flex-col gap-1"
        >
          <CustomInput
            label="New password"
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="Create a new password"
            value={passwordForm.values.password}
            onChange={passwordForm.handleChange}
            onBlur={passwordForm.handleBlur}
            error={
              passwordForm.touched.password && passwordForm.errors.password
            }
            helperText={
              passwordForm.touched.password && passwordForm.errors.password
            }
          />
          <CustomInput
            label="Confirm password"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            placeholder="Confirm your password"
            value={passwordForm.values.confirmPassword}
            onChange={passwordForm.handleChange}
            onBlur={passwordForm.handleBlur}
            error={
              passwordForm.touched.confirmPassword &&
              passwordForm.errors.confirmPassword
            }
            helperText={
              passwordForm.touched.confirmPassword &&
              passwordForm.errors.confirmPassword
            }
          />
          <Button
            type="submit"
            fullWidth
            disabled={!passwordForm.isValid || busy}
            loading={busy || passwordForm.isSubmitting}
            className="mt-1"
          >
            Update password
          </Button>
        </form>
      ) : null}

      <Link
        to="/login"
        className="mt-5 flex w-full justify-center text-sm font-medium text-primary hover:underline"
      >
        Return to sign in
      </Link>
    </AuthShell>
  );
};

export default ForgotPassword;
