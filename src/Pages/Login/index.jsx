import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { useFormik } from "formik";
import * as Yup from "yup";
import { Alert } from "@mui/material";
import { useState } from "react";
import { AuthShell, Button, CustomInput } from "../../Component/UI";
import { signIn, getCurrentUser } from "../../util/authApi";
import { login } from "../../store/authSlice";
import { homePathForRole } from "../../util/roles";

const Login = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { loggedIn, user } = useSelector((state) => state.auth);
  const [error, setError] = useState("");
  const notice = location.state?.notice || "";
  const homePath = homePathForRole(user?.role);

  const formik = useFormik({
    initialValues: { identifier: "", password: "" },
    validateOnMount: true,
    validationSchema: Yup.object({
      identifier: Yup.string()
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
      password: Yup.string().required("Required"),
    }),
    onSubmit: async (values, { setSubmitting }) => {
      setError("");
      try {
        const result = await signIn({
          identifier: String(values.identifier || "").trim(),
          password: values.password,
        });
        localStorage.setItem("token", result.token);
        const user = result.user || (await getCurrentUser());
        dispatch(login({ user, token: result.token }));
        navigate(homePathForRole(user?.role));
      } catch (err) {
        setError(err?.response?.data?.message || "Could not sign in.");
      } finally {
        setSubmitting(false);
      }
    },
  });

  if (loggedIn) {
    return <Navigate to={homePath} replace />;
  }

  return (
    <AuthShell
      title="Sign in"
      subtitle="Use your username or mobile number to continue."
    >
      {notice && !error ? (
        <Alert severity="success" className="mb-4">
          {notice}
        </Alert>
      ) : null}

      {error ? (
        <Alert severity="error" className="mb-4">
          {error}
        </Alert>
      ) : null}

      <form onSubmit={formik.handleSubmit} className="flex flex-col gap-1">
        <CustomInput
          label="Username / Mobile Number"
          name="identifier"
          type="text"
          autoComplete="username"
          placeholder="Enter username or mobile number"
          value={formik.values.identifier}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          error={formik.touched.identifier && formik.errors.identifier}
          helperText={formik.touched.identifier && formik.errors.identifier}
        />
        <CustomInput
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={formik.values.password}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          error={formik.touched.password && formik.errors.password}
          helperText={formik.touched.password && formik.errors.password}
        />

        <div className="mb-3 flex justify-end">
          <Link
            to="/forgot-password"
            className="text-sm font-medium text-primary hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <Button
          type="submit"
          fullWidth
          disabled={!formik.isValid}
          loading={formik.isSubmitting}
        >
          Sign in
        </Button>
      </form>
    </AuthShell>
  );
};

export default Login;
