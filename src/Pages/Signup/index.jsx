import { Link, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { useFormik } from "formik";
import * as Yup from "yup";
import { Alert, Button } from "@mui/material";
import { useState } from "react";
import AuthShell from "../../Component/UI/AuthShell";
import CustomInput from "../../Component/Common/customInput";
import { signUp } from "../../util/authApi";
import { login } from "../../store/authSlice";

const Signup = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [error, setError] = useState("");

  const formik = useFormik({
    initialValues: { name: "", email: "", mobile: "", password: "" },
    validateOnMount: true,
    validationSchema: Yup.object({
      name: Yup.string().required("Required"),
      email: Yup.string().email("Invalid email").required("Required"),
      mobile: Yup.string(),
      password: Yup.string().min(6, "Min 6 characters").required("Required"),
    }),
    onSubmit: async (values, { setSubmitting }) => {
      setError("");
      try {
        const result = await signUp(values);
        dispatch(login({ user: result.user, token: result.token }));
        navigate("/olympiads");
      } catch (err) {
        setError(err?.response?.data?.message || "Could not create account.");
      } finally {
        setSubmitting(false);
      }
    },
  });

  return (
    <AuthShell
      title="Join Spandan"
      subtitle="Create a participant account to register for olympiads."
    >
      {error ? (
        <Alert severity="error" className="mb-4">
          {error}
        </Alert>
      ) : null}
      <form onSubmit={formik.handleSubmit} className="flex flex-col gap-1">
        <CustomInput
          label="Full name"
          name="name"
          value={formik.values.name}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          error={formik.touched.name && formik.errors.name}
          helperText={formik.touched.name && formik.errors.name}
        />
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
          label="Mobile number"
          name="mobile"
          value={formik.values.mobile}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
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
          fullWidth
          disabled={!formik.isValid || formik.isSubmitting}
          sx={{ mt: 1 }}
        >
          {formik.isSubmitting ? "Creating…" : "Create account"}
        </Button>
      </form>
      <p className="mt-5 text-center text-sm text-ink-muted">
        Already registered?{" "}
        <Link to="/login" className="font-semibold text-primary underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
};

export default Signup;
