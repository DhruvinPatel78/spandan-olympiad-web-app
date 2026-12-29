import { useCallback, useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { useFormik } from "formik";
import * as Yup from "yup";
import AddIcon from "@mui/icons-material/Add";
import HotelOutlinedIcon from "@mui/icons-material/HotelOutlined";
import Switch from "@mui/material/Switch";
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
  SportsConvenorMobileCard,
  TableActions,
  VisitorAccommodationModal,
} from "../../Component/UI";
import {
  addSportsConvenor,
  deleteSportsConvenors,
  listSportsConvenorDesignations,
  listSportsConvenors,
  setSportsConvenorAccommodation,
  setSportsConvenorsAccommodation,
  updateSportsConvenor,
} from "../../util/sportsConvenorApi";
import { getAllAccommodations } from "../../util/accommodationApi";
import { getRegionLabel, REGION_OPTIONS } from "../../util/locationOptions";
import { canManageAccommodation, isStaff } from "../../util/roles";
import { useExportRegistration } from "../../util/export/exportContext";
import usePagination, { getListSeed } from "../../util/usePagination";
import useRowSelection from "../../util/useRowSelection";

const DESIGNATION_OPTIONS = [
  "CENTRAL PRESIDENT",
  "CENTRAL VICE PRESIDENT",
  "CENTRAL IMMEDIATE PRESIDENT",
  "CENTRAL COUNCIL PRESIDENT",
  "CENTRAL GENERAL SECRETARY",
  "CENTRAL PRAVAKTA",
  "CENTRAL TREASURER",
  "CENTRAL SECRETARY",
  "CENTRAL COUNCIL SECRETARY",
  "CENTRAL JOINT TREASURER",
  "REGION CHAIRMAN",
  "REGION IMMEDIATE CHAIRMAN",
  "REGION VICE CHAIRMAN",
  "REGION CHEIF SECRETARY",
  "CENTRAL THEMES CONVENOR",
  "CENTRAL THEMES PDO",
  "SPORTS COUNCIL PDO",
  "REGION SAMITI MEMBER",
  "YUVA PRESIDENT",
  "YUVA SECRETARY",
  "CENTRAL ADVISORY COMMITTEE",
  "REGION SPORTS CONVINOR",
  "ABKKP SAMAJ TRUSTI",
  "ABKKP SAMAJ PRESIDENT",
  "ABKKP SAMAJ IPP",
  "ABKKP SAMAJ VICE PRESIDENT",
  "ABKKP SAMAJ GENERAL SECRETARY",
  "ABKKP SAMAJ JOINT SECRETARY",
  "ABKKP SAMAJ TREASURER",
  "ABKKP SAMAJ JOINT TREASURER",
  "ABKKP SAMAJ HODDEDAR",
  "ABKKP SAMAJ PRABHARI",
  "ABKKP SAMAJ JOINT PRABHARI",
  "ABKKP SAMAJ KAROBARI MEMBER",
  "ABKKP SAMAJ INVITED MEMBER",
  "ABKKP SAMAJ PERANENT INVITEE MEMBER",
  "ABKKP SAMAJ CONVENER",
  "ABKKP SAMAJ JOINT CONVENER",
  "ZONE PRESIDENT",
  "ZONE GENERAL SECRETARY",
  "ZONE HODDEDAR",
  "YUVASANGH PRESIDENT",
  "YUVASANGH GENERAL SECRETARY",
  "YUVASANGH HODDEDAR",
  "MAHILA SANGH PRESIDENT",
  "MAHILA SANGH GENERAL SECRETARY",
  "MAHILA SANGH HODDEDAR",
  "VISITOR",
  "MAHILA SANGH KAROBARI MEMBER",
].map((designation) => ({
  value: designation,
  label: designation,
  name: designation,
}));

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

const emptyForm = {
  region: "",
  name: "",
  contactNumber: "",
  designation: "",
  familyId: "",
  yskNo: "",
  tShirtSize: "",
  tShirtQuantity: "",
  hasAccommodation: false,
  accommodation: "",
  accommodationNote: "",
};

