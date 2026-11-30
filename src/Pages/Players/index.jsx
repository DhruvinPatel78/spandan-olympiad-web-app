import { useMemo, useState } from "react";
import { useFormik } from "formik";
import * as Yup from "yup";
import {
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

const dummyPlayers = [
  {
    id: 1,
    firstName: "Aarav",
    lastName: "Patel",
    mobile: "9876543210",
    dateOfBirth: "2005-04-12",
    familyId: "FAM-1001",
    yskNo: "YSK-221",
    tShirtSize: "M",
    gender: "male",
    region: "North",
    council: "Ahmedabad",
  },
  {
    id: 2,
    firstName: "Diya",
    lastName: "Shah",
    mobile: "9988776655",
    dateOfBirth: "2006-08-21",
    familyId: "FAM-1002",
    yskNo: "YSK-334",
    tShirtSize: "S",
    gender: "female",
    region: "South",
    council: "Surat",
  },
];

const emptyForm = {
  firstName: "",
  lastName: "",
  mobile: "",
  dateOfBirth: "",
  familyId: "",
  yskNo: "",
  tShirtSize: "M",
  photo: "",
  aadharCard: "",
  gender: "",
  region: "",
  council: "",
};

const Players = () => {
  const [rows, setRows] = useState(dummyPlayers);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) =>
      [
        row.firstName,
        row.lastName,
        row.mobile,
        row.familyId,
        row.yskNo,
        row.region,
        row.council,
      ]
        .join(" ")
        .toLowerCase()
        .includes(term),
    );
  }, [q, rows]);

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
    onSubmit: (values, { resetForm, setSubmitting }) => {
      setRows((prev) => [
        {
          id: Date.now(),
          ...values,
          photo: values.photo || "",
          aadharCard: values.aadharCard || "",
        },
        ...prev,
      ]);
      resetForm({ values: emptyForm });
      setOpen(false);
      setSubmitting(false);
    },
  });

  return (
    <PageShell>
      <PageHeader
        title="Players"
        description={`${filtered.length} total players`}
        actions={
          <Button
            icon={<AddIcon fontSize="small" />}
            onClick={() => {
              formik.resetForm({ values: emptyForm });
              setOpen(true);
            }}
          >
            Add player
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
            onSubmit={() => {}}
            onReset={() => setQ("")}
            showReset
          />
        </div>
      </Card>

      <Card padded={false} className="overflow-auto">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Mobile</TableCell>
              <TableCell>DOB</TableCell>
              <TableCell>Family ID</TableCell>
              <TableCell>YSK No</TableCell>
              <TableCell>T-shirt</TableCell>
              <TableCell>Gender</TableCell>
              <TableCell>Region</TableCell>
              <TableCell>Council</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} align="center">
                  <span className="py-8 text-ink-muted">No players found.</span>
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((row) => (
                <TableRow key={row.id} hover>
                  <TableCell className="font-semibold text-primary">
                    {row.firstName} {row.lastName}
                  </TableCell>
                  <TableCell>{row.mobile}</TableCell>
                  <TableCell>{row.dateOfBirth}</TableCell>
                  <TableCell>{row.familyId}</TableCell>
                  <TableCell>{row.yskNo}</TableCell>
                  <TableCell>{row.tShirtSize}</TableCell>
                  <TableCell className="capitalize">{row.gender}</TableCell>
                  <TableCell>{row.region}</TableCell>
                  <TableCell>{row.council}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      <FormModal
        open={open}
        onClose={() => setOpen(false)}
        title="Add player"
        maxWidth="720px"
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
              helperText={formik.touched.dateOfBirth && formik.errors.dateOfBirth}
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
            <TextField
              select
              label="T-shirt size"
              name="tShirtSize"
              value={formik.values.tShirtSize}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.tShirtSize && Boolean(formik.errors.tShirtSize)}
              helperText={
                (formik.touched.tShirtSize && formik.errors.tShirtSize) || " "
              }
              required
            >
              {["XS", "S", "M", "L", "XL", "XXL"].map((size) => (
                <MenuItem key={size} value={size}>
                  {size}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Gender"
              name="gender"
              value={formik.values.gender}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.gender && Boolean(formik.errors.gender)}
              helperText={(formik.touched.gender && formik.errors.gender) || " "}
              required
            >
              <MenuItem value="male">Male</MenuItem>
              <MenuItem value="female">Female</MenuItem>
              <MenuItem value="other">Other</MenuItem>
            </TextField>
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
              name="photo"
              type="file"
              value={formik.values.photo}
              onChange={(e) =>
                formik.setFieldValue("photo", e.target.files?.[0]?.name || "")
              }
              helperText=" "
            />
            <CustomInput
              label="Aadhar card"
              name="aadharCard"
              type="file"
              value={formik.values.aadharCard}
              onChange={(e) =>
                formik.setFieldValue(
                  "aadharCard",
                  e.target.files?.[0]?.name || "",
                )
              }
              helperText=" "
            />
          </div>

          <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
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
