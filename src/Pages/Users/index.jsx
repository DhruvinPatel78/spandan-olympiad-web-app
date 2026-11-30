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
import { addUser, listUsers } from "../../util/userApi";

const emptyForm = {
  firstName: "",
  lastName: "",
  mobile: "",
  city: "",
  userType: "manager",
  password: "",
};

const Users = () => {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");

  const loadUsers = useCallback(async (search = "") => {
    setLoading(true);
    setError("");
    try {
      const res = await listUsers({
        staffOnly: true,
        q: search || undefined,
        limit: 100,
      });
      setRows(res.data || []);
      setTotal(res.total || 0);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load users.");
      setRows([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const formik = useFormik({
    initialValues: emptyForm,
    validationSchema: Yup.object({
      firstName: Yup.string().required("Required"),
      lastName: Yup.string().required("Required"),
      mobile: Yup.string()
        .matches(/^(\+\d{1,3}[- ]?)?\d{10}$/, "Enter a valid mobile number")
        .required("Required"),
      city: Yup.string().required("Required"),
      userType: Yup.string()
        .oneOf(["admin", "manager"])
        .required("Required"),
      password: Yup.string().min(6, "Min 6 characters").required("Required"),
    }),
    onSubmit: async (values, { setSubmitting, resetForm }) => {
      setError("");
      try {
        await addUser({
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
          mobile: values.mobile.trim(),
          city: values.city.trim(),
          userType: values.userType,
          password: values.password,
        });
        resetForm({ values: emptyForm });
        setOpen(false);
        await loadUsers(q);
      } catch (err) {
        setError(err.response?.data?.message || "Could not save user.");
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
          {row.firstName || row.name} {row.lastName || ""}
        </span>
      ),
    },
    {
      key: "mobile",
      label: "Mobile",
      render: (row) => row.mobile || row.phone || "—",
    },
    { key: "city", label: "City" },
    {
      key: "userType",
      label: "User type",
      render: (row) => (
        <span className="capitalize">{row.userType || row.role}</span>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => (row.active === false ? "Inactive" : "Active"),
    },
  ];

  return (
    <PageShell>
      <PageHeader
        title="Users"
        description={`${total} total users`}
        actions={
          <Button
            icon={<AddIcon fontSize="small" />}
            onClick={() => {
              formik.resetForm({ values: emptyForm });
              setError("");
              setOpen(true);
            }}
          >
            Add user
          </Button>
        }
      />

      <SearchToolbar
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onApply={() => loadUsers(q)}
        onReset={() => {
          setQ("");
          loadUsers("");
        }}
      />

      {error && !open ? (
        <p className="mb-3 text-sm text-red-600">{error}</p>
      ) : null}

      <DataTable
        columns={columns}
        rows={rows}
        emptyText={loading ? "Loading users..." : "No users found."}
      />

      <FormModal
        open={open}
        onClose={() => setOpen(false)}
        title="Add user"
        maxWidth="520px"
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
          </div>
          <CustomInput
            label="Mobile"
            name="mobile"
            value={formik.values.mobile}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={formik.touched.mobile && formik.errors.mobile}
            helperText={formik.touched.mobile && formik.errors.mobile}
            required
          />
          <CustomInput
            label="City"
            name="city"
            value={formik.values.city}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={formik.touched.city && formik.errors.city}
            helperText={formik.touched.city && formik.errors.city}
            required
          />
          <CustomSelect
            label="User type"
            name="userType"
            value={formik.values.userType}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={formik.touched.userType && formik.errors.userType}
            helperText={formik.touched.userType && formik.errors.userType}
            options={[
              { value: "admin", label: "Admin" },
              { value: "manager", label: "Manager" },
            ]}
            required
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
            required
          />
          <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={formik.isSubmitting}>
              Save user
            </Button>
          </div>
        </form>
      </FormModal>
    </PageShell>
  );
};

export default Users;
