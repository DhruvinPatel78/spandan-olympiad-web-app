import { Link, useNavigate } from "react-router-dom";
import { useFormik } from "formik";
import * as Yup from "yup";
import { Alert } from "@mui/material";
import { useRef, useState } from "react";
import { AuthShell, Button, CustomInput, OTPInput } from "../../Component/UI";

const STEPS = {
  IDENTIFIER: 0,
  OTP: 1,
  PASSWORD: 2,
  DONE: 3,
};

const stepMeta = {
  [STEPS.IDENTIFIER]: {
    title: "Forgot password",
    subtitle: "Enter your username or mobile number to receive an OTP.",
  },
  [STEPS.OTP]: {
    title: "Verify OTP",
    subtitle: "Enter the 6-digit code sent to your account.",
  },
  [STEPS.PASSWORD]: {
    title: "Change password",
    subtitle: "Create a new password for your account.",
  },
  [STEPS.DONE]: {
    title: "Password updated",
    subtitle: "You can now sign in with your new password.",
  },
};

const ForgotPassword = () => {
  const navigate = useNavigate();
  const otpRef = useRef();
  const [step, setStep] = useState(STEPS.IDENTIFIER);
  const [identifier, setIdentifier] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const identifierForm = useFormik({
    initialValues: { identifier: "" },
    validateOnMount: true,
    validationSchema: Yup.object({
      identifier: Yup.string()
        .required("Required")
        .test(
          "username-or-mobile",
          "Enter a valid username or mobile number.",
          (value) => {
            if (!value) return false;
            const phoneRegex = /^(\+\d{1,3}[- ]?)?\d{10}$/;
            const userNameRegex = /^[a-zA-Z0-9._@-]{3,}$/;
            return phoneRegex.test(value) || userNameRegex.test(value);
          },
        ),
    }),
    onSubmit: async (values, { setSubmitting }) => {
      setError("");
      setBusy(true);
      try {
        await new Promise((r) => setTimeout(r, 400));
        setIdentifier(values.identifier);
        setStep(STEPS.OTP);
        setOtp("");
        otpRef.current?.resetOtp();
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
    onSubmit: async (_values, { setSubmitting }) => {
      setError("");
      setBusy(true);
      try {
        await new Promise((r) => setTimeout(r, 400));
        setStep(STEPS.DONE);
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
      await new Promise((r) => setTimeout(r, 400));
      setStep(STEPS.PASSWORD);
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
            disabled={!identifierForm.isValid}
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
              className="ml-1 font-semibold text-primary underline underline-offset-2"
              onClick={() => {
                setOtp("");
                otpRef.current?.resetOtp();
              }}
            >
              Resend
            </button>
          </p>
          <Button
            fullWidth
            disabled={otp.length !== 6}
            loading={busy}
            onClick={verifyOtp}
          >
            Verify OTP
          </Button>
          <button
            type="button"
            className="text-sm font-medium text-primary hover:underline"
            onClick={() => setStep(STEPS.IDENTIFIER)}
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
            disabled={!passwordForm.isValid}
            loading={busy || passwordForm.isSubmitting}
            className="mt-1"
          >
            Update password
          </Button>
        </form>
      ) : null}

      {step === STEPS.DONE ? (
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft text-2xl text-primary">
            ✓
          </div>
          <p className="text-sm text-ink-muted">
            Your password has been updated successfully.
          </p>
          <Button fullWidth onClick={() => navigate("/login")}>
            Back to sign in
          </Button>
        </div>
      ) : null}

      {step !== STEPS.DONE ? (
        <Link
          to="/login"
          className="mt-5 flex w-full justify-center text-sm font-medium text-primary hover:underline"
        >
          Return to sign in
        </Link>
      ) : null}
    </AuthShell>
  );
};

export default ForgotPassword;
