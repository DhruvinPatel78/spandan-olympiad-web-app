import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
} from "@mui/material";
import PageShell from "../../../Component/Common/PageShell";
import StatusChip from "../../../Component/UI/StatusChip";
import {
  getRegistrationList,
  updateRegistration,
} from "../../../util/registrationApi";

const AdminRegistrations = () => {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = async () => {
    try {
      const result = await getRegistrationList({
        page: 1,
        limit: 50,
        q: q || undefined,
        status: status || undefined,
      });
      setRows(result?.data || []);
      setTotal(result?.total || 0);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not load registrations.");
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const patchStatus = async (id, nextStatus) => {
    setBusyId(id);
    setError("");
    try {
      await updateRegistration(id, { status: nextStatus });
      await load();
    } catch (err) {
      setError(err?.response?.data?.message || "Update failed.");
    } finally {
      setBusyId("");
    }
  };

  return (
    <PageShell>
      <div className="mb-6">
        <h1 className="sp-display text-3xl text-[var(--sp-navy)]">Registrations</h1>
        <p className="text-[var(--sp-muted)]">{total} total submissions</p>
      </div>

      <div className="mb-4 flex flex-wrap gap-3">
        <TextField
          size="small"
          label="Search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          sx={{ minWidth: 220 }}
        />
        <TextField
          select
          size="small"
          label="Status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          sx={{ minWidth: 160 }}
        >
          <MenuItem value="">All</MenuItem>
          {["pending", "confirmed", "cancelled", "rejected"].map((s) => (
            <MenuItem key={s} value={s}>
              {s}
            </MenuItem>
          ))}
        </TextField>
        <Button variant="contained" onClick={load}>
          Apply
        </Button>
      </div>

      {error ? (
        <Alert severity="error" className="mb-4">
          {error}
        </Alert>
      ) : null}

      <Paper elevation={0} sx={{ border: "1px solid var(--sp-border)", overflow: "auto" }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Code</TableCell>
              <TableCell>Student</TableCell>
              <TableCell>Olympiad</TableCell>
              <TableCell>School</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Payment</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id} hover>
                <TableCell>{row.registrationCode}</TableCell>
                <TableCell>
                  <div className="font-semibold">{row.studentName}</div>
                  <div className="text-xs text-[var(--sp-muted)]">{row.email}</div>
                </TableCell>
                <TableCell>{row.olympiad?.title || "-"}</TableCell>
                <TableCell>{row.schoolName}</TableCell>
                <TableCell>
                  <StatusChip value={row.status} />
                </TableCell>
                <TableCell>
                  <StatusChip value={row.paymentStatus} />
                </TableCell>
                <TableCell align="right">
                  <Button
                    size="small"
                    disabled={busyId === row.id || row.status === "confirmed"}
                    onClick={() => patchStatus(row.id, "confirmed")}
                  >
                    Confirm
                  </Button>
                  <Button
                    size="small"
                    color="error"
                    disabled={busyId === row.id || row.status === "rejected"}
                    onClick={() => patchStatus(row.id, "rejected")}
                  >
                    Reject
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    </PageShell>
  );
};

export default AdminRegistrations;
