import { useCallback, useEffect, useState } from "react";
import { useFormik } from "formik";
import * as Yup from "yup";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import { FormModal } from "./AppModal";
import Button from "./Button";
import ConfirmModal, { getDeleteDescription } from "./ConfirmModal";
import CustomInput from "./CustomInput";
import TableActions from "./TableActions";
import {
  addSport,
  deleteSports,
  listSports,
  updateSport,
} from "../../util/sportApi";

const emptyForm = {
  sportName: "",
  grounds: [],
};

export default function SportsModal({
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
  const [groundInput, setGroundInput] = useState("");

  const loadSports = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await listSports({ limit: 100 });
      setRows(res.data || []);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load sports.");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    loadSports();
  }, [open, loadSports]);

  const closeForm = () => {
    setFormOpen(false);
    setEditingRow(null);
    setGroundInput("");
    formik.resetForm({ values: emptyForm });
  };

  const formik = useFormik({
    initialValues: emptyForm,
    enableReinitialize: true,
    validationSchema: Yup.object({
      sportName: Yup.string().required("Required"),
      grounds: Yup.array().of(Yup.string()).min(1, "Add at least one ground"),
    }),
    onSubmit: async (values, { setSubmitting }) => {
      setError("");
      const payload = {
        sportName: values.sportName.trim(),
        grounds: values.grounds,
      };
      try {
        if (editingRow?.id) {
          await updateSport(editingRow.id, payload);
        } else {
          await addSport(payload);
        }
        closeForm();
        await loadSports();
        onChanged?.();
      } catch (err) {
        setError(err.response?.data?.message || "Could not save sport.");
      } finally {
        setSubmitting(false);
      }
    },
  });

  const openCreate = () => {
    setEditingRow(null);
    setGroundInput("");
    formik.resetForm({ values: emptyForm });
    setFormOpen(true);
  };

  const openEdit = (row) => {
    setEditingRow(row);
    setGroundInput("");
    formik.resetForm({
      values: {
        sportName: row.sportName || "",
        grounds: Array.isArray(row.grounds) ? row.grounds : [],
      },
    });
    setFormOpen(true);
  };

  const addGround = () => {
    const next = String(groundInput || "").trim();
    if (!next) return;
    const exists = formik.values.grounds.some(
      (ground) => ground.toLowerCase() === next.toLowerCase(),
    );
    if (exists) {
      setGroundInput("");
      return;
    }
    formik.setFieldValue("grounds", [...formik.values.grounds, next]);
    setGroundInput("");
  };

  const removeGround = (ground) => {
    formik.setFieldValue(
      "grounds",
      formik.values.grounds.filter((item) => item !== ground),
    );
  };

  const handleDelete = async () => {
    if (!deleteTarget?.id) return;
    try {
      await deleteSports([deleteTarget.id]);
      setDeleteTarget(null);
      await loadSports();
      onChanged?.();
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete sport.");
      setDeleteTarget(null);
    }
  };

  return (
    <>
      <FormModal
        open={open}
        onClose={onClose}
        title="Sports"
        maxWidth="720px"
        contentClassName="flex flex-col !overflow-hidden"
      >
        <div className="flex h-full min-h-0 flex-col gap-3">
          <div className="flex shrink-0 items-center justify-between gap-2">
            <p className="text-sm text-ink-muted">
              {loading ? "Loading..." : `${rows.length} sports`}
            </p>
            {isAdmin ? (
              <Button
                type="button"
                icon={<AddIcon fontSize="small" />}
                onClick={openCreate}
              >
                Add sport
              </Button>
            ) : null}
          </div>

          {error && !formOpen ? (
            <p className="shrink-0 text-sm text-error">{error}</p>
          ) : null}

          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden">
            {rows.length === 0 ? (
              <p className="py-10 text-center text-sm text-ink-muted">
                {loading ? "Loading sports..." : "No sports yet."}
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
                        <p className="font-semibold text-ink">{row.sportName}</p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {(row.grounds || []).map((ground) => (
                            <span
                              key={ground}
                              className="rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-semibold text-primary"
                            >
                              {ground}
                            </span>
                          ))}
                        </div>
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
        title={editingRow ? "Edit sport" : "Add sport"}
        maxWidth="520px"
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
              form="sport-form"
              loading={formik.isSubmitting}
            >
              {editingRow ? "Update sport" : "Save sport"}
            </Button>
          </>
        }
      >
        <form
          id="sport-form"
          onSubmit={formik.handleSubmit}
          className="flex flex-col gap-3"
        >
          {error ? <p className="text-sm text-error">{error}</p> : null}
          <CustomInput
            label="Sport name"
            name="sportName"
            value={formik.values.sportName}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={formik.touched.sportName && formik.errors.sportName}
            helperText={formik.touched.sportName && formik.errors.sportName}
            required
          />

          <div>
            <p className="mb-1 text-[13px] font-medium text-ink-muted">
              Grounds
            </p>
            <div className="flex gap-2">
              <div className="min-w-0 flex-1">
                <CustomInput
                  label="Add ground"
                  name="groundInput"
                  value={groundInput}
                  onChange={(event) => setGroundInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addGround();
                    }
                  }}
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                onClick={addGround}
                className="!h-[40px]"
              >
                Add
              </Button>
            </div>
            {formik.touched.grounds && formik.errors.grounds ? (
              <p className="mt-1 text-sm text-error">{formik.errors.grounds}</p>
            ) : null}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {formik.values.grounds.map((ground) => (
                <span
                  key={ground}
                  className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2.5 py-1 text-[12px] font-semibold text-primary"
                >
                  {ground}
                  <button
                    type="button"
                    aria-label={`Remove ${ground}`}
                    onClick={() => removeGround(ground)}
                    className="rounded-full p-0.5 hover:bg-white/70"
                  >
                    <CloseIcon sx={{ fontSize: 14 }} />
                  </button>
                </span>
              ))}
            </div>
          </div>
        </form>
      </FormModal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete sport?"
        description={getDeleteDescription(deleteTarget?.sportName)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </>
  );
}
