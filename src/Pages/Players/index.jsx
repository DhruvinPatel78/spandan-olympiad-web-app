import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useFormik } from "formik";
import * as Yup from "yup";
import AddIcon from "@mui/icons-material/Add";
import { PageShell } from "../../Component/layout";
import {
  Button,
  ConfirmModal,
  CustomInput,
  CustomSelect,
  DataTable,
  DetailModal,
  FormModal,
  getDeleteDescription,
  PageHeader,
  SearchToolbar,
  TableActions,
} from "../../Component/UI";
import { uploadImage } from "../../util/imageApi";
import {
  addPlayer,
  deletePlayers,
  listPlayers,
  updatePlayer,
} from "../../util/playerApi";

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
  const { user: currentUser } = useSelector((state) => state.auth);
  const isAdmin = String(currentUser?.role || "").toLowerCase() === "admin";
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [editingRow, setEditingRow] = useState(null);
  const [viewRow, setViewRow] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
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

  const closeForm = () => {
    setOpen(false);
    setEditingRow(null);
    setError("");
  };

  const openCreate = () => {
    setEditingRow(null);
    formik.resetForm({ values: emptyForm });
    setError("");
    setOpen(true);
  };

  const openEdit = (row) => {
    if (!isAdmin) return;
    setEditingRow(row);
    formik.resetForm({
      values: {
        firstName: row.firstName || "",
        lastName: row.lastName || "",
        mobile: row.mobile || "",
        dateOfBirth: row.dateOfBirth || "",
        familyId: row.familyId || "",
        yskNo: row.yskNo || "",
        tShirtSize: row.tShirtSize || "M",
        photoFile: null,
        aadharFile: null,
        gender: row.gender || "",
        region: row.region || "",
        council: row.council || "",
      },
    });
    setError("");
    setOpen(true);
  };

  const formik = useFormik({
    initialValues: emptyForm,
    validateOnMount: true,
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
      if (editingRow && !isAdmin) {
        setError("Admin access required.");
        setSubmitting(false);
        return;
      }
      setError("");
      try {
        let photo = editingRow?.photo || { url: "", name: "", awsId: "" };
        let aadharCard = editingRow?.aadharCard || {
          url: "",
          name: "",
          awsId: "",
        };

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

        const payload = {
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
        };

        if (editingRow) {
          await updatePlayer(editingRow.id, payload);
        } else {
          await addPlayer(payload);
        }

        resetForm({ values: emptyForm });
        closeForm();
        await loadPlayers(q);
      } catch (err) {
        setError(err.response?.data?.message || "Could not save player.");
      } finally {
        setSubmitting(false);
      }
    },
  });

  const handleDelete = async () => {
    if (!isAdmin || !deleteTarget?.id) return;
    setError("");
    try {
      await deletePlayers([deleteTarget.id]);
      setDeleteTarget(null);
      await loadPlayers(q);
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete player.");
      setDeleteTarget(null);
    }
  };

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
    {
      key: "action",
      label: "Action",
      align: "right",
      render: (row) => (
        <TableActions
          onView={() => setViewRow(row)}
          onEdit={isAdmin ? () => openEdit(row) : undefined}
          onDelete={isAdmin ? () => setDeleteTarget(row) : undefined}
        />
      ),
    },
  ];

  const deleteName =
    deleteTarget &&
    `${deleteTarget.firstName || ""} ${deleteTarget.lastName || ""}`.trim();

  const viewName = viewRow
    ? `${viewRow.firstName || ""} ${viewRow.lastName || ""}`.trim()
    : "";

  const viewItems = viewRow
    ? [
        { label: "First name", value: viewRow.firstName },
        { label: "Last name", value: viewRow.lastName },
        { label: "Mobile", value: viewRow.mobile },
        { label: "Date of birth", value: viewRow.dateOfBirth },
        { label: "Family ID", value: viewRow.familyId },
        { label: "YSK No", value: viewRow.yskNo },
        { label: "T-shirt size", value: viewRow.tShirtSize },
        { label: "Gender", value: viewRow.gender },
        { label: "Region", value: viewRow.region },
        { label: "Council", value: viewRow.council },
        {
          label: "Photo",
          value: viewRow.photo?.url ? (
            <a
              href={viewRow.photo.url}
              target="_blank"
              rel="noreferrer"
              className="text-primary underline"
            >
              {viewRow.photo.name || "Open photo"}
            </a>
          ) : (
            "—"
          ),
        },
        {
          label: "Aadhar card",
          value: viewRow.aadharCard?.url ? (
            <a
              href={viewRow.aadharCard.url}
              target="_blank"
              rel="noreferrer"
              className="text-primary underline"
            >
              {viewRow.aadharCard.name || "Open aadhar"}
            </a>
          ) : (
            "—"
          ),
        },
      ]
    : [];

  return (
    <PageShell>
      <PageHeader
        title="Players"
        description={`${total} total players`}
        actions={
          <Button icon={<AddIcon fontSize="small" />} onClick={openCreate}>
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
        onClose={closeForm}
        title={editingRow ? "Edit player" : "Add player"}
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
              helperText={
                editingRow?.photo?.name
                  ? `Current: ${editingRow.photo.name}`
                  : ""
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
              helperText={
                editingRow?.aadharCard?.name
                  ? `Current: ${editingRow.aadharCard.name}`
                  : ""
              }
            />
          </div>

          <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={closeForm}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!formik.isValid}
              loading={formik.isSubmitting}
            >
              {editingRow ? "Update player" : "Save player"}
            </Button>
          </div>
        </form>
      </FormModal>

      <DetailModal
        open={Boolean(viewRow)}
        onClose={() => setViewRow(null)}
        title={viewName || "Player details"}
        subtitle={viewRow?.yskNo}
        badge={viewRow?.gender}
        items={viewItems}
        maxWidth="640px"
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete player?"
        description={getDeleteDescription(deleteName)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </PageShell>
  );
};

export default Players;
