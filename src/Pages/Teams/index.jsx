import { useMemo, useState } from "react";
import { useFormik } from "formik";
import * as Yup from "yup";
import AddIcon from "@mui/icons-material/Add";
import { PageShell } from "../../Component/layout";
import {
  Button,
  CustomInput,
  DataTable,
  FormModal,
  PageHeader,
  SearchToolbar,
} from "../../Component/UI";

const dummyTeams = [
  {
    id: 1,
    teamName: "Spandan Warriors",
    sponsor: "Yuva Sports Club",
    region: "North",
    council: "Ahmedabad",
    captain: "Aarav Patel",
    viceCaptain: "Rohan Mehta",
    contactPersonName: "Nilesh Shah",
    contactPersonNumber: "9876501234",
    players: ["Aarav Patel", "Rohan Mehta", "Kabir Joshi"],
  },
  {
    id: 2,
    teamName: "Surat Strikers",
    sponsor: "City Sports",
    region: "South",
    council: "Surat",
    captain: "Diya Shah",
    viceCaptain: "Neha Desai",
    contactPersonName: "Priya Shah",
    contactPersonNumber: "9123456780",
    players: ["Diya Shah", "Neha Desai"],
  },
];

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
  const [rows, setRows] = useState(dummyTeams);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) =>
      [
        row.teamName,
        row.sponsor,
        row.region,
        row.council,
        row.captain,
        row.viceCaptain,
        row.contactPersonName,
      ]
        .join(" ")
        .toLowerCase()
        .includes(term),
    );
  }, [q, rows]);

  const formik = useFormik({
    initialValues: emptyForm,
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
    onSubmit: (values, { resetForm, setSubmitting }) => {
      const players = values.playersText
        .split(",")
        .map((name) => name.trim())
        .filter(Boolean);
      setRows((prev) => [
        {
          id: Date.now(),
          teamName: values.teamName,
          sponsor: values.sponsor,
          region: values.region,
          council: values.council,
          captain: values.captain,
          viceCaptain: values.viceCaptain,
          contactPersonName: values.contactPersonName,
          contactPersonNumber: values.contactPersonNumber,
          players,
        },
        ...prev,
      ]);
      resetForm({ values: emptyForm });
      setOpen(false);
      setSubmitting(false);
    },
  });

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
  ];

  return (
    <PageShell>
      <PageHeader
        title="Teams"
        description={`${filtered.length} total teams`}
        actions={
          <Button
            icon={<AddIcon fontSize="small" />}
            onClick={() => {
              formik.resetForm({ values: emptyForm });
              setOpen(true);
            }}
          >
            Add team
          </Button>
        }
      />

      <SearchToolbar
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onApply={() => {}}
        onReset={() => setQ("")}
      />

      <DataTable columns={columns} rows={filtered} emptyText="No teams found." />

      <FormModal
        open={open}
        onClose={() => setOpen(false)}
        title="Add team"
        maxWidth="720px"
      >
        <form onSubmit={formik.handleSubmit} className="flex flex-col gap-3">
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
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={formik.isSubmitting}>
              Save team
            </Button>
          </div>
        </form>
      </FormModal>
    </PageShell>
  );
};

export default Teams;