const idOf = (value) =>
  value && typeof value === "object"
    ? String(value.id || value._id || "")
    : String(value || "");

const ACCOMMODATION_FILTER_OPTIONS = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

const SportsConvenors = () => {
  const { user: currentUser } = useSelector((state) => state.auth);
  const isAdmin = String(currentUser?.role || "").toLowerCase() === "admin";
  const staff = isStaff(currentUser?.role);
  const canSetAccommodation = canManageAccommodation(currentUser?.role);

  const listSeed = getListSeed(listSportsConvenors);
  const [rows, setRows] = useState(listSeed.rows);
  const [total, setTotal] = useState(listSeed.total);
  const [loading, setLoading] = useState(!listSeed.hit);
  const [q, setQ] = useState("");
  const [regions, setRegions] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [hasAccommodation, setHasAccommodation] = useState("");
  const [accommodations, setAccommodations] = useState([]);
  const [accommodationTargets, setAccommodationTargets] = useState([]);
  const [designationNames, setDesignationNames] = useState([]);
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
    module: "sportsConvenors",
    selectedIds,
    params: appliedParams,
    total,
  });
  const [formError, setFormError] = useState("");
  const [viewRow, setViewRow] = useState(null);
  const [editingRow, setEditingRow] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadConvenors = useCallback(
    async (
      search = "",
      nextFilters = { regions, designations, hasAccommodation },
      nextPage = pageRef.current,
      nextLimit = limitRef.current,
    ) => {
      setError("");
      try {
        const nextRegions = nextFilters.regions || [];
        const nextDesignations = nextFilters.designations || [];
        const nextAccommodation = nextFilters.hasAccommodation || "";
        const params = {
          q: search || undefined,
          region: nextRegions.length ? nextRegions.join(",") : undefined,
          designation: nextDesignations.length
            ? nextDesignations.join("|")
            : undefined,
          hasAccommodation: nextAccommodation || undefined,
        };
        const result = await loadPage(
          listSportsConvenors,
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
          err.response?.data?.message || "Could not load members.",
        );
        setRows([]);
        setTotal(0);
      }
    },
    [designations, hasAccommodation, limitRef, loadPage, pageRef, regions],
  );

  const activeFilters = { regions, designations, hasAccommodation };

  useEffect(() => {
    loadConvenors();
    // Initial list only; later loads come from search, filters, and paging.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadDesignationNames = useCallback(async () => {
    try {
      const res = await listSportsConvenorDesignations();
      setDesignationNames(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setDesignationNames([]);
    }
  }, []);

  useEffect(() => {
    loadDesignationNames();
  }, [loadDesignationNames]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await getAllAccommodations();
        if (!cancelled) {
          setAccommodations(Array.isArray(res) ? res : res?.data || []);
        }
      } catch {
        if (!cancelled) setAccommodations([]);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const accommodationOptions = useMemo(() => {
    const list = accommodations.map((item) => ({
      value: String(item.id),
      label: item.name,
    }));
    const currentId = editingRow?.hasAccommodation
      ? idOf(editingRow?.accommodation)
      : "";
    if (currentId && !list.some((option) => option.value === currentId)) {
      list.unshift({
        value: currentId,
        label: editingRow?.accommodation?.name || "Current accommodation",
      });
    }
    return list;
  }, [accommodations, editingRow]);

  const designationFilterOptions = useMemo(() => {
    const seen = new Set();
    return [...designationNames, ...designations]
      .map((name) => String(name || "").trim())
      .filter((name) => {
        const key = name.toLowerCase();
        if (!name || seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }))
      .map((name) => ({ value: name, label: name }));
  }, [designationNames, designations]);

  const formik = useFormik({
    initialValues: emptyForm,
    enableReinitialize: true,
    validationSchema: Yup.object({
      region: Yup.string().trim().required("Required"),
      name: Yup.string().trim(),
      contactNumber: Yup.string()
        .trim()
        .test(
          "contact-number",
          "Enter a valid 10-digit mobile number",
          (value) => {
            const number = String(value || "").trim();
            return !number || /^\d{10}$/.test(number);
          },
        ),
      designation: Yup.string().trim().required("Required"),
      familyId: Yup.string()
        .trim()
        .test(
          "family-id-digits",
          "Family ID must contain numbers only",
          (value) => !value || /^\d+$/.test(value),
        ),
      yskNo: Yup.string().matches(/^\d*$/, "YSK number must contain numbers only"),
      tShirtSize: Yup.string().trim(),
      tShirtQuantity: Yup.number()
        .transform((value, original) => (original === "" ? undefined : value))
        .typeError("Enter a valid quantity")
        .min(1, "Minimum quantity is 1")
        .nullable(),
      accommodation: Yup.string().trim(),
      accommodationNote: Yup.string(),
    }),
    onSubmit: async (values, { setSubmitting }) => {
      setFormError("");
      const quantity =
        values.tShirtQuantity === "" || values.tShirtQuantity == null
          ? null
          : Math.max(1, Math.floor(Number(values.tShirtQuantity)));
      const payload = {
        region: values.region,
        name: values.name.trim(),
        contactNumber: values.contactNumber.trim(),
        designation: values.designation.trim(),
        familyId: values.familyId.trim(),
        yskNo: values.yskNo.trim(),
        tShirtSize: values.tShirtSize,
        tShirtQuantity: quantity,
        hasAccommodation: Boolean(values.hasAccommodation),
        accommodation: values.hasAccommodation ? values.accommodation || null : null,
        accommodationNote: values.hasAccommodation
          ? values.accommodationNote.trim()
          : "",
      };
      try {
        if (editingRow?.id) {
          await updateSportsConvenor(editingRow.id, payload);
        } else {
          await addSportsConvenor(payload);
        }
        closeForm();
        loadDesignationNames();
        await loadConvenors(q, activeFilters);
      } catch (err) {
        setFormError(
          err.response?.data?.message || "Could not save member.",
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
        region: row.region || "",
        name: row.name || "",
        contactNumber: row.contactNumber || "",
        designation: row.designation || "",
        familyId: row.familyId || "",
        yskNo: row.yskNo || "",
        tShirtSize: row.tShirtSize || "",
        tShirtQuantity:
          Number(row.tShirtQuantity) >= 1 ? Number(row.tShirtQuantity) : "",
        hasAccommodation: Boolean(row.hasAccommodation),
        accommodation: row.hasAccommodation ? idOf(row.accommodation) : "",
        accommodationNote: row.hasAccommodation ? row.accommodationNote || "" : "",
      },
    });
    setFormOpen(true);
  };

  const handleDelete = async () => {
    if (!isAdmin || !deleteTarget?.id) return;
    setError("");
    try {
      await deleteSportsConvenors([deleteTarget.id]);
      setDeleteTarget(null);
      await loadConvenors(q, activeFilters);
    } catch (err) {
      setError(
        err.response?.data?.message || "Could not delete member.",
      );
      setDeleteTarget(null);
    }
  };

  const resetList = () => {
    setQ("");
    setRegions([]);
    setDesignations([]);
    setHasAccommodation("");
    loadConvenors("", { regions: [], designations: [], hasAccommodation: "" }, 1);
  };

  const columns = [
    {
      key: "region",
      label: "Region",
      render: (row) => getRegionLabel(row.region) || row.region || "—",
    },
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
          {row.name || "—"}
        </button>
      ),
    },
    {
      key: "contactNumber",
      label: "Contact Number",
      render: (row) => row.contactNumber || "—",
    },
    {
      key: "designation",
      label: "Designation",
      render: (row) => row.designation || "—",
    },
    {
      key: "familyId",
      label: "Family ID",
      render: (row) => row.familyId || "—",
    },
    {
      key: "yskNo",
      label: "YSK No",
      render: (row) => row.yskNo || "—",
    },
    {
      key: "tShirtSize",
      label: "T-shirt size",
      render: (row) => row.tShirtSize || "—",
    },
    {
      key: "tShirtQuantity",
      label: "T-shirt quantity",
      align: "right",
      render: (row) =>
        Number(row.tShirtQuantity) >= 1 ? Number(row.tShirtQuantity) : "—",
    },
    {
      key: "accommodation",
      label: "Accommodation",
      render: (row) => {
        const name = row.hasAccommodation ? row.accommodation?.name || "Yes" : "";
        const note = row.hasAccommodation ? row.accommodationNote : "";
        if (!name && !note) return "—";
        return (
          <div>
            <div>{name || "Yes"}</div>
            {note ? <div className="text-xs text-ink-muted">{note}</div> : null}
          </div>
        );
      },
    },
    {
      key: "action",
      label: "Action",
      align: "right",
      render: (row) => (
        <TableActions
          onView={() => setViewRow(row)}
          onAccommodation={
            canSetAccommodation ? () => setAccommodationTargets([row]) : undefined
          }
          onEdit={isAdmin ? () => openEdit(row) : undefined}
          onDelete={isAdmin ? () => setDeleteTarget(row) : undefined}
        />
      ),
    },
  ];

  const viewItems = viewRow
    ? [
        {
          label: "Region",
          value: getRegionLabel(viewRow.region) || viewRow.region,
        },
        { label: "Name", value: viewRow.name || "—" },
        { label: "Contact Number", value: viewRow.contactNumber || "—" },
        { label: "Designation", value: viewRow.designation },
        { label: "Family ID", value: viewRow.familyId },
        { label: "YSK No", value: viewRow.yskNo },
        { label: "T-shirt size", value: viewRow.tShirtSize },
        {
          label: "T-shirt quantity",
          value:
            Number(viewRow.tShirtQuantity) >= 1
              ? Number(viewRow.tShirtQuantity)
              : "—",
        },
        {
          label: "Accommodation",
          value: viewRow.hasAccommodation
            ? viewRow.accommodation?.name || "Yes"
            : "—",
        },
        ...(viewRow.hasAccommodation && viewRow.accommodation?.address
          ? [{ label: "Accommodation address", value: viewRow.accommodation.address }]
          : []),
        ...(viewRow.hasAccommodation && viewRow.accommodationNote
          ? [{ label: "Accommodation note", value: viewRow.accommodationNote }]
          : []),
      ]
    : [];

  return (
    <PageShell>
      <PageHeader
        title="Members"
        description={`${total} total members`}
        actions={
          staff ? (
            <Button icon={<AddIcon fontSize="small" />} onClick={openCreate}>
              Add member
            </Button>
          ) : null
        }
      />

      <SearchToolbar
        exportable
        mobileFilterModal
        activeFilterCount={
          regions.length + designations.length + (hasAccommodation ? 1 : 0)
        }
        value={q}
        onChange={(e) => {
          const next = e.target.value;
          setQ(next);
          if (
            !next.trim() &&
            regions.length === 0 &&
            designations.length === 0 &&
            !hasAccommodation
          ) {
            loadConvenors(
              "",
              { regions: [], designations: [], hasAccommodation: "" },
              1,
            );
          }
        }}
        onApply={() => loadConvenors(q, activeFilters, 1)}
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
        <CustomAutocomplete
          multiple
          selectOnlyOnMobile
          size="small"
          label="Designation"
          placeholder="All designations"
          value={designations}
          options={designationFilterOptions}
          noOptionsText="No designations available."
          onChange={(next) => setDesignations(next)}
        />
        <CustomSelect
          label="Accommodation"
          name="hasAccommodationFilter"
          value={hasAccommodation}
          options={ACCOMMODATION_FILTER_OPTIONS}
          placeholder="All"
          helperText=""
          onChange={(event) => setHasAccommodation(event.target.value)}
        />
      </SearchToolbar>

      {error ? <p className="mb-3 text-sm text-red-600">{error}</p> : null}

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        loadingText="Loading members..."
        emptyText="No members found."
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
          onPageChange: (nextPage) => loadConvenors(q, activeFilters, nextPage),
          onLimitChange: (nextLimit) =>
            loadConvenors(q, activeFilters, 1, nextLimit),
        }}
        renderMobileCard={(row, selection) => (
          <SportsConvenorMobileCard
            convenor={row}
            isAdmin={isAdmin}
            selected={Boolean(selection?.selected)}
            onToggleSelect={selection?.toggle}
            onView={() => setViewRow(row)}
            onAccommodation={
              canSetAccommodation ? () => setAccommodationTargets([row]) : undefined
            }
            onEdit={() => openEdit(row)}
            onDelete={() => setDeleteTarget(row)}
          />
        )}
        selectionActions={
          canSetAccommodation ? (
            <button
              type="button"
              onClick={() => {
                const selected = selectedIds
                  .map((id) => rows.find((row) => String(row.id) === String(id)))
                  .filter(Boolean);
                const missing = selectedIds.filter(
                  (id) => !selected.some((row) => String(row.id) === String(id)),
                );
                setAccommodationTargets([
                  ...selected,
                  ...missing.map((id) => ({ id })),
                ]);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-semibold text-primary transition-colors hover:border-primary hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
            >
              <HotelOutlinedIcon sx={{ fontSize: 16 }} />
              Accommodation
            </button>
          ) : null
        }
      />

      <DetailModal
        open={Boolean(viewRow)}
        onClose={() => setViewRow(null)}
        title={viewRow?.name || "Member details"}
        items={viewItems}
      />

      <FormModal
        open={formOpen}
        onClose={closeForm}
        title={editingRow ? "Edit member" : "Add member"}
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
              form="sports-convenor-form"
              loading={formik.isSubmitting}
            >
              {editingRow ? "Update member" : "Save member"}
            </Button>
          </>
        }
      >
        <form
          id="sports-convenor-form"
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
          <CustomInput
            label="Name"
            name="name"
            value={formik.values.name}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={formik.touched.name && formik.errors.name}
            helperText={formik.touched.name && formik.errors.name}
          />
          <CustomInput
            label="Contact Number"
            name="contactNumber"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            placeholder="10-digit mobile number"
            value={formik.values.contactNumber}
            onChange={(event) => {
              formik.setFieldValue(
                "contactNumber",
                String(event.target.value || "").replace(/\D/g, "").slice(0, 10),
              );
            }}
            onBlur={formik.handleBlur}
            error={formik.touched.contactNumber && formik.errors.contactNumber}
            helperText={
              formik.touched.contactNumber && formik.errors.contactNumber
            }
          />
          <CustomAutocomplete
            label="Designation"
            name="designation"
            placeholder="Search designation"
            value={formik.values.designation}
            options={DESIGNATION_OPTIONS}
            creatable
            onChange={(next) => {
              formik.setFieldValue("designation", next || "");
              formik.setFieldTouched("designation", true, false);
            }}
            onBlur={formik.handleBlur}
            error={formik.touched.designation && formik.errors.designation}
            helperText={formik.touched.designation && formik.errors.designation}
            required
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <CustomInput
              label="Family ID"
              name="familyId"
              inputMode="numeric"
              placeholder="e.g. 425050"
              value={formik.values.familyId}
              onChange={(event) => {
                formik.setFieldValue(
                  "familyId",
                  String(event.target.value || "").replace(/\D/g, ""),
                );
              }}
              onBlur={formik.handleBlur}
              error={formik.touched.familyId && formik.errors.familyId}
              helperText={formik.touched.familyId && formik.errors.familyId}
            />
            <CustomInput
              label="YSK No"
              name="yskNo"
              inputMode="numeric"
              placeholder="e.g. 123456"
              value={formik.values.yskNo}
              onChange={(event) => {
                formik.setFieldValue(
                  "yskNo",
                  String(event.target.value || "").replace(/\D/g, ""),
                );
              }}
              onBlur={formik.handleBlur}
              error={formik.touched.yskNo && formik.errors.yskNo}
              helperText={formik.touched.yskNo && formik.errors.yskNo}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <CustomSelect
              label="T-shirt size"
              name="tShirtSize"
              value={formik.values.tShirtSize}
              onChange={(event) => {
                formik.setFieldValue("tShirtSize", event.target.value);
              }}
              onBlur={formik.handleBlur}
              error={formik.touched.tShirtSize && formik.errors.tShirtSize}
              helperText={formik.touched.tShirtSize && formik.errors.tShirtSize}
              options={T_SHIRT_OPTIONS}
            />
            <CustomInput
              label="T-shirt Quantity"
              name="tShirtQuantity"
              type="text"
              inputMode="numeric"
              value={formik.values.tShirtQuantity}
              disabled={!String(formik.values.tShirtSize || "").trim()}
              onChange={(event) => {
                const digits = String(event.target.value || "").replace(
                  /\D/g,
                  "",
                );
                if (digits === "") {
                  formik.setFieldValue("tShirtQuantity", "");
                  return;
                }
                const next = Math.floor(Number(digits));
                formik.setFieldValue(
                  "tShirtQuantity",
                  Number.isFinite(next) ? Math.max(1, next) : 1,
                );
              }}
              onBlur={formik.handleBlur}
              error={
                formik.touched.tShirtQuantity && formik.errors.tShirtQuantity
              }
              helperText={
                formik.touched.tShirtQuantity && formik.errors.tShirtQuantity
              }
            />
          </div>
          <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface-muted/60 p-3">
            <label className="inline-flex items-center gap-2 text-sm text-ink">
              <Switch
                checked={Boolean(formik.values.hasAccommodation)}
                onChange={(event) => {
                  const enabled = event.target.checked;
                  formik.setValues((values) => ({
                    ...values,
                    hasAccommodation: enabled,
                    accommodation: enabled ? values.accommodation : "",
                    accommodationNote: enabled ? values.accommodationNote : "",
                  }));
                }}
                disabled={formik.isSubmitting}
                size="small"
                color="primary"
              />
              Accommodation
            </label>
            {formik.values.hasAccommodation ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <CustomAutocomplete
                  label="Select accommodation"
                  name="accommodation"
                  placeholder="Select accommodation"
                  value={formik.values.accommodation}
                  options={accommodationOptions}
                  onChange={(next) => {
                    formik.setFieldValue("accommodation", next || "");
                    formik.setFieldTouched("accommodation", true, false);
                  }}
                  onBlur={formik.handleBlur}
                  noOptionsText="No accommodations available."
                  disabled={formik.isSubmitting}
                />
                <CustomInput
                  label="Accommodation note"
                  name="accommodationNote"
                  value={formik.values.accommodationNote}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  multiline
                  rows={3}
                  disabled={formik.isSubmitting}
                />
              </div>
            ) : null}
          </div>
        </form>
      </FormModal>

      <VisitorAccommodationModal
        open={accommodationTargets.length > 0}
        visitor={accommodationTargets.length === 1 ? accommodationTargets[0] : null}
        visitors={accommodationTargets.length > 1 ? accommodationTargets : null}
        noun="member"
        saveOne={setSportsConvenorAccommodation}
        saveMany={setSportsConvenorsAccommodation}
        onClose={() => setAccommodationTargets([])}
        onSuccess={(updated, meta) => {
          if (meta?.bulk) {
            setSelectedIds([]);
            loadConvenors(q, activeFilters);
            return;
          }
          const row = Array.isArray(updated) ? updated[0] : updated;
          if (!row?.id) {
            loadConvenors(q, activeFilters);
            return;
          }
          setRows((prev) =>
            prev.map((item) => (String(item.id) === String(row.id) ? row : item)),
          );
          setViewRow((prev) =>
            prev && String(prev.id) === String(row.id) ? row : prev,
          );
        }}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete member?"
        description={getDeleteDescription(deleteTarget?.name)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </PageShell>
  );
};

export default SportsConvenors;
