import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useFormik } from "formik";
import * as Yup from "yup";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import { PageShell } from "../../Component/layout";
import {
  Button,
  ConfirmModal,
  CustomAutocomplete,
  CustomInput,
  CustomSelect,
  DataTable,
  DetailModal,
  FormModal,
  getDeleteDescription,
  PageHeader,
  SearchToolbar,
  TableActions,
  TshirtMobileCard,
} from "../../Component/UI";
import {
  addTshirt,
  deleteTshirts,
  listTshirts,
  updateTshirt,
} from "../../util/tshirtApi";
import { getRegionLabel, REGION_OPTIONS } from "../../util/locationOptions";
import { isStaff } from "../../util/roles";
import { formatTShirtLabel } from "../../util/export/exportRecords";
import { useExportRegistration } from "../../util/export/exportContext";
import usePagination, { getListSeed } from "../../util/usePagination";
import useRowSelection from "../../util/useRowSelection";

const TshirtSizeList = ({ entries }) => {
  const list = normalizeTshirtEntries(entries);
  if (!list.length) return "—";
  return (
    <div className="flex flex-wrap gap-2">
      {list.map((entry, index) => (
        <span
          key={`${entry.tShirtSize}-${index}`}
          className="inline-flex items-center rounded-lg border border-line bg-surface-muted px-2.5 py-1 text-sm font-semibold text-ink"
        >
          {formatTShirtLabel(entry.tShirtSize, entry.tShirtQuantity)}
        </span>
      ))}
    </div>
  );
};

const T_SHIRT_OPTIONS = [
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
  "3XL",
  "4XL",
  "5XL",
  "6XL",
  "34",
  "36",
  "38",
  "40",
  "42",
  "44",
  "46",
].map((size) => ({ value: size, label: size }));

const emptyTshirtEntry = () => ({
  tShirtSize: "",
  tShirtQuantity: 1,
});

const isEmptyTshirtEntry = (item) => !String(item?.tShirtSize || "").trim();

const normalizeTshirtEntries = (list) =>
  (Array.isArray(list) ? list : [])
    .map((item) => {
      const tShirtSize = String(item?.tShirtSize || "").trim();
      return {
        tShirtSize,
        tShirtQuantity: tShirtSize
          ? Math.max(1, Math.floor(Number(item?.tShirtQuantity) || 1))
          : 1,
      };
    })
    .filter((item) => !isEmptyTshirtEntry(item));

const countEntries = (list) =>
  normalizeTshirtEntries(list).reduce(
    (sum, item) => sum + item.tShirtQuantity,
    0,
  );

const tshirtEntrySchema = Yup.object({
  tShirtSize: Yup.string(),
  tShirtQuantity: Yup.number()
    .transform((value, original) =>
      original === "" || original == null ? undefined : value,
    )
    .typeError("Must be a number")
    .integer("Must be a whole number")
    .min(1, "Minimum is 1")
    .nullable(),
});

const emptyForm = {
  region: "",
  sponsorTshirts: [],
  extraTshirts: [],
  remarks: "",
};

