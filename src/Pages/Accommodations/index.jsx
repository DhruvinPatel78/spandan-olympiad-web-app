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
  AccommodationMobileCard,
  DataTable,
  DetailModal,
  FormModal,
  getDeleteDescription,
  PageHeader,
  SearchToolbar,
  TableActions,
} from "../../Component/UI";
import {
  addAccommodation,
  deleteAccommodations,
  listAccommodations,
  updateAccommodation,
} from "../../util/accommodationApi";
import { invalidateCache } from "../../util/apiCache";
import { useExportRegistration } from "../../util/export/exportContext";
import usePagination, { getListSeed } from "../../util/usePagination";
import useRowSelection from "../../util/useRowSelection";

const emptyForm = {
  name: "",
  address: "",
  contactPersonName: "",
  contactPersonNumber: "",
};

const Accommodations = () => {
  const { user: currentUser } = useSelector((state) => state.auth);
  const isAdmin = String(currentUser?.role || "").toLowerCase() === "admin";

  const [listSeed] = useState(() => {
    // Always refetch so team/visitor link counts stay current.
    invalidateCache(listAccommodations.cacheScope);
    return getListSeed(listAccommodations);
  });
  const [rows, setRows] = useState(listSeed.rows);
  const [total, setTotal] = useState(listSeed.total);
  const [loading, setLoading] = useState(!listSeed.hit);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const [appliedParams, setAppliedParams] = useState({});
  const { page, limit, pageRef, limitRef, loadPage } = usePagination();
  const { selectedIds, setSelectedIds } = useRowSelection(rows);

  useExportRegistration({
    module: "accommodations",
    selectedIds,
    params: appliedParams,
    total,
  });
  const [formError, setFormError] = useState("");
  const [viewRow, setViewRow] = useState(null);
  const [editingRow, setEditingRow] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadAccommodations = useCallback(
    async (
      search = "",
      nextPage = pageRef.current,
      nextLimit = limitRef.current,
    ) => {
      setError("");
      try {
        const params = { q: search || undefined };
        const result = await loadPage(
          listAccommodations,
          params,
          nextPage,
          nextLimit,
          { setLoading },
        );
        if (result.aborted) return;
        setAppliedParams(params);
        setRows(result.rows);
        setTotal(result.total);
      } catch (err) {
        setError(
          err.response?.data?.message || "Could not load accommodations.",
        );
        setRows([]);
        setTotal(0);
      }
    },
    [limitRef, loadPage, pageRef],
  );

  useEffect(() => {
    loadAccommodations();
  }, [loadAccommodations]);

  const formik = useFormik({
    initialValues: emptyForm,
    enableReinitialize: true,
    validationSchema: Yup.object({
      name: Yup.string().trim().required("Required"),
      address: Yup.string().trim().required("Required"),
      contactPersonName: Yup.string(),
      contactPersonNumber: Yup.string()
        .trim()
        .matches(/^\d{10}$/, {
          message: "Enter a valid 10-digit mobile number",
          excludeEmptyString: true,
        }),
    }),
    onSubmit: async (values, { setSubmitting }) => {
      setFormError("");
      const payload = {
        name: values.name.trim(),
        address: values.address.trim(),
        contactPersonName: values.contactPersonName.trim(),
        contactPersonNumber: values.contactPersonNumber.trim(),
      };
      try {
        if (editingRow?.id) {
          await updateAccommodation(editingRow.id, payload);
        } else {
          await addAccommodation(payload);
        }
        closeForm();
        await loadAccommodations(q);
      } catch (err) {
        setFormError(
          err.response?.data?.message || "Could not save accommodation.",
        );
      } finally {
        setSubmitting(false);
      }
    },
  });

  const closeForm = () => {
    setFormOpen(false);
    setEditingRow(null);
    setFormError("");
    formik.resetForm({ values: emptyForm });
  };

  const openCreate = () => {
    setEditingRow(null);
    setFormError("");
    formik.resetForm({ values: emptyForm });
    setFormOpen(true);
  };

  const openEdit = (row) => {
    setEditingRow(row);
    setFormError("");
    formik.resetForm({
      values: {
        name: row.name || "",
        address: row.address || "",
        contactPersonName: row.contactPersonName || "",
        contactPersonNumber: row.contactPersonNumber || "",
      },
    });
    setFormOpen(true);
  };

  const handleDelete = async () => {
    if (!isAdmin || !deleteTarget?.id) return;
    setError("");
    try {
      await deleteAccommodations([deleteTarget.id]);
      setDeleteTarget(null);
      await loadAccommodations(q);
    } catch (err) {
      setError(
        err.response?.data?.message || "Could not delete accommodation.",
      );
      setDeleteTarget(null);
    }
  };

  const resetList = () => {
    setQ("");
    loadAccommodations("", 1);
  };

  const columns = [
    {
      key: "name",
      label: "Name",
      cardTitle: true,
      render: (row) => (
        <button
          type="button"
          onClick={() => setViewRow(row)}
          className="cursor-pointer text-left font-semibold text-primary hover:underline"
        >
          {row.name}
        </button>
      ),
    },
    {
      key: "address",
      label: "Address",
      render: (row) => (
        <span className="whitespace-pre-line break-words">{row.address}</span>
      ),
    },
    {
      key: "contact",
      label: "Contact person",
      render: (row) =>
        row.contactPersonName || row.contactPersonNumber ? (
          <div>
            <div>{row.contactPersonName || "—"}</div>
            <div className="text-xs text-ink-muted">
              {row.contactPersonNumber || "—"}
            </div>
          </div>
        ) : (
          "—"
        ),
    },
    {
      key: "teamCount",
      label: "Teams",
      align: "right",
      render: (row) => Number(row.teamCount) || 0,
    },
    {
      key: "visitorCount",
      label: "Visitors",
      align: "right",
      render: (row) => Number(row.visitorCount) || 0,
    },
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

  const viewItems = viewRow
    ? [
        { label: "Address", value: viewRow.address, fullWidth: true },
        { label: "Contact person", value: viewRow.contactPersonName },
        { label: "Contact number", value: viewRow.contactPersonNumber },
        { label: "Teams linked", value: Number(viewRow.teamCount) || 0 },
        { label: "Visitors linked", value: Number(viewRow.visitorCount) || 0 },
      ]
    : [];

  return (
    <PageShell>
      <PageHeader
        title="Accommodations"
        description={`${total} total accommodations`}
        actions={
          isAdmin ? (
            <Button
              icon={<AddIcon fontSize="small" />}
              onClick={openCreate}
            >
              Add accommodation
            </Button>
          ) : null
        }
      />

      <SearchToolbar
        exportable
        value={q}
        onChange={(e) => {
          const next = e.target.value;
          setQ(next);
          if (!next.trim()) loadAccommodations("", 1);
        }}
        onApply={() => loadAccommodations(q, 1)}
        onReset={resetList}
      />

      {error ? <p className="mb-3 text-sm text-red-600">{error}</p> : null}

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        loadingText="Loading accommodations..."
        emptyText="No accommodations found."
        selectable
        embedMobileSelection
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        pagination={{
          page,
          limit,
          total,
          onPageChange: (nextPage) => loadAccommodations(q, nextPage),
          onLimitChange: (nextLimit) => loadAccommodations(q, 1, nextLimit),
        }}
        renderMobileCard={(row, selection) => (
          <AccommodationMobileCard
            accommodation={row}
            isAdmin={isAdmin}
            selected={Boolean(selection?.selected)}
            onToggleSelect={selection?.toggle}
            onView={() => setViewRow(row)}
            onEdit={() => openEdit(row)}
            onDelete={() => setDeleteTarget(row)}
          />
        )}
      />

      <DetailModal
        open={Boolean(viewRow)}
        onClose={() => setViewRow(null)}
        title={viewRow?.name || "Accommodation details"}
        items={viewItems}
      />

      <FormModal
        open={formOpen}
        onClose={closeForm}
        title={editingRow ? "Edit accommodation" : "Add accommodation"}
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
              form="accommodation-form"
              loading={formik.isSubmitting}
            >
              {editingRow ? "Update accommodation" : "Save accommodation"}
            </Button>
          </>
        }
      >
        <form
          id="accommodation-form"
          onSubmit={formik.handleSubmit}
          className="flex flex-col gap-3"
        >
          {formError ? <p className="text-sm text-error">{formError}</p> : null}
          <CustomInput
            label="Name"
            name="name"
            value={formik.values.name}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={formik.touched.name && formik.errors.name}
            helperText={formik.touched.name && formik.errors.name}
            required
          />
          <CustomInput
            label="Address"
            name="address"
            value={formik.values.address}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={formik.touched.address && formik.errors.address}
            helperText={formik.touched.address && formik.errors.address}
            multiline
            rows={3}
            required
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <CustomInput
              label="Contact person name"
              name="contactPersonName"
              value={formik.values.contactPersonName}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
            />
            <CustomInput
              label="Contact person number"
              name="contactPersonNumber"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              placeholder="10-digit mobile number"
              value={formik.values.contactPersonNumber}
              onChange={(event) => {
                formik.setFieldValue(
                  "contactPersonNumber",
                  String(event.target.value || "").replace(/\D/g, "").slice(0, 10),
                );
              }}
              onBlur={formik.handleBlur}
              error={
                formik.touched.contactPersonNumber &&
                formik.errors.contactPersonNumber
              }
              helperText={
                formik.touched.contactPersonNumber &&
                formik.errors.contactPersonNumber
              }
            />
          </div>
        </form>
      </FormModal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete accommodation?"
        description={getDeleteDescription(deleteTarget?.name)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </PageShell>
  );
};

export default Accommodations;
