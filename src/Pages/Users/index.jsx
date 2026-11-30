import { useEffect, useState } from "react";
import { useFormik } from "formik";
import * as Yup from "yup";
import {
  Alert,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import PageShell from "../../Component/Common/PageShell";
import CustomInput from "../../Component/Common/customInput";
import {
  Button,
  Card,
  FilterActions,
  FormModal,
  PageHeader,
} from "../../Component/UI";
import { createUser, getUserList } from "../../util/userApi";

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
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");

  const load = async (search = q) => {
    setError("");
    try {
      const result = await getUserList({
        page: 1,
        limit: 100,
        q: search || undefined,
      });
      setRows(result?.data || []);
      setTotal(result?.total || 0);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not load users.");
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
      setSuccess("");
      try {
        await createUser({
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
          mobile: values.mobile.trim(),
          city: values.city.trim(),
          userType: values.userType,
          password: values.password,
        });
        setOpen(false);
        resetForm({ values: emptyForm });
        setSuccess("User added successfully.");
        await load();
      } catch (err) {
        setError(err?.response?.data?.message || "Could not add user.");
      } finally {
        setSubmitting(false);
      }
    },
  });

  const openCreate = () => {
    setError("");
    setSuccess("");
    formik.resetForm({ values: emptyForm });
    setOpen(true);
  };

  return (
    <PageShell>
      <PageHeader
        title="Users"
        description={`${total} total users`}
        actions={
          <Button icon={<AddIcon fontSize="small" />} onClick={openCreate}>
            Add user
          </Button>
        }
      />

      <Card padded className="mb-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-end">
          <TextField
            size="small"
            label="Search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            fullWidth
            className="md:max-w-sm"
          />
          <FilterActions
            onSubmit={() => load(q)}
            onReset={() => {
              setQ("");
              load("");
            }}
            showReset
          />
        </div>
      </Card>

      {error ? (
        <Alert severity="error" className="mb-4">
          {error}
        </Alert>
      ) : null}
      {success ? (
        <Alert severity="success" className="mb-4">
          {success}
        </Alert>
      ) : null}

      <Card padded={false} className="overflow-auto">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Mobile</TableCell>
              <TableCell>City</TableCell>
              <TableCell>User type</TableCell>
              <TableCell>Status</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} align="center">
                  <span className="py-8 text-ink-muted">No users found.</span>
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id} hover>
                  <TableCell>
                    <div className="font-semibold text-primary">
                      {row.firstName || row.lastName
                        ? `${row.firstName || ""} ${row.lastName || ""}`.trim()
                        : row.name || "—"}
                    </div>
                    {row.email ? (
                      <div className="text-xs text-ink-muted">{row.email}</div>
                    ) : null}
                  </TableCell>
                  <TableCell>{row.mobile || row.phone || "—"}</TableCell>
                  <TableCell>{row.city || "—"}</TableCell>
                  <TableCell className="capitalize">
                    {row.userType || row.role || "—"}
                  </TableCell>
                  <TableCell>
                    {row.active === false ? "Inactive" : "Active"}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      <FormModal
        open={open}
        onClose={() => setOpen(false)}
        title="Add user"
        maxWidth="520px"
      >
        <form onSubmit={formik.handleSubmit} className="flex flex-col gap-1">
          <div className="grid gap-1 sm:grid-cols-2">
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
          <TextField
            select
            label="User type"
            name="userType"
            value={formik.values.userType}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={formik.touched.userType && Boolean(formik.errors.userType)}
            helperText={
              (formik.touched.userType && formik.errors.userType) || " "
            }
            required
          >
            <MenuItem value="admin">Admin</MenuItem>
            <MenuItem value="manager">Manager</MenuItem>
          </TextField>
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
          <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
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
