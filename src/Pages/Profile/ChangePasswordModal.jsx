import { useRef, useState } from "react";
import { useFormik } from "formik";
import * as Yup from "yup";
import { Alert } from "@mui/material";
import { Button, CustomInput, FormModal, OTPInput } from "../../Component/UI";
import {
  resetPasswordWithOtp,
  sendPasswordOtp,
  verifyPasswordOtp,
} from "../../util/authApi";

const STEPS = {
  MOBILE: 0,
  OTP: 1,
  PASSWORD: 2,
};

const STEP_LABELS = ["Mobile", "Verify OTP", "New password"];

export default function ChangePasswordModal({
  open,
  onClose,
  defaultMobile = "",
  onSuccess,
}) {
  const otpRef = useRef(null);
  const [step, setStep] = useState(STEPS.MOBILE);
  const [verifiedMobile, setVerifiedMobile] = useState("");
  const [otp, setOtp] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const mobileForm = useFormik({
    initialValues: {
      mobile: String(defaultMobile || "").replace(/\D/g, "").slice(-10),
    },
    validateOnMount: true,
    validationSchema: Yup.object({
      mobile: Yup.string()
        .trim()
        .required("Mobile number is required")
        .matches(/^\d{10}$/, "Enter a valid 10-digit mobile number"),
    }),
    onSubmit: async (values) => {
      setError("");
      setBusy(true);
      try {
        const cleanMobile = values.mobile.trim();
        await sendPasswordOtp({ mobile: cleanMobile });
        setVerifiedMobile(cleanMobile);
        setOtp("");
        setStep(STEPS.OTP);
      } catch (err) {
        setError(err?.response?.data?.message || "Could not send OTP.");
      } finally {
        setBusy(false);
      }
    },
  });

  const passwordForm = useFormik({
    initialValues: {
      password: "",
      confirmPassword: "",
    },
    validateOnMount: true,
    validationSchema: Yup.object({
      password: Yup.string()
        .min(6, "Password must be at least 6 characters")
        .required("New password is required"),
      confirmPassword: Yup.string()
        .oneOf([Yup.ref("password")], "Passwords do not match")
        .required("Confirm your password"),
    }),
    onSubmit: async (values) => {
      setError("");
      setBusy(true);
      try {
        const res = await resetPasswordWithOtp({
          resetToken,
          password: values.password,
          confirmPassword: values.confirmPassword,
        });
        onSuccess?.(res?.message || "Password updated successfully.");
        onClose?.();
      } catch (err) {
        setError(err?.response?.data?.message || "Could not update password.");
      } finally {
        setBusy(false);
      }
    },
  });

  const handleVerifyOtp = async () => {
    setError("");
    if (otp.length !== 6) {
      setError("Enter the complete 6-digit OTP.");
      return;
    }
    setBusy(true);
    try {
      const res = await verifyPasswordOtp({ otp });
      setResetToken(res?.resetToken || "");
      setStep(STEPS.PASSWORD);
    } catch (err) {
      setError(err?.response?.data?.message || "Invalid OTP. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleResendOtp = async () => {
    if (!verifiedMobile || busy) return;
    setError("");
    setBusy(true);
    try {
      await sendPasswordOtp({ mobile: verifiedMobile });
      setOtp("");
      otpRef.current?.resetOtp();
    } catch (err) {
      setError(err?.response?.data?.message || "Could not resend OTP.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title="Change password"
      maxWidth="460px"
    >
      <div className="mt-1 flex flex-col gap-4">
        <div className="grid grid-cols-3 gap-2">
          {STEP_LABELS.map((label, idx) => {
            const active = step === idx;
            const completed = step > idx;
            return (
              <div key={label} className="flex flex-col gap-1.5">
                <span
                  className={`h-1.5 w-full rounded-full transition ${
                    completed || active ? "bg-primary" : "bg-line"
                  }`}
                />
                <span
                  className={`text-[11px] font-medium ${
                    active
                      ? "text-primary"
                      : completed
                        ? "text-ink"
                        : "text-ink-subtle"
                  }`}
                >
                  {idx + 1}. {label}
                </span>
              </div>
            );
          })}
        </div>

        {error ? (
          <Alert severity="error" onClose={() => setError("")}>
            {error}
          </Alert>
        ) : null}

        {step === STEPS.MOBILE ? (
          <form
            onSubmit={mobileForm.handleSubmit}
            noValidate
            autoComplete="off"
            className="flex flex-col gap-4"
          >
            <p className="text-sm text-ink-muted">
              Enter your registered 10-digit mobile number to receive a 6-digit
              verification OTP.
            </p>
            <CustomInput
              label="Mobile number"
              name="mobile"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              placeholder="10-digit mobile number"
              required
              value={mobileForm.values.mobile}
              onChange={mobileForm.handleChange}
              onBlur={mobileForm.handleBlur}
              error={mobileForm.touched.mobile && Boolean(mobileForm.errors.mobile)}
              helperText={
                mobileForm.touched.mobile ? mobileForm.errors.mobile : ""
              }
            />
            <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
              <Button variant="secondary" type="button" onClick={onClose}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!mobileForm.isValid || busy}
                loading={busy}
              >
                Send OTP
              </Button>
            </div>
          </form>
        ) : null}

        {step === STEPS.OTP ? (
          <div className="flex flex-col gap-4">
            <div className="rounded-lg bg-primary-soft px-3.5 py-2.5 text-center">
              <p className="text-xs text-ink-muted">
                OTP generated — check backend server logs
              </p>
              <p className="text-sm font-semibold text-primary">
                {verifiedMobile}
              </p>
            </div>

            <OTPInput
              ref={otpRef}
              length={6}
              onChange={setOtp}
              disabled={busy}
            />

            <p className="text-center text-sm text-ink-muted">
              Didn&apos;t get the OTP?
              <button
                type="button"
                disabled={busy}
                className="ml-1.5 font-semibold text-primary underline underline-offset-2 disabled:opacity-50"
                onClick={handleResendOtp}
              >
                Resend OTP
              </button>
            </p>

            <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
              <Button
                variant="secondary"
                type="button"
                disabled={busy}
                onClick={() => {
                  setError("");
                  setOtp("");
                  setStep(STEPS.MOBILE);
                }}
              >
                Back
              </Button>
              <Button
                type="button"
                disabled={otp.length !== 6 || busy}
                loading={busy}
                onClick={handleVerifyOtp}
              >
                Verify OTP
              </Button>
            </div>
          </div>
        ) : null}

        {step === STEPS.PASSWORD ? (
          <form
            onSubmit={passwordForm.handleSubmit}
            noValidate
            autoComplete="off"
            className="flex flex-col gap-3.5"
          >
            <p className="text-sm text-ink-muted">
              OTP verified. Create a new password for your account.
            </p>
            <CustomInput
              label="New password"
              name="password"
              type="password"
              autoComplete="new-password"
              placeholder="Minimum 6 characters"
              required
              value={passwordForm.values.password}
              onChange={passwordForm.handleChange}
              onBlur={passwordForm.handleBlur}
              error={
                passwordForm.touched.password &&
                Boolean(passwordForm.errors.password)
              }
              helperText={
                passwordForm.touched.password ? passwordForm.errors.password : ""
              }
            />
            <CustomInput
              label="Confirm password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              placeholder="Re-enter new password"
              required
              value={passwordForm.values.confirmPassword}
              onChange={passwordForm.handleChange}
              onBlur={passwordForm.handleBlur}
              error={
                passwordForm.touched.confirmPassword &&
                Boolean(passwordForm.errors.confirmPassword)
              }
              helperText={
                passwordForm.touched.confirmPassword
                  ? passwordForm.errors.confirmPassword
                  : ""
              }
            />
            <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
              <Button variant="secondary" type="button" onClick={onClose}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!passwordForm.isValid || busy}
                loading={busy}
              >
                Update password
              </Button>
            </div>
          </form>
        ) : null}
      </div>
    </FormModal>
  );
}
