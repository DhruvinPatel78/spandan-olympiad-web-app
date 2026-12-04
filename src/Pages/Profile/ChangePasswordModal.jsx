import { useEffect, useRef, useState } from "react";
import { useFormik } from "formik";
import * as Yup from "yup";
import { Alert } from "@mui/material";
import { Button, CustomInput, FormModal, OTPInput } from "../../Component/UI";
import {
  resetPasswordWithOtp,
  sendPasswordOtp,
  verifyPasswordOtp,
} from "../../util/authApi";
import { maskMobile } from "../../util/maskMobile";

const STEPS = {
  CONFIRM: 0,
  OTP: 1,
  PASSWORD: 2,
};

const STEP_LABELS = ["Send OTP", "Verify OTP", "New password"];
const RESEND_SECONDS = 30;

export default function ChangePasswordModal({
  open,
  onClose,
  defaultMobile = "",
  onSuccess,
}) {
  const otpRef = useRef(null);
  const [step, setStep] = useState(STEPS.CONFIRM);
  const [otp, setOtp] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [maskedFromServer, setMaskedFromServer] = useState("");
  const [delivery, setDelivery] = useState("");

  const maskedMobile = maskedFromServer || maskMobile(defaultMobile);

  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const timer = setTimeout(() => setResendIn((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const requestOtp = async ({ resend = false } = {}) => {
    if (busy || resendIn > 0) return;
    setError("");
    setBusy(true);
    try {
      const res = await sendPasswordOtp();
      if (res?.maskedMobile) setMaskedFromServer(res.maskedMobile);
      setDelivery(res?.delivery || "");
      setOtp("");
      setResendIn(RESEND_SECONDS);
      if (resend) {
        otpRef.current?.resetOtp();
      } else {
        setStep(STEPS.OTP);
      }
    } catch (err) {
      if (err?.response?.status === 429) setResendIn(RESEND_SECONDS);
      setError(
        err?.response?.data?.message ||
          (resend ? "Could not resend OTP." : "Could not send OTP."),
      );
    } finally {
      setBusy(false);
    }
  };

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

        {step === STEPS.CONFIRM ? (
          <div className="flex flex-col gap-4">
            {maskedMobile ? (
              <>
                <p className="text-sm text-ink-muted">
                  For your security, we will send a 6-digit verification OTP to
                  the mobile number registered on your account.
                </p>
                <div className="rounded-lg bg-primary-soft px-3.5 py-3 text-center">
                  <p className="text-xs text-ink-muted">OTP will be sent to</p>
                  <p className="mt-0.5 text-lg font-semibold tracking-wider text-primary">
                    {maskedMobile}
                  </p>
                </div>
              </>
            ) : (
              <p className="text-sm text-ink-muted">
                No mobile number is saved on your account, so an OTP cannot be
                sent. Ask an admin to add your mobile number.
              </p>
            )}
            <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
              <Button variant="secondary" type="button" onClick={onClose}>
                Cancel
              </Button>
              <Button
                type="button"
                disabled={!maskedMobile || busy || resendIn > 0}
                loading={busy}
                onClick={() => requestOtp()}
              >
                {resendIn > 0 ? `Send OTP (${resendIn}s)` : "Send OTP"}
              </Button>
            </div>
          </div>
        ) : null}

        {step === STEPS.OTP ? (
          <div className="flex flex-col gap-4">
            <div className="rounded-lg bg-primary-soft px-3.5 py-2.5 text-center">
              <p className="text-xs text-ink-muted">OTP sent to</p>
              <p className="text-sm font-semibold tracking-wider text-primary">
                {maskedMobile}
              </p>
              {delivery === "console" ? (
                <p className="mt-1 text-[11px] text-ink-muted">
                  Dev: SMS is not configured. Check the backend server log.
                </p>
              ) : null}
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
                disabled={busy || resendIn > 0}
                className="ml-1.5 font-semibold text-primary underline underline-offset-2 disabled:no-underline disabled:opacity-50"
                onClick={() => requestOtp({ resend: true })}
              >
                {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend OTP"}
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
                  setStep(STEPS.CONFIRM);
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
