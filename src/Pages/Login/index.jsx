import { Link, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { useFormik } from "formik";
import * as Yup from "yup";
import { Alert, Button, Paper } from "@mui/material";
import { useState } from "react";
import PageShell from "../../Component/Common/PageShell";
import CustomInput from "../../Component/Common/customInput";
import { signIn, getCurrentUser } from "../../util/authApi";
import { login } from "../../store/authSlice";

const Login = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [error, setError] = useState("");

  const formik = useFormik({
    initialValues: { email: "", password: "" },
    validationSchema: Yup.object({
      email: Yup.string().email("Invalid email").required("Required"),
      password: Yup.string().required("Required"),
    }),
    onSubmit: async (values, { setSubmitting }) => {
      setError("");
      try {
        const result = await signIn(values);
        localStorage.setItem("token", result.token);
        const user = result.user || (await getCurrentUser());
        dispatch(login({ user, token: result.token }));
        navigate(
          String(user?.role || "").toLowerCase() === "admin"
            ? "/admin/registrations"
            : "/dashboard",
        );
      } catch (err) {
        setError(err?.response?.data?.message || "Could not sign in.");
      } finally {
        setSubmitting(false);
      }
    },
  });

  return (
    <PageShell>
      <div className="mx-auto max-w-md">
        <Paper className="p-6 sm:p-8" elevation={0} sx={{ border: "1px solid var(--sp-border)" }}>
          <h1 className="sp-display mb-1 text-3xl text-[var(--sp-navy)]">Welcome back</h1>
          <p className="mb-6 text-sm text-[var(--sp-muted)]">
            Sign in to manage your olympiad registrations.
          </p>
          {error ? (
            <Alert severity="error" className="mb-4">
              {error}
            </Alert>
          ) : null}
          <form onSubmit={formik.handleSubmit} className="flex flex-col gap-1">
            <CustomInput
              label="Email"
              name="email"
              type="email"
              value={formik.values.email}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.email && formik.errors.email}
              helperText={formik.touched.email && formik.errors.email}
            />
            <CustomInput
              label="Password"
              name="password"
              type="password"
              value={formik.values.password}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.password && formik.errors.password}
              helperText={formik.touched.password && formik.errors.password}
            />
            <Button
              type="submit"
              variant="contained"
              disabled={formik.isSubmitting}
              sx={{ mt: 1 }}
            >
              {formik.isSubmitting ? "Signing in…" : "Sign in"}
            </Button>
          </form>
          <p className="mt-4 text-sm text-[var(--sp-muted)]">
            New here?{" "}
            <Link to="/signup" className="font-semibold text-[var(--sp-teal)]">
              Create an account
            </Link>
          </p>
        </Paper>
      </div>
    </PageShell>
  );
};

export default Login;
