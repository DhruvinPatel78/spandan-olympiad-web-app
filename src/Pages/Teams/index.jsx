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
  DataTable,
  DetailModal,
  FormModal,
  getDeleteDescription,
  PageHeader,
  SearchToolbar,
  TableActions,
} from "../../Component/UI";
import {
  addTeam,
  deleteTeams,
  listTeams,
  updateTeam,
} from "../../util/teamApi";

const emptyForm = {
  teamName: "",
  sponsor: "",
  region: "",
  council: "",
  captain: "",
  viceCaptain: "",
  contactPersonName: "",
  contactPersonNumber: "",
  playersText: "",
};

const Teams = () => {
  const { user: currentUser } = useSelector((state) => state.auth);
  const isAdmin = String(currentUser?.role || "").toLowerCase() === "admin";
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [editingRow, setEditingRow] = useState(null);
  const [viewRow, setViewRow] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");

  const loadTeams = useCallback(async (search = "") => {
    setLoading(true);
    setError("");
    try {
      const res = await listTeams({
        q: search || undefined,
        limit: 100,
      });
      setRows(res.data || []);
      setTotal(res.total || 0);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load teams.");
      setRows([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTeams();
  }, [loadTeams]);

  const closeForm = () => {
    setOpen(false);
    setEditingRow(null);
    setError("");
  };

  const openCreate = () => {
    setEditingRow(null);
    formik.resetForm({ values: emptyForm });
    setError("");
    setOpen(true);
  };

  const openEdit = (row) => {
    if (!isAdmin) return;
    setEditingRow(row);
    formik.resetForm({
      values: {
        teamName: row.teamName || "",
        sponsor: row.sponsor || "",
        region: row.region || "",
        council: row.council || "",
        captain: row.captain || "",
        viceCaptain: row.viceCaptain || "",
        contactPersonName: row.contactPersonName || "",
        contactPersonNumber: row.contactPersonNumber || "",
        playersText: Array.isArray(row.players) ? row.players.join(", ") : "",
      },
    });
    setError("");
    setOpen(true);
  };

  const formik = useFormik({
    initialValues: emptyForm,
    validateOnMount: true,
    validationSchema: Yup.object({
      teamName: Yup.string().required("Required"),
      sponsor: Yup.string().required("Required"),
      region: Yup.string().required("Required"),
      council: Yup.string().required("Required"),
      captain: Yup.string().required("Required"),
      viceCaptain: Yup.string().required("Required"),
      contactPersonName: Yup.string().required("Required"),
      contactPersonNumber: Yup.string()
        .matches(/^(\+\d{1,3}[- ]?)?\d{10}$/, "Enter a valid mobile number")
        .required("Required"),
      playersText: Yup.string().required("Add at least one player"),
    }),
    onSubmit: async (values, { resetForm, setSubmitting }) => {
      if (editingRow && !isAdmin) {
        setError("Admin access required.");
        setSubmitting(false);
        return;
      }
      setError("");
      try {
        const players = values.playersText
          .split(",")
          .map((name) => name.trim())
          .filter(Boolean);
        const payload = {
          teamName: values.teamName.trim(),
          sponsor: values.sponsor.trim(),
          region: values.region.trim(),
          council: values.council.trim(),
          captain: values.captain.trim(),
          viceCaptain: values.viceCaptain.trim(),
          contactPersonName: values.contactPersonName.trim(),
          contactPersonNumber: values.contactPersonNumber.trim(),
          players,
        };

        if (editingRow) {
          await updateTeam(editingRow.id, payload);
        } else {
          await addTeam(payload);
        }

        resetForm({ values: emptyForm });
        closeForm();
        await loadTeams(q);
      } catch (err) {
        setError(err.response?.data?.message || "Could not save team.");
      } finally {
        setSubmitting(false);
      }
    },
  });

  const handleDelete = async () => {
    if (!isAdmin || !deleteTarget?.id) return;
    setError("");
    try {
      await deleteTeams([deleteTarget.id]);
      setDeleteTarget(null);
      await loadTeams(q);
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete team.");
      setDeleteTarget(null);
    }
  };

  const columns = [
    {
      key: "teamName",
      label: "Team name",
      render: (row) => (
        <span className="font-semibold text-primary">{row.teamName}</span>
      ),
    },
    { key: "sponsor", label: "Sponsor" },
    { key: "region", label: "Region" },
    { key: "council", label: "Council" },
    { key: "captain", label: "Captain" },
    { key: "viceCaptain", label: "Vice captain" },
    {
      key: "contact",
      label: "Contact person",
      render: (row) => (
        <div>
          <div>{row.contactPersonName}</div>
          <div className="text-xs text-ink-muted">
            {row.contactPersonNumber}
          </div>
        </div>
      ),
    },
    {
      key: "players",
      label: "Players",
      render: (row) => row.players?.length || 0,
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
        { label: "Team name", value: viewRow.teamName },
        { label: "Sponsor", value: viewRow.sponsor },
        { label: "Region", value: viewRow.region },
        { label: "Council", value: viewRow.council },
        { label: "Captain", value: viewRow.captain },
        { label: "Vice captain", value: viewRow.viceCaptain },
        { label: "Contact person", value: viewRow.contactPersonName },
        { label: "Contact number", value: viewRow.contactPersonNumber },
        {
          label: "Players",
          value: Array.isArray(viewRow.players)
            ? viewRow.players.join(", ")
            : "—",
          fullWidth: true,
        },
      ]
    : [];

  return (
    <PageShell>
      <PageHeader
        title="Teams"
        description={`${total} total teams`}
        actions={
          <Button icon={<AddIcon fontSize="small" />} onClick={openCreate}>
            Add team
          </Button>
        }
      />

      <SearchToolbar
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onApply={() => loadTeams(q)}
        onReset={() => {
          setQ("");
          loadTeams("");
        }}
      />

      {error && !open ? (
        <p className="mb-3 text-sm text-red-600">{error}</p>
      ) : null}

      <DataTable
        columns={columns}
        rows={rows}
        emptyText={loading ? "Loading teams..." : "No teams found."}
      />

      <FormModal
        open={open}
        onClose={closeForm}
        title={editingRow ? "Edit team" : "Add team"}
        maxWidth="720px"
      >
        <form onSubmit={formik.handleSubmit} className="flex flex-col gap-3">
          {error ? <p className="text-sm text-red-600">{error}</p> : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <CustomInput
              label="Team name"
              name="teamName"
              value={formik.values.teamName}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.teamName && formik.errors.teamName}
              helperText={formik.touched.teamName && formik.errors.teamName}
              required
            />
            <CustomInput
              label="Sponsor"
              name="sponsor"
              value={formik.values.sponsor}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.sponsor && formik.errors.sponsor}
              helperText={formik.touched.sponsor && formik.errors.sponsor}
              required
            />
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
              label="Captain"
              name="captain"
              value={formik.values.captain}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.captain && formik.errors.captain}
              helperText={formik.touched.captain && formik.errors.captain}
              required
            />
            <CustomInput
              label="Vice captain"
              name="viceCaptain"
              value={formik.values.viceCaptain}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.viceCaptain && formik.errors.viceCaptain}
              helperText={
                formik.touched.viceCaptain && formik.errors.viceCaptain
              }
              required
            />
            <CustomInput
              label="Contact person name"
              name="contactPersonName"
              value={formik.values.contactPersonName}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={
                formik.touched.contactPersonName &&
                formik.errors.contactPersonName
              }
              helperText={
                formik.touched.contactPersonName &&
                formik.errors.contactPersonName
              }
              required
            />
            <CustomInput
              label="Contact person number"
              name="contactPersonNumber"
              value={formik.values.contactPersonNumber}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={
                formik.touched.contactPersonNumber &&
                formik.errors.contactPersonNumber
              }
              helperText={
                formik.touched.contactPersonNumber &&
                formik.errors.contactPersonNumber
              }
              required
            />
          </div>
          <CustomInput
            label="Players"
            name="playersText"
            placeholder="Comma separated names"
            multiline
            rows={3}
            value={formik.values.playersText}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={formik.touched.playersText && formik.errors.playersText}
            helperText={
              (formik.touched.playersText && formik.errors.playersText) ||
              "Example: Aarav Patel, Rohan Mehta"
            }
            required
          />

          <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={closeForm}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!formik.isValid}
              loading={formik.isSubmitting}
            >
              {editingRow ? "Update team" : "Save team"}
            </Button>
          </div>
        </form>
      </FormModal>

      <DetailModal
        open={Boolean(viewRow)}
        onClose={() => setViewRow(null)}
        title={viewRow?.teamName || "Team details"}
        subtitle={viewRow?.sponsor}
        badge={
          viewRow
            ? `${Array.isArray(viewRow.players) ? viewRow.players.length : 0} players`
            : undefined
        }
        items={viewItems}
        maxWidth="640px"
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete team?"
        description={getDeleteDescription(deleteTarget?.teamName)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </PageShell>
  );
};

export default Teams;
