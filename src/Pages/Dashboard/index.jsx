import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Alert, Button, CircularProgress, Paper } from "@mui/material";
import PageShell from "../../Component/Common/PageShell";
import StatusChip from "../../Component/UI/StatusChip";
import { getMyRegistrations } from "../../util/registrationApi";

const Dashboard = () => {
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getMyRegistrations()
      .then((data) => setRows(Array.isArray(data) ? data : []))
      .catch((err) =>
        setError(err?.response?.data?.message || "Could not load registrations."),
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <PageShell>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="sp-display text-3xl text-[var(--sp-navy)]">My registrations</h1>
          <p className="text-[var(--sp-muted)]">Track status and registration codes.</p>
        </div>
        <Button variant="contained" color="secondary" onClick={() => navigate("/olympiads")}>
          Register for another
        </Button>
      </div>

      {error ? <Alert severity="error">{error}</Alert> : null}
      {loading ? (
        <div className="flex justify-center py-16">
          <CircularProgress />
        </div>
      ) : rows.length === 0 ? (
        <Paper
          className="px-6 py-12 text-center"
          elevation={0}
          sx={{ border: "1px dashed var(--sp-border)" }}
        >
          <p className="mb-4 text-[var(--sp-muted)]">No registrations yet.</p>
          <Button onClick={() => navigate("/olympiads")}>Browse olympiads</Button>
        </Paper>
      ) : (
        <div className="grid gap-4">
          {rows.map((row) => (
            <Paper
              key={row.id}
              className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
              elevation={0}
              sx={{ border: "1px solid var(--sp-border)" }}
            >
              <div>
                <h2 className="sp-display text-xl text-[var(--sp-navy)]">
                  {row.olympiad?.title || "Olympiad"}
                </h2>
                <p className="text-sm text-[var(--sp-muted)]">
                  {row.studentName} · {row.schoolName} · Grade {row.grade}
                </p>
                <p className="mt-1 font-semibold text-[var(--sp-navy)]">
                  {row.registrationCode}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusChip value={row.status} />
                <StatusChip value={row.paymentStatus} />
              </div>
            </Paper>
          ))}
        </div>
      )}
    </PageShell>
  );
};

export default Dashboard;
