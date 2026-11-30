import { useCallback, useEffect, useState } from "react";
import { useFormik } from "formik";
import * as Yup from "yup";
import AddIcon from "@mui/icons-material/Add";
import { PageShell } from "../../Component/layout";
import {
  Button,
  CustomInput,
  CustomSelect,
  DataTable,
  FormModal,
  PageHeader,
  SearchToolbar,
} from "../../Component/UI";
import { uploadImage } from "../../util/imageApi";
import { addPlayer, listPlayers } from "../../util/playerApi";

const emptyForm = {
  firstName: "",
  lastName: "",
  mobile: "",
  dateOfBirth: "",
  familyId: "",
  yskNo: "",
  tShirtSize: "M",
  photoFile: null,
  aadharFile: null,
  gender: "",
  region: "",
  council: "",
};

const Players = () => {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");

  const loadPlayers = useCallback(async (search = "") => {
    setLoading(true);
    setError("");
    try {
      const res = await listPlayers({
        q: search || undefined,
        limit: 100,
      });
      setRows(res.data || []);
      setTotal(res.total || 0);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load players.");
      setRows([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPlayers();
  }, [loadPlayers]);

  const formik = useFormik({
    initialValues: emptyForm,
    validationSchema: Yup.object({
      firstName: Yup.string().required("Required"),
      lastName: Yup.string().required("Required"),
      mobile: Yup.string()
        .matches(/^(\+\d{1,3}[- ]?)?\d{10}$/, "Enter a valid mobile number")
        .required("Required"),
      dateOfBirth: Yup.string().required("Required"),
      familyId: Yup.string().required("Required"),
      yskNo: Yup.string().required("Required"),
      tShirtSize: Yup.string().required("Required"),
      gender: Yup.string().required("Required"),
      region: Yup.string().required("Required"),
      council: Yup.string().required("Required"),
    }),
    onSubmit: async (values, { resetForm, setSubmitting }) => {
      setError("");
      try {
        let photo = { url: "", name: "", awsId: "" };
        let aadharCard = { url: "", name: "", awsId: "" };

        if (values.photoFile) {
          const uploaded = await uploadImage(values.photoFile, {
            folder: "spandan_images",
            filename: `${values.firstName}_${values.lastName}_photo`,
          });
          photo = uploaded.data;
        }

        if (values.aadharFile) {
          const uploaded = await uploadImage(values.aadharFile, {
            folder: "aadhar_docs",
            filename: `${values.firstName}_${values.lastName}_aadhar`,
          });
          aadharCard = uploaded.data;
        }

        await addPlayer({
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
          mobile: values.mobile.trim(),
          dateOfBirth: values.dateOfBirth,
          familyId: values.familyId.trim(),
          yskNo: values.yskNo.trim(),
          tShirtSize: values.tShirtSize,
          gender: values.gender,
          region: values.region.trim(),
          council: values.council.trim(),
          photo,
          aadharCard,
        });

        resetForm({ values: emptyForm });
        setOpen(false);
        await loadPlayers(q);
      } catch (err) {
        setError(err.response?.data?.message || "Could not save player.");
      } finally {
        setSubmitting(false);
      }
    },
  });

  const columns = [
    {
      key: "name",
      label: "Name",
      render: (row) => (
        <span className="font-semibold text-primary">
          {row.firstName} {row.lastName}
        </span>
      ),
    },
    { key: "mobile", label: "Mobile" },
    { key: "dateOfBirth", label: "DOB" },
    { key: "familyId", label: "Family ID" },
    { key: "yskNo", label: "YSK No" },
    { key: "tShirtSize", label: "T-shirt" },
    {
      key: "gender",
      label: "Gender",
      render: (row) => <span className="capitalize">{row.gender}</span>,
    },
    { key: "region", label: "Region" },
    { key: "council", label: "Council" },
  ];

  return (
    <PageShell>
      <PageHeader
        title="Players"
        description={`${total} total players`}
        actions={
          <Button
            icon={<AddIcon fontSize="small" />}
            onClick={() => {
              formik.resetForm({ values: emptyForm });
              setError("");
              setOpen(true);
            }}
          >
            Add player
          </Button>
        }
      />

      <SearchToolbar
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onApply={() => loadPlayers(q)}
        onReset={() => {
          setQ("");
          loadPlayers("");
        }}
      />

      {error && !open ? (
        <p className="mb-3 text-sm text-red-600">{error}</p>
      ) : null}

      <DataTable
        columns={columns}
        rows={rows}
        emptyText={loading ? "Loading players..." : "No players found."}
      />

      <FormModal
        open={open}
        onClose={() => setOpen(false)}
        title="Add player"
        maxWidth="720px"
      >
        <form onSubmit={formik.handleSubmit} className="flex flex-col gap-3">
          {error ? <p className="text-sm text-red-600">{error}</p> : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <CustomInput
              label="First name"
              name="firstName"
              value={formik.values.firstName}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.firstName && formik.errors.firstName}
              helperText={formik.touched.firstName && formik.errors.firstName}
              required
            />
            <CustomInput
              label="Last name"
              name="lastName"
              value={formik.values.lastName}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.lastName && formik.errors.lastName}
              helperText={formik.touched.lastName && formik.errors.lastName}
              required
            />
            <CustomInput
              label="Mobile number"
              name="mobile"
              value={formik.values.mobile}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.mobile && formik.errors.mobile}
              helperText={formik.touched.mobile && formik.errors.mobile}
              required
            />
            <CustomInput
              label="Date of birth"
              name="dateOfBirth"
              type="date"
              value={formik.values.dateOfBirth}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.dateOfBirth && formik.errors.dateOfBirth}
              helperText={
                formik.touched.dateOfBirth && formik.errors.dateOfBirth
              }
              required
            />
            <CustomInput
              label="Family ID"
              name="familyId"
              value={formik.values.familyId}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.familyId && formik.errors.familyId}
              helperText={formik.touched.familyId && formik.errors.familyId}
              required
            />
            <CustomInput
              label="YSK No"
              name="yskNo"
              value={formik.values.yskNo}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.yskNo && formik.errors.yskNo}
              helperText={formik.touched.yskNo && formik.errors.yskNo}
              required
            />
            <CustomSelect
              label="T-shirt size"
              name="tShirtSize"
              value={formik.values.tShirtSize}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.tShirtSize && formik.errors.tShirtSize}
              helperText={formik.touched.tShirtSize && formik.errors.tShirtSize}
              options={["XS", "S", "M", "L", "XL", "XXL"].map((size) => ({
                value: size,
                label: size,
              }))}
              required
            />
            <CustomSelect
              label="Gender"
              name="gender"
              value={formik.values.gender}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.gender && formik.errors.gender}
              helperText={formik.touched.gender && formik.errors.gender}
              options={[
                { value: "male", label: "Male" },
                { value: "female", label: "Female" },
                { value: "other", label: "Other" },
              ]}
              required
            />
            <CustomInput
              label="Region"
              name="region"
              value={formik.values.region}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.region && formik.errors.region}
              helperText={formik.touched.region && formik.errors.region}
              required
            />
            <CustomInput
              label="Council"
              name="council"
              value={formik.values.council}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.council && formik.errors.council}
              helperText={formik.touched.council && formik.errors.council}
              required
            />
            <CustomInput
              label="Photo"
              name="photoFile"
              type="file"
              value={formik.values.photoFile?.name || ""}
              onChange={(e) =>
                formik.setFieldValue("photoFile", e.target.files?.[0] || null)
              }
            />
            <CustomInput
              label="Aadhar card"
              name="aadharFile"
              type="file"
              value={formik.values.aadharFile?.name || ""}
              onChange={(e) =>
                formik.setFieldValue("aadharFile", e.target.files?.[0] || null)
              }
            />
          </div>

          <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={formik.isSubmitting}>
              Save player
            </Button>
          </div>
        </form>
      </FormModal>
    </PageShell>
  );
};

export default Players;
