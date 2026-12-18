import { useCallback, useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { useFormik } from "formik";
import * as Yup from "yup";
import AddIcon from "@mui/icons-material/Add";
import { PageShell } from "../../Component/layout";
import {
  Button,
  ConfirmModal,
  CustomInput,
  CustomSelect,
  DataTable,
  UserMobileCard,
  DetailModal,
  FormModal,
  FormSectionHeading,
  getDeleteDescription,
  PageHeader,
  SearchToolbar,
  TableActions,
} from "../../Component/UI";
import {
  addUser,
  checkUsername,
  deleteUsers,
  listUsers,
  updateUser,
} from "../../util/userApi";
import { useExportRegistration } from "../../util/export/exportContext";
import usePagination, { getListSeed } from "../../util/usePagination";
import useRowSelection from "../../util/useRowSelection";
import {
  PORTAL_USER_ROLE_OPTIONS,
  roleLabel,
} from "../../util/roles";

const PORTAL_USER_TYPES = PORTAL_USER_ROLE_OPTIONS.map(
  (option) => option.value,
);

const buildAutoUserName = (firstName = "", lastName = "") => {
  const first = String(firstName || "").trim();
  const last = String(lastName || "").trim();
  if (!first || !last) return "";
  return `${first}${last}`.toLowerCase().replace(/[^a-z0-9._-]/g, "");
};

const emptyForm = {
  firstName: "",
  lastName: "",
  userName: "",
  mobile: "",
  city: "",
  userType: "manager",
  password: "",
};

const Users = () => {
  const { user: currentUser } = useSelector((state) => state.auth);
  const isAdmin = String(currentUser?.role || "").toLowerCase() === "admin";
  const listSeed = getListSeed(listUsers, { staffOnly: true });
  const [rows, setRows] = useState(listSeed.rows);
  const [total, setTotal] = useState(listSeed.total);
  const [loading, setLoading] = useState(!listSeed.hit);
  const [open, setOpen] = useState(false);
  const [editingRow, setEditingRow] = useState(null);
  const [viewRow, setViewRow] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [usernameManual, setUsernameManual] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState({
    state: "idle",
    message: "",
  });
  const [q, setQ] = useState("");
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
    module: "users",
    selectedIds,
    params: appliedParams,
    total,
  });

  const loadUsers = useCallback(
    async (
      search = "",
      nextPage = pageRef.current,
      nextLimit = limitRef.current,
    ) => {
      setError("");
      try {
        const params = {
          staffOnly: true,
          q: search || undefined,
        };
        const result = await loadPage(listUsers, params, nextPage, nextLimit, {
          setLoading,
        });
        if (result.aborted) return;
        setAppliedParams(params);
        setRows(result.rows);
        setTotal(result.total);
      } catch (err) {
        setError(err.response?.data?.message || "Could not load users.");
        setRows([]);
        setTotal(0);
      }
    },
    [limitRef, loadPage, pageRef],
  );

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const closeForm = () => {
    setOpen(false);
    setEditingRow(null);
    setUsernameManual(false);
    setUsernameStatus({ state: "idle", message: "" });
    setError("");
  };

  const openCreate = () => {
    setEditingRow(null);
    setUsernameManual(false);
    setUsernameStatus({ state: "idle", message: "" });
    formik.resetForm({ values: emptyForm });
    setError("");
    setOpen(true);
  };

  const openEdit = (row) => {
    if (!isAdmin) return;
    setEditingRow(row);
    setUsernameManual(true);
    setUsernameStatus({ state: "idle", message: "" });
    formik.resetForm({
      values: {
        firstName: row.firstName || "",
        lastName: row.lastName || "",
        userName: row.userName || "",
        mobile: row.mobile || "",
        city: row.city || "",
        userType: row.userType || row.role || "manager",
        password: "",
      },
    });
    setError("");
    setOpen(true);
  };

  const validationSchema = useMemo(
    () =>
      Yup.object({
        firstName: Yup.string().required("Required"),
        lastName: Yup.string().required("Required"),
        userName: Yup.string()
          .trim()
          .matches(
            /^[a-zA-Z0-9._-]{3,}$/,
            "Min 3 chars (letters, numbers, ., _, -)",
          )
          .required("Required"),
        mobile: Yup.string()
          .matches(/^\d{10}$/, "Enter a valid 10-digit mobile number")
          .required("Required"),
        city: Yup.string().required("Required"),
        userType: Yup.string()
          .oneOf(PORTAL_USER_TYPES, "Select a valid user type")
          .required("Required"),
        password: editingRow
          ? Yup.string().test(
              "optional-min",
              "Min 6 characters",
              (value) => !value || value.length >= 6,
            )
          : Yup.string().min(6, "Min 6 characters").required("Required"),
      }),
    [editingRow, PORTAL_USER_TYPES],
  );

  const formik = useFormik({
    initialValues: emptyForm,
    validateOnMount: true,
    validationSchema,
    onSubmit: async (values, { setSubmitting, resetForm }) => {
      if (editingRow && !isAdmin) {
        setError("Admin access required.");
        setSubmitting(false);
        return;
      }
      const nextUserName = values.userName.trim().toLowerCase();
      if (usernameStatus.state === "exists") {
        setSubmitting(false);
        return;
      }
      setError("");
      try {
        const availability = await checkUsername(nextUserName, editingRow?.id);
        if (availability?.exists) {
          setUsernameStatus({ state: "exists", message: "Username exists" });
          setSubmitting(false);
          return;
        }
        setUsernameStatus({ state: "available", message: "Username available" });

        const payload = {
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
          userName: nextUserName,
          mobile: values.mobile.trim(),
          city: values.city.trim(),
          userType: values.userType,
        };
        if (values.password) {
          payload.password = values.password;
        }

        if (editingRow) {
          await updateUser(editingRow.id, payload);
        } else {
          await addUser({ ...payload, password: values.password });
        }
        resetForm({ values: emptyForm });
        closeForm();
        await loadUsers(q);
      } catch (err) {
        const msg = err.response?.data?.message || "Could not save user.";
        if (msg === "Username exists") {
          setUsernameStatus({ state: "exists", message: "Username exists" });
        } else {
          setError(msg);
        }
      } finally {
        setSubmitting(false);
      }
    },
  });

  const validateUserForm = formik.validateForm;
  useEffect(() => {
    if (open) {
      validateUserForm();
    }
  }, [open, editingRow, validateUserForm]);

  useEffect(() => {
    if (!open) return;
    const candidate = String(formik.values.userName || "").trim().toLowerCase();
    if (!candidate || !/^[a-zA-Z0-9._-]{3,}$/.test(candidate)) {
      setUsernameStatus({ state: "idle", message: "" });
      return;
    }

    let cancelled = false;
    setUsernameStatus({ state: "checking", message: "Checking username..." });
    const timer = setTimeout(async () => {
      try {
        const res = await checkUsername(candidate, editingRow?.id);
        if (cancelled) return;
        setUsernameStatus(
          res?.exists
            ? { state: "exists", message: "Username unavailable" }
            : { state: "available", message: "Username available" },
        );
      } catch {
        if (!cancelled) {
          setUsernameStatus({ state: "idle", message: "" });
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, formik.values.userName, editingRow?.id]);

  const handleDelete = async () => {
    if (!isAdmin || !deleteTarget?.id) return;
    setError("");
    try {
      await deleteUsers([deleteTarget.id]);
      setDeleteTarget(null);
      await loadUsers(q);
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete user.");
      setDeleteTarget(null);
    }
  };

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
      key: "userName",
      label: "Username",
      render: (row) => row.userName || "—",
    },
    {
      key: "mobile",
      label: "Mobile",
      render: (row) => row.mobile || "—",
    },
    { key: "city", label: "City" },
    {
      key: "userType",
      label: "User type",
      render: (row) => roleLabel(row.userType || row.role),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => (row.active === false ? "Inactive" : "Active"),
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
          disableDelete={String(row.id) === String(currentUser?.id)}
          deleteTooltip={
            String(row.id) === String(currentUser?.id)
              ? "You cannot delete your own account"
              : "Delete"
          }
        />
      ),
    },
  ];

  const deleteName =
    deleteTarget &&
    `${deleteTarget.firstName || deleteTarget.name || ""} ${
      deleteTarget.lastName || ""
    }`.trim();

  const viewName = viewRow
    ? `${viewRow.firstName || viewRow.name || ""} ${viewRow.lastName || ""}`.trim()
    : "";

  const viewItems = viewRow
    ? [
        { label: "First name", value: viewRow.firstName || "—" },
        { label: "Last name", value: viewRow.lastName || "—" },
        { label: "Username", value: viewRow.userName || "—" },
        { label: "Mobile", value: viewRow.mobile || "—" },
        { label: "City", value: viewRow.city || "—" },
        {
          label: "User type",
          value: roleLabel(viewRow.userType || viewRow.role),
        },
        {
          label: "Status",
          value: viewRow.active === false ? "Inactive" : "Active",
        },
        {
          label: "Allowed",
          value: viewRow.allowed === false ? "No" : "Yes",
        },
        {
          label: "Created",
          value: viewRow.createdAt
            ? new Date(viewRow.createdAt).toLocaleString()
            : "—",
        },
        {
          label: "Updated",
          value: viewRow.updatedAt
            ? new Date(viewRow.updatedAt).toLocaleString()
            : "—",
        },
      ]
    : [];

  return (
    <PageShell>
      <PageHeader
        title="Users"
        description={`${total} total users`}
        actions={
          <div className="flex flex-wrap gap-2">
            {isAdmin ? (
              <Button icon={<AddIcon fontSize="small" />} onClick={openCreate}>
                Add user
              </Button>
            ) : null}
          </div>
        }
      />

      <SearchToolbar
        exportable
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onApply={() => loadUsers(q, 1)}
        onReset={() => {
          setQ("");
          loadUsers("", 1);
        }}
      />

      {error && !open ? (
        <p className="mb-3 text-sm text-red-600">{error}</p>
      ) : null}

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        loadingText="Loading users..."
        emptyText="No users found."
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
          onPageChange: (nextPage) => loadUsers(q, nextPage),
          onLimitChange: (nextLimit) => loadUsers(q, 1, nextLimit),
        }}
        renderMobileCard={(row, selection) => {
          const isSelf = String(row.id) === String(currentUser?.id);
          return (
            <UserMobileCard
              user={row}
              isAdmin={isAdmin}
              selected={Boolean(selection?.selected)}
              onToggleSelect={selection?.toggle}
              onView={() => setViewRow(row)}
              onEdit={() => openEdit(row)}
              onDelete={() => setDeleteTarget(row)}
              disableDelete={isSelf}
              deleteTooltip={
                isSelf ? "You cannot delete your own account" : "Delete"
              }
            />
          );
        }}
      />

      <FormModal
        open={open}
        onClose={closeForm}
        title={editingRow ? "Edit user" : "Add user"}
        maxWidth="520px"
        footer={
          <>
            <Button variant="secondary" onClick={closeForm}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="user-form"
              disabled={
                !formik.isValid ||
                usernameStatus.state === "exists" ||
                usernameStatus.state === "checking"
              }
              loading={formik.isSubmitting}
            >
              {editingRow ? "Update user" : "Save user"}
            </Button>
          </>
        }
      >
        <form
          id="user-form"
          onSubmit={formik.handleSubmit}
          autoComplete="off"
          className="flex flex-col gap-5"
        >
          {error ? <p className="text-sm text-red-600">{error}</p> : null}

          <div className="flex flex-col gap-3">
            <FormSectionHeading title="Account details" />
            <div className="grid gap-3 sm:grid-cols-2">
              <CustomInput
                label="First name"
                name="firstName"
                placeholder="e.g. Riya"
                autoComplete="off"
                value={formik.values.firstName}
                onChange={(e) => {
                  const nextFirst = e.target.value;
                  formik.setFieldValue("firstName", nextFirst);
                  if (!editingRow && !usernameManual) {
                    formik.setFieldValue(
                      "userName",
                      buildAutoUserName(nextFirst, formik.values.lastName),
                    );
                  }
                }}
                onBlur={formik.handleBlur}
                error={formik.touched.firstName && formik.errors.firstName}
                helperText={formik.touched.firstName && formik.errors.firstName}
                required
              />
              <CustomInput
                label="Last name"
                name="lastName"
                placeholder="e.g. Shah"
                autoComplete="off"
                value={formik.values.lastName}
                onChange={(e) => {
                  const nextLast = e.target.value;
                  formik.setFieldValue("lastName", nextLast);
                  if (!editingRow && !usernameManual) {
                    formik.setFieldValue(
                      "userName",
                      buildAutoUserName(formik.values.firstName, nextLast),
                    );
                  }
                }}
                onBlur={formik.handleBlur}
                error={formik.touched.lastName && formik.errors.lastName}
                helperText={formik.touched.lastName && formik.errors.lastName}
                required
              />
            </div>
            <CustomInput
              label="Username"
              name="userName"
              autoComplete="off"
              placeholder="Auto-created from first + last name"
              value={formik.values.userName}
              onChange={(e) => {
                const nextValue = e.target.value;
                setUsernameManual(Boolean(nextValue.trim()));
                formik.handleChange(e);
              }}
              onBlur={formik.handleBlur}
              error={
                (formik.touched.userName && formik.errors.userName) ||
                (usernameStatus.state === "exists" ? usernameStatus.message : "")
              }
              success={usernameStatus.state === "available"}
              helperText={
                (formik.touched.userName && formik.errors.userName) ||
                usernameStatus.message ||
                "Auto-created from first name + last name"
              }
              required
            />
            <CustomInput
              label={editingRow ? "Password (optional)" : "Password"}
              name="password"
              type="password"
              placeholder={
                editingRow ? "Leave blank to keep current" : "Min 6 characters"
              }
              autoComplete="new-password"
              value={formik.values.password}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.password && formik.errors.password}
              helperText={
                (formik.touched.password && formik.errors.password) ||
                (editingRow ? "Leave blank to keep current password" : "")
              }
              required={!editingRow}
            />
          </div>

          <div className="flex flex-col gap-3">
            <FormSectionHeading title="Contact & role" />
            <div className="grid gap-3 sm:grid-cols-2">
              <CustomInput
                label="Mobile"
                name="mobile"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                placeholder="10-digit mobile number"
                autoComplete="off"
                value={formik.values.mobile}
                onChange={(event) => {
                  formik.setFieldValue(
                    "mobile",
                    String(event.target.value || "").replace(/\D/g, "").slice(0, 10),
                  );
                }}
                onBlur={formik.handleBlur}
                error={formik.touched.mobile && formik.errors.mobile}
                helperText={formik.touched.mobile && formik.errors.mobile}
                required
              />
              <CustomInput
                label="City"
                name="city"
                placeholder="e.g. Ahmedabad"
                autoComplete="off"
                value={formik.values.city}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                error={formik.touched.city && formik.errors.city}
                helperText={formik.touched.city && formik.errors.city}
                required
              />
            </div>
            <CustomSelect
              label="User type"
              name="userType"
              value={formik.values.userType}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.userType && formik.errors.userType}
              helperText={formik.touched.userType && formik.errors.userType}
              options={PORTAL_USER_ROLE_OPTIONS}
              required
            />
          </div>
        </form>
      </FormModal>

      <DetailModal
        open={Boolean(viewRow)}
        onClose={() => setViewRow(null)}
        title={viewName || "User details"}
        items={viewItems}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete user?"
        description={getDeleteDescription(deleteName)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </PageShell>
  );
};

export default Users;
