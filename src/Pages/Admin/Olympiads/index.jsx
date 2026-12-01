import { useEffect, useState } from "react";
import { useFormik } from "formik";
import * as Yup from "yup";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
} from "@mui/material";
import PageShell from "../../../Component/Common/PageShell";
import CustomInput from "../../../Component/Common/customInput";
import {
  addOlympiad,
  getOlympiadList,
  updateOlympiad,
} from "../../../util/olympiadApi";

const emptyForm = {
  title: "",
  slug: "",
  description: "",
  category: "general",
  gradeFrom: 1,
  gradeTo: 12,
  registrationFee: 0,
  examDate: "",
  registrationClosesAt: "",
  venue: "",
  maxSeats: 0,
};

const AdminOlympiads = () => {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const load = async () => {
    try {
      const result = await getOlympiadList({ limit: 100 });
      setRows(result?.data || []);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not load olympiads.");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const formik = useFormik({
    enableReinitialize: true,
    validateOnMount: true,
    initialValues: emptyForm,
    validationSchema: Yup.object({
      title: Yup.string().required("Required"),
    }),
    onSubmit: async (values, { setSubmitting, resetForm }) => {
      setError("");
      try {
        const payload = {
          ...values,
          gradeFrom: Number(values.gradeFrom) || 1,
          gradeTo: Number(values.gradeTo) || 12,
          registrationFee: Number(values.registrationFee) || 0,
          maxSeats: Number(values.maxSeats) || 0,
          examDate: values.examDate || null,
          registrationClosesAt: values.registrationClosesAt || null,
        };
        if (editingId) {
          await updateOlympiad(editingId, payload);
        } else {
          await addOlympiad(payload);
        }
        setOpen(false);
        setEditingId(null);
        resetForm({ values: emptyForm });
        await load();
      } catch (err) {
        setError(err?.response?.data?.message || "Save failed.");
      } finally {
        setSubmitting(false);
      }
    },
  });

  const openCreate = () => {
    setEditingId(null);
    formik.resetForm({ values: emptyForm });
    setOpen(true);
  };

  const openEdit = (row) => {
    setEditingId(row.id);
    formik.resetForm({
      values: {
        title: row.title || "",
        slug: row.slug || "",
        description: row.description || "",
        category: row.category || "general",
        gradeFrom: row.gradeFrom ?? 1,
        gradeTo: row.gradeTo ?? 12,
        registrationFee: row.registrationFee ?? 0,
        examDate: row.examDate ? String(row.examDate).slice(0, 10) : "",
        registrationClosesAt: row.registrationClosesAt
          ? String(row.registrationClosesAt).slice(0, 10)
          : "",
        venue: row.venue || "",
        maxSeats: row.maxSeats ?? 0,
      },
    });
    setOpen(true);
  };

  return (
    <PageShell>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="sp-display text-3xl text-ink">Manage olympiads</h1>
          <p className="text-ink-muted">Create and update published events.</p>
        </div>
        <Button variant="contained" onClick={openCreate}>
          Add olympiad
        </Button>
      </div>

      {error ? (
        <Alert severity="error" className="mb-4">
          {error}
        </Alert>
      ) : null}

      <Paper elevation={0} sx={{ border: "1px solid var(--sp-border)", overflow: "auto" }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Title</TableCell>
              <TableCell>Category</TableCell>
              <TableCell>Fee</TableCell>
              <TableCell>Published</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id} hover>
                <TableCell>{row.title}</TableCell>
                <TableCell>{row.category}</TableCell>
                <TableCell>{row.registrationFee}</TableCell>
                <TableCell>{row.isPublished ? "Yes" : "No"}</TableCell>
                <TableCell align="right">
                  <Button size="small" onClick={() => openEdit(row)}>
                    Edit
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>{editingId ? "Edit olympiad" : "Add olympiad"}</DialogTitle>
        <form onSubmit={formik.handleSubmit}>
          <DialogContent className="flex flex-col gap-1">
            <CustomInput
              label="Title"
              name="title"
              value={formik.values.title}
              onChange={formik.handleChange}
              error={formik.touched.title && formik.errors.title}
              helperText={formik.touched.title && formik.errors.title}
            />
            <CustomInput
              label="Slug"
              name="slug"
              value={formik.values.slug}
              onChange={formik.handleChange}
              placeholder="auto from title if empty"
            />
            <CustomInput
              label="Description"
              name="description"
              value={formik.values.description}
              onChange={formik.handleChange}
              multiline
            />
            <TextField
              select
              label="Category"
              name="category"
              value={formik.values.category}
              onChange={formik.handleChange}
              helperText=" "
            >
              {["math", "science", "english", "general", "other"].map((c) => (
                <MenuItem key={c} value={c}>
                  {c}
                </MenuItem>
              ))}
            </TextField>
            <div className="grid grid-cols-2 gap-2">
              <CustomInput
                label="Grade from"
                name="gradeFrom"
                type="number"
                value={formik.values.gradeFrom}
                onChange={formik.handleChange}
              />
              <CustomInput
                label="Grade to"
                name="gradeTo"
                type="number"
                value={formik.values.gradeTo}
                onChange={formik.handleChange}
              />
            </div>
            <CustomInput
              label="Registration fee"
              name="registrationFee"
              type="number"
              value={formik.values.registrationFee}
              onChange={formik.handleChange}
            />
            <CustomInput
              label="Exam date"
              name="examDate"
              type="date"
              value={formik.values.examDate}
              onChange={formik.handleChange}
            />
            <CustomInput
              label="Registration closes"
              name="registrationClosesAt"
              type="date"
              value={formik.values.registrationClosesAt}
              onChange={formik.handleChange}
            />
            <CustomInput
              label="Venue"
              name="venue"
              value={formik.values.venue}
              onChange={formik.handleChange}
            />
            <CustomInput
              label="Max seats (0 = unlimited)"
              name="maxSeats"
              type="number"
              value={formik.values.maxSeats}
              onChange={formik.handleChange}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              type="submit"
              variant="contained"
              disabled={!formik.isValid || formik.isSubmitting}
            >
              Save
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </PageShell>
  );
};

export default AdminOlympiads;
