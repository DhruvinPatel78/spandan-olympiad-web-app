import { useCallback, useEffect, useState } from "react";
import { useFormik } from "formik";
import * as Yup from "yup";
import AddIcon from "@mui/icons-material/Add";
import { FormModal } from "./AppModal";
import Button from "./Button";
import ConfirmModal, { getDeleteDescription } from "./ConfirmModal";
import CustomInput from "./CustomInput";
import TableActions from "./TableActions";
import {
  addMeetingLocation,
  deleteMeetingLocations,
  listMeetingLocations,
  updateMeetingLocation,
} from "../../util/meetingLocationApi";

const emptyForm = {
  name: "",
};

export default function MeetingLocationsModal({
  open,
  onClose,
  canManage = false,
  onChanged,
}) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [editingRow, setEditingRow] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadLocations = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await listMeetingLocations({ limit: 100 });
      setRows(res.data || []);
    } catch (err) {
      setError(
        err.response?.data?.message || "Could not load meeting locations.",
      );
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    loadLocations();
  }, [open, loadLocations]);

  const closeForm = () => {
    setFormOpen(false);
    setEditingRow(null);
    formik.resetForm({ values: emptyForm });
  };

  const formik = useFormik({
    initialValues: emptyForm,
    enableReinitialize: true,
    validationSchema: Yup.object({
      name: Yup.string().required("Required"),
    }),
    onSubmit: async (values, { setSubmitting }) => {
      setError("");
      const payload = { name: values.name.trim() };
      try {
        if (editingRow?.id) {
          await updateMeetingLocation(editingRow.id, payload);
        } else {
          await addMeetingLocation(payload);
        }
        closeForm();
        await loadLocations();
        onChanged?.();
      } catch (err) {
        setError(
          err.response?.data?.message || "Could not save meeting location.",
        );
      } finally {
        setSubmitting(false);
      }
    },
  });

  const openCreate = () => {
    setEditingRow(null);
    formik.resetForm({ values: emptyForm });
    setFormOpen(true);
  };

  const openEdit = (row) => {
    setEditingRow(row);
    formik.resetForm({
      values: {
        name: row.name || "",
      },
    });
    setFormOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteTarget?.id) return;
    try {
      await deleteMeetingLocations([deleteTarget.id]);
      setDeleteTarget(null);
      await loadLocations();
      onChanged?.();
    } catch (err) {
      setError(
        err.response?.data?.message || "Could not delete meeting location.",
      );
      setDeleteTarget(null);
    }
  };

  return (
    <>
      <FormModal
        open={open}
        onClose={onClose}
        title="Meeting locations"
        maxWidth="720px"
        fullScreenOnMobile
        contentClassName="flex flex-col !overflow-hidden"
      >
        <div className="flex h-full min-h-0 flex-col gap-3">
          <div className="flex shrink-0 items-center justify-between gap-2">
            <p className="text-sm text-ink-muted">
              {loading ? "Loading..." : `${rows.length} meeting locations`}
            </p>
            {canManage ? (
              <Button
                type="button"
                icon={<AddIcon fontSize="small" />}
                onClick={openCreate}
              >
                Add meeting location
              </Button>
            ) : null}
          </div>

          {error && !formOpen ? (
            <p className="shrink-0 text-sm text-error">{error}</p>
          ) : null}

          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden">
            {rows.length === 0 ? (
              <p className="py-10 text-center text-sm text-ink-muted">
                {loading
                  ? "Loading meeting locations..."
                  : "No meeting locations yet."}
              </p>
            ) : (
              <div className="space-y-3">
                {rows.map((row) => (
                  <div
                    key={row.id}
                    className="rounded-xl border border-line bg-white p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-ink">{row.name}</p>
                      </div>
                      {canManage ? (
                        <TableActions
                          onEdit={() => openEdit(row)}
                          onDelete={() => setDeleteTarget(row)}
                        />
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </FormModal>

      <FormModal
        open={formOpen}
        onClose={closeForm}
        title={editingRow ? "Edit meeting location" : "Add meeting location"}
        maxWidth="520px"
        fullScreenOnMobile
      >
        <form onSubmit={formik.handleSubmit} className="flex flex-col gap-3">
          {error ? <p className="text-sm text-error">{error}</p> : null}
          <CustomInput
            label="Meeting location name"
            name="name"
            value={formik.values.name}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={formik.touched.name && formik.errors.name}
            helperText={formik.touched.name && formik.errors.name}
            required
          />

          <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              onClick={closeForm}
              disabled={formik.isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" loading={formik.isSubmitting}>
              {editingRow ? "Update location" : "Save location"}
            </Button>
          </div>
        </form>
      </FormModal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete meeting location?"
        description={getDeleteDescription(deleteTarget?.name)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </>
  );
}
