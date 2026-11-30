import { Link, Navigate, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { useFormik } from "formik";
import * as Yup from "yup";
import { Alert } from "@mui/material";
import { useState } from "react";
import CustomInput from "../../Component/Common/customInput";
import { AuthShell, Button } from "../../Component/UI";
import { signIn, getCurrentUser } from "../../util/authApi";
import { login } from "../../store/authSlice";

const Login = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loggedIn } = useSelector((state) => state.auth);
  const [error, setError] = useState("");

  const formik = useFormik({
    initialValues: { email: "", password: "" },
    validationSchema: Yup.object({
      email: Yup.string()
        .required("Required")
        .test(
          "user-id-or-mobile",
          "Enter a valid user ID, email, or mobile number.",
          (value) => {
            if (!value) return false;
            const emailRegex = /^[\w-.]+@([\w-]+\.)+[\w-]{2,4}$/;
            const phoneRegex = /^(\+\d{1,3}[- ]?)?\d{10}$/;
            const userIdRegex = /^[a-zA-Z0-9._@-]{3,}$/;
            return (
              emailRegex.test(value) ||
              phoneRegex.test(value) ||
              userIdRegex.test(value)
            );
          },
        ),
      password: Yup.string().required("Required"),
    }),
    onSubmit: async (values, { setSubmitting }) => {
      setError("");
      try {
        const result = await signIn(values);
        localStorage.setItem("token", result.token);
        const user = result.user || (await getCurrentUser());
        dispatch(login({ user, token: result.token }));
        navigate("/dashboard");
      } catch (err) {
        setError(err?.response?.data?.message || "Could not sign in.");
      } finally {
        setSubmitting(false);
      }
    },
  });

  if (loggedIn) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <AuthShell
      title="Sign in"
      subtitle="Use your user ID or mobile number to continue."
    >
      {error ? (
        <Alert severity="error" className="mb-4">
          {error}
        </Alert>
      ) : null}

      <form onSubmit={formik.handleSubmit} className="flex flex-col gap-1">
        <CustomInput
          label="User ID / Mobile Number"
          name="email"
          type="text"
          placeholder="Enter user ID or mobile number"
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

        <Button type="submit" fullWidth loading={formik.isSubmitting}>
          Sign in
        </Button>
      </form>
    </AuthShell>
  );
};

export default Login;