const Tshirts = () => {
  const { user: currentUser } = useSelector((state) => state.auth);
  const isAdmin = String(currentUser?.role || "").toLowerCase() === "admin";
  const staff = isStaff(currentUser?.role);

  const listSeed = getListSeed(listTshirts);
  const [rows, setRows] = useState(listSeed.rows);
  const [total, setTotal] = useState(listSeed.total);
  const [loading, setLoading] = useState(!listSeed.hit);
  const [q, setQ] = useState("");
  const [regions, setRegions] = useState([]);
  const [error, setError] = useState("");
  const [appliedParams, setAppliedParams] = useState({});
  const {
    page,
    limit,
    pageRef,
    limitRef,
    loadingMore,
    loadMoreError,
    loadPage,
    loadMore,
    resetScroll,
  } = usePagination();
  const { selectedIds, setSelectedIds } = useRowSelection(rows);

  useExportRegistration({
    module: "tshirts",
    selectedIds,
    params: appliedParams,
    total,
  });

  const [formError, setFormError] = useState("");
  const [viewRow, setViewRow] = useState(null);
  const [editingRow, setEditingRow] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadTshirts = useCallback(
    async (
      search = "",
      nextRegions = regions,
      nextPage = pageRef.current,
      nextLimit = limitRef.current,
    ) => {
      setError("");
      try {
        const params = {
          q: search || undefined,
          region: nextRegions.length ? nextRegions.join(",") : undefined,
        };
        const result = await loadPage(
          listTshirts,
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
        setError(err.response?.data?.message || "Could not load tshirts.");
        setRows([]);
        setTotal(0);
      }
    },
    [limitRef, loadPage, pageRef, regions],
  );

  useEffect(() => {
    loadTshirts();
    // Initial list only; later loads come from search, filters, and paging.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const formik = useFormik({
    initialValues: emptyForm,
    enableReinitialize: true,
    validationSchema: Yup.object({
      region: Yup.string().trim().required("Required"),
      sponsorTshirts: Yup.array().of(tshirtEntrySchema),
      extraTshirts: Yup.array().of(tshirtEntrySchema),
      remarks: Yup.string(),
    }),
    onSubmit: async (values, { setSubmitting }) => {
      setFormError("");
      const payload = {
        region: values.region,
        sponsorTshirts: normalizeTshirtEntries(values.sponsorTshirts),
        extraTshirts: normalizeTshirtEntries(values.extraTshirts),
        remarks: String(values.remarks || "").trim(),
      };
      try {
        if (editingRow?.id) {
          await updateTshirt(editingRow.id, payload);
        } else {
          await addTshirt(payload);
        }
        closeForm();
        await loadTshirts(q, regions);
      } catch (err) {
        setFormError(err.response?.data?.message || "Could not save tshirt.");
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
        region: row.region || "",
        sponsorTshirts: normalizeTshirtEntries(row.sponsorTshirts),
        extraTshirts: normalizeTshirtEntries(row.extraTshirts),
        remarks: row.remarks || "",
      },
    });
    setFormOpen(true);
  };

  const handleDelete = async () => {
    if (!isAdmin || !deleteTarget?.id) return;
    setError("");
    try {
      await deleteTshirts([deleteTarget.id]);
      setDeleteTarget(null);
      await loadTshirts(q, regions);
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete tshirt.");
      setDeleteTarget(null);
    }
  };

  const resetList = () => {
    setQ("");
    setRegions([]);
    loadTshirts("", [], 1);
  };

  const addTshirtRow = (field) => {
    const rowsForField = formik.values[field] || [];
    if (
      rowsForField.length &&
      isEmptyTshirtEntry(rowsForField[rowsForField.length - 1])
    ) {
      return;
    }
    formik.setFieldValue(field, [...rowsForField, emptyTshirtEntry()]);
  };

  const renderTshirtSection = (field, title, ariaLabel) => (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface-muted/60 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xl text-ink">{title}</p>
        <button
          type="button"
          aria-label={ariaLabel}
          disabled={formik.isSubmitting}
          onClick={() => addTshirtRow(field)}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white text-primary hover:border-primary hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-50"
        >
          <AddIcon fontSize="small" />
        </button>
      </div>

      {(formik.values[field] || []).map((entry, index) => {
        const sizeError =
          formik.touched[field]?.[index]?.tShirtSize &&
          formik.errors[field]?.[index]?.tShirtSize;
        const quantityError =
          formik.touched[field]?.[index]?.tShirtQuantity &&
          formik.errors[field]?.[index]?.tShirtQuantity;
        return (
          <div key={index} className="flex items-start gap-2">
            <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
              <CustomSelect
                label="T-shirt size"
                name={`${field}.${index}.tShirtSize`}
                value={entry.tShirtSize || ""}
                onChange={(event) => {
                  const nextSize = event.target.value;
                  formik.setFieldValue(`${field}.${index}.tShirtSize`, nextSize);
                  if (!String(nextSize || "").trim()) {
                    formik.setFieldValue(
                      `${field}.${index}.tShirtQuantity`,
                      1,
                    );
                  }
                }}
                onBlur={formik.handleBlur}
                error={sizeError}
                helperText={sizeError}
                options={T_SHIRT_OPTIONS}
              />
              <CustomInput
                label="T-shirt Quantity"
                name={`${field}.${index}.tShirtQuantity`}
                type="text"
                inputMode="numeric"
                value={entry.tShirtQuantity ?? 1}
                disabled={!String(entry.tShirtSize || "").trim()}
                onChange={(event) => {
                  const digits = String(event.target.value || "").replace(
                    /\D/g,
                    "",
                  );
                  if (digits === "") {
                    formik.setFieldValue(
                      `${field}.${index}.tShirtQuantity`,
                      "",
                    );
                    return;
                  }
                  const next = Math.floor(Number(digits));
                  formik.setFieldValue(
                    `${field}.${index}.tShirtQuantity`,
                    Number.isFinite(next) ? Math.max(1, next) : 1,
                  );
                }}
                onBlur={(event) => {
                  formik.handleBlur(event);
                  if (
                    entry.tShirtQuantity === "" ||
                    !Number.isFinite(Number(entry.tShirtQuantity))
                  ) {
                    formik.setFieldValue(
                      `${field}.${index}.tShirtQuantity`,
                      1,
                    );
                  }
                }}
                error={quantityError}
                helperText={quantityError}
              />
            </div>
            <button
              type="button"
              aria-label={`Remove ${title} row ${index + 1}`}
              disabled={formik.isSubmitting}
              onClick={() => {
                formik.setFieldValue(
                  field,
                  (formik.values[field] || []).filter(
                    (_, rowIndex) => rowIndex !== index,
                  ),
                );
              }}
              className="mt-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-white text-ink-muted hover:border-error hover:text-error disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CloseIcon fontSize="small" />
            </button>
          </div>
        );
      })}
    </div>
  );

  const columns = [
    {
      key: "region",
      label: "Region",
      cardTitle: true,
      render: (row) => (
        <button
          type="button"
          onClick={() => setViewRow(row)}
          className="cursor-pointer text-left font-semibold text-primary hover:underline"
        >
          {getRegionLabel(row.region) || row.region || "—"}
        </button>
      ),
    },
    {
      key: "sponsorCount",
      label: "Sponsor T-shirts",
      align: "right",
      render: (row) => countEntries(row.sponsorTshirts) || "—",
    },
    {
      key: "extraCount",
      label: "Extra T-shirts",
      align: "right",
      render: (row) => countEntries(row.extraTshirts) || "—",
    },
    {
      key: "remarks",
      label: "Remarks",
      render: (row) => (
        <span className="whitespace-pre-line break-words">
          {row.remarks || "—"}
        </span>
      ),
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

  const formatEntriesText = (entries) => {
    const list = normalizeTshirtEntries(entries);
    if (!list.length) return "—";
    return list
      .map((entry) => formatTShirtLabel(entry.tShirtSize, entry.tShirtQuantity))
      .join(", ");
  };

  const viewItems = viewRow
    ? [
        {
          label: "Region",
          value: getRegionLabel(viewRow.region) || viewRow.region,
          fullWidth: true,
        },
        {
          label: "Sponsor T-shirts",
          value: <TshirtSizeList entries={viewRow.sponsorTshirts} />,
          fullWidth: true,
        },
        {
          label: "Extra T-shirts",
          value: <TshirtSizeList entries={viewRow.extraTshirts} />,
          fullWidth: true,
        },
        {
          label: "Remarks",
          value: viewRow.remarks || "—",
          fullWidth: true,
        },
      ]
    : [];

  const viewExportItems = viewRow
    ? [
        {
          label: "Region",
          value: getRegionLabel(viewRow.region) || viewRow.region,
        },
        {
          label: "Sponsor T-shirts",
          value: formatEntriesText(viewRow.sponsorTshirts),
        },
        {
          label: "Extra T-shirts",
          value: formatEntriesText(viewRow.extraTshirts),
        },
        {
          label: "Remarks",
          value: viewRow.remarks || "—",
        },
      ]
    : [];

  return (
    <PageShell>
      <PageHeader
        title="Sponsor Tshirts"
        description={`${total} total sponsor tshirt records`}
        actions={
          staff ? (
            <Button icon={<AddIcon fontSize="small" />} onClick={openCreate}>
              Add tshirt
            </Button>
          ) : null
        }
      />

      <SearchToolbar
        exportable
        mobileFilterModal
        activeFilterCount={regions.length}
        value={q}
        onChange={(e) => {
          const next = e.target.value;
          setQ(next);
          if (!next.trim() && regions.length === 0) {
            loadTshirts("", [], 1);
          }
        }}
        onApply={() => loadTshirts(q, regions, 1)}
        onReset={resetList}
      >
        <CustomAutocomplete
          multiple
          selectOnlyOnMobile
          size="small"
          label="Region"
          placeholder="All regions"
          value={regions}
          options={REGION_OPTIONS}
          onChange={(next) => setRegions(next)}
        />
      </SearchToolbar>

      {error ? <p className="mb-3 text-sm text-red-600">{error}</p> : null}

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        loadingText="Loading tshirts..."
        emptyText="No tshirts found."
        selectable
        embedMobileSelection
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        pagination={{
          page,
          limit,
          total,
          loadingMore,
          loadMoreError,
          onResetScroll: resetScroll,
          onLoadMore: () => loadMore(setRows, setTotal),
          onPageChange: (nextPage) => loadTshirts(q, regions, nextPage),
          onLimitChange: (nextLimit) => loadTshirts(q, regions, 1, nextLimit),
        }}
        renderMobileCard={(row, selection) => (
          <TshirtMobileCard
            tshirt={row}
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
        title={
          viewRow
            ? getRegionLabel(viewRow.region) || viewRow.region || "Tshirt details"
            : "Tshirt details"
        }
        items={viewItems}
        exportItems={viewExportItems}
      />

      <FormModal
        open={formOpen}
        onClose={closeForm}
        title={editingRow ? "Edit tshirt" : "Add tshirt"}
        maxWidth="640px"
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
              form="tshirt-form"
              loading={formik.isSubmitting}
            >
              {editingRow ? "Update tshirt" : "Save tshirt"}
            </Button>
          </>
        }
      >
        <form
          id="tshirt-form"
          onSubmit={formik.handleSubmit}
          className="flex flex-col gap-3"
        >
          {formError ? <p className="text-sm text-error">{formError}</p> : null}
          <CustomAutocomplete
            label="Region"
            name="region"
            placeholder="Select region"
            value={formik.values.region}
            options={REGION_OPTIONS}
            onChange={(next) => {
              formik.setFieldValue("region", next || "");
              formik.setFieldTouched("region", true, false);
            }}
            onBlur={formik.handleBlur}
            error={formik.touched.region && formik.errors.region}
            helperText={formik.touched.region && formik.errors.region}
            required
          />
          {renderTshirtSection(
            "sponsorTshirts",
            "Sponsor T-shirt",
            "Add sponsor t-shirt",
          )}
          {renderTshirtSection(
            "extraTshirts",
            "Extra T-shirt",
            "Add extra t-shirt",
          )}
          <CustomInput
            label="Remarks"
            name="remarks"
            placeholder="Notes about this sponsor tshirt record"
            value={formik.values.remarks}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            disabled={formik.isSubmitting}
            multiline
            rows={3}
          />
        </form>
      </FormModal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete tshirt?"
        description={getDeleteDescription(
          getRegionLabel(deleteTarget?.region) || deleteTarget?.region,
        )}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </PageShell>
  );
};

export default Tshirts;
