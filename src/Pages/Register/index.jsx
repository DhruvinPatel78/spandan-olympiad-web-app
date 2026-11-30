import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { useFormik } from "formik";
import * as Yup from "yup";
import {
  Alert,
  Button,
  CircularProgress,
  MenuItem,
  Paper,
  TextField,
} from "@mui/material";
import PageShell from "../../Component/Common/PageShell";
import CustomInput from "../../Component/Common/customInput";
import { getOlympiadPublic } from "../../util/olympiadApi";
import { submitRegistration } from "../../util/registrationApi";

const Register = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { loggedIn, user } = useSelector((state) => state.auth);
  const [olympiad, setOlympiad] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    getOlympiadPublic(slug)
      .then(setOlympiad)
      .catch(() => setOlympiad(null))
      .finally(() => setLoading(false));
  }, [slug]);

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      studentName: user?.name || "",
      email: user?.email || "",
      parentName: "",
      parentPhone: user?.phone || "",
      grade: "",
      schoolName: "",
      gender: "",
      city: "",
      state: "",
      address: "",
      notes: "",
    },
    validationSchema: Yup.object({
      studentName: Yup.string().required("Required"),
      email: Yup.string().email("Invalid email").required("Required"),
      parentPhone: Yup.string().required("Required"),
      grade: Yup.string().required("Required"),
      schoolName: Yup.string().required("Required"),
    }),
    onSubmit: async (values, { setSubmitting }) => {
      if (!loggedIn) {
        navigate("/login");
        return;
      }
      setError("");
      try {
        const result = await submitRegistration({
          ...values,
          olympiadId: olympiad.id,
        });
        setSuccess(result);
      } catch (err) {
        setError(err?.response?.data?.message || "Registration failed.");
      } finally {
        setSubmitting(false);
      }
    },
  });

  if (loading) {
    return (
      <PageShell>
        <div className="flex justify-center py-20">
          <CircularProgress />
        </div>
      </PageShell>
    );
  }

  if (!olympiad) {
    return (
      <PageShell>
        <Alert severity="warning">Olympiad not found or not published.</Alert>
      </PageShell>
    );
  }

  if (success) {
    return (
      <PageShell>
        <Paper
          className="mx-auto max-w-lg p-8 text-center"
          elevation={0}
          sx={{ border: "1px solid var(--sp-border)" }}
        >
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[var(--sp-teal)]">
            Registration received
          </p>
          <h1 className="sp-display mb-3 text-3xl text-[var(--sp-navy)]">
            You&apos;re almost set
          </h1>
          <p className="mb-6 text-[var(--sp-muted)]">
            Keep this code for future reference. Status starts as pending until
            admin confirmation.
          </p>
          <div className="mb-6 rounded-xl bg-[var(--sp-mist)] px-4 py-5">
            <p className="text-sm text-[var(--sp-muted)]">Registration code</p>
            <p className="sp-display text-2xl text-[var(--sp-navy)]">
              {success.registrationCode}
            </p>
          </div>
          <Button variant="contained" onClick={() => navigate("/dashboard")}>
            Go to dashboard
          </Button>
        </Paper>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <div className="mb-8 max-w-2xl">
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[var(--sp-teal)]">
          {olympiad.category}
        </p>
        <h1 className="sp-display text-3xl text-[var(--sp-navy)]">{olympiad.title}</h1>
        <p className="mt-2 text-[var(--sp-muted)]">{olympiad.description}</p>
      </div>

      {!loggedIn ? (
        <Alert severity="info" className="mb-4">
          Please{" "}
          <button
            type="button"
            className="font-semibold underline"
            onClick={() => navigate("/login")}
          >
            sign in
          </button>{" "}
          before submitting registration.
        </Alert>
      ) : null}

      {error ? (
        <Alert severity="error" className="mb-4">
          {error}
        </Alert>
      ) : null}

      <Paper
        className="max-w-3xl p-6 sm:p-8"
        elevation={0}
        sx={{ border: "1px solid var(--sp-border)" }}
      >
        <form onSubmit={formik.handleSubmit} className="grid gap-1 sm:grid-cols-2">
          <CustomInput
            label="Student name"
            name="studentName"
            value={formik.values.studentName}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={formik.touched.studentName && formik.errors.studentName}
            helperText={formik.touched.studentName && formik.errors.studentName}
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
            label="Parent / guardian name"
            name="parentName"
            value={formik.values.parentName}
            onChange={formik.handleChange}
          />
          <CustomInput
            label="Parent phone"
            name="parentPhone"
            value={formik.values.parentPhone}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={formik.touched.parentPhone && formik.errors.parentPhone}
            helperText={formik.touched.parentPhone && formik.errors.parentPhone}
          />
          <CustomInput
            label="Grade / class"
            name="grade"
            value={formik.values.grade}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={formik.touched.grade && formik.errors.grade}
            helperText={formik.touched.grade && formik.errors.grade}
          />
          <CustomInput
            label="School name"
            name="schoolName"
            value={formik.values.schoolName}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={formik.touched.schoolName && formik.errors.schoolName}
            helperText={formik.touched.schoolName && formik.errors.schoolName}
          />
          <TextField
            select
            label="Gender"
            name="gender"
            value={formik.values.gender}
            onChange={formik.handleChange}
            helperText=" "
          >
            <MenuItem value="">Prefer not to say</MenuItem>
            <MenuItem value="male">Male</MenuItem>
            <MenuItem value="female">Female</MenuItem>
            <MenuItem value="other">Other</MenuItem>
          </TextField>
          <CustomInput
            label="City"
            name="city"
            value={formik.values.city}
            onChange={formik.handleChange}
          />
          <CustomInput
            label="State"
            name="state"
            value={formik.values.state}
            onChange={formik.handleChange}
          />
          <div className="sm:col-span-2">
            <CustomInput
              label="Address"
              name="address"
              value={formik.values.address}
              onChange={formik.handleChange}
              multiline
            />
          </div>
          <div className="sm:col-span-2">
            <Button
              type="submit"
              variant="contained"
              color="secondary"
              disabled={formik.isSubmitting || !loggedIn}
            >
              {formik.isSubmitting ? "Submitting…" : "Submit registration"}
            </Button>
          </div>
        </form>
      </Paper>
    </PageShell>
  );
};

export default Register;
