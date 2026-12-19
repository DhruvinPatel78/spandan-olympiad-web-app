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
  addTravelLocation,
  deleteTravelLocations,
  listTravelLocations,
  updateTravelLocation,
} from "../../util/travelLocationApi";

const emptyForm = {
  locationName: "",
};

export default function TravelLocationsModal({
  open,
  onClose,
  isAdmin = false,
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
      const res = await listTravelLocations({ limit: 100 });
      setRows(res.data || []);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load locations.");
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
    setError("");
    formik.resetForm({ values: emptyForm });
  };

  const formik = useFormik({
    initialValues: emptyForm,
    enableReinitialize: true,
    validationSchema: Yup.object({
      locationName: Yup.string().trim().required("Required"),
    }),
    onSubmit: async (values, { setSubmitting }) => {
      setError("");
      const payload = { locationName: values.locationName.trim() };
      try {
        if (editingRow?.id) {
          await updateTravelLocation(editingRow.id, payload);
        } else {
          await addTravelLocation(payload);
        }
        closeForm();
        await loadLocations();
        onChanged?.();
      } catch (err) {
        setError(err.response?.data?.message || "Could not save location.");
      } finally {
        setSubmitting(false);
      }
    },
  });

  const openCreate = () => {
    setEditingRow(null);
    setError("");
    formik.resetForm({ values: emptyForm });
    setFormOpen(true);
  };

  const openEdit = (row) => {
    setEditingRow(row);
    setError("");
    formik.resetForm({
      values: {
        locationName: row.locationName || "",
      },
    });
    setFormOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteTarget?.id) return;
    try {
      await deleteTravelLocations([deleteTarget.id]);
      setDeleteTarget(null);
      await loadLocations();
      onChanged?.();
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete location.");
      setDeleteTarget(null);
    }
  };

  return (
    <>
      <FormModal
        open={open}
        onClose={onClose}
        title="Locations"
        maxWidth="720px"
        fullScreenOnMobile
        contentClassName="flex flex-col !overflow-hidden"
      >
        <div className="flex h-full min-h-0 flex-col gap-3">
          <div className="flex shrink-0 items-center justify-between gap-2">
            <p className="text-sm text-ink-muted">
              {loading
                ? "Loading..."
                : `${rows.length} location${rows.length === 1 ? "" : "s"}`}
            </p>
            {isAdmin ? (
              <Button
                type="button"
                icon={<AddIcon fontSize="small" />}
                onClick={openCreate}
              >
                Add location
              </Button>
            ) : null}
          </div>

          {error && !formOpen ? (
            <p className="shrink-0 text-sm text-error">{error}</p>
          ) : null}

          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden">
            {rows.length === 0 ? (
              <p className="py-10 text-center text-sm text-ink-muted">
                {loading ? "Loading locations..." : "No locations yet."}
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
                        <p className="font-semibold text-ink">
                          {row.locationName}
                        </p>
                      </div>
                      {isAdmin ? (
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
        title={editingRow ? "Edit location" : "Add location"}
        maxWidth="520px"
        fullScreenOnMobile
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={closeForm}
              disabled={formik.isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="travel-location-form"
              loading={formik.isSubmitting}
            >
              {editingRow ? "Update location" : "Save location"}
            </Button>
          </>
        }
      >
        <form
          id="travel-location-form"
          onSubmit={formik.handleSubmit}
          className="flex flex-col gap-3"
        >
          {error ? <p className="text-sm text-error">{error}</p> : null}
          <CustomInput
            label="Location name"
            name="locationName"
            value={formik.values.locationName}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={formik.touched.locationName && formik.errors.locationName}
            helperText={
              formik.touched.locationName && formik.errors.locationName
            }
            required
          />
        </form>
      </FormModal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete location?"
        description={getDeleteDescription(deleteTarget?.locationName)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </>
  );
}
