import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, CircularProgress } from "@mui/material";
import PageShell from "../../Component/Common/PageShell";
import { getPublishedOlympiads } from "../../util/olympiadApi";

const formatDate = (value) => {
  if (!value) return "TBA";
  try {
    return new Date(value).toLocaleDateString();
  } catch {
    return "TBA";
  }
};

const Olympiads = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getPublishedOlympiads()
      .then((data) => setItems(Array.isArray(data) ? data : []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <PageShell>
      <div className="mb-8">
        <h1 className="sp-display text-3xl text-[var(--sp-navy)]">Olympiads</h1>
        <p className="text-[var(--sp-muted)]">
          Choose an event and complete registration in a few steps.
        </p>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <CircularProgress />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--sp-border)] bg-white/70 px-6 py-12 text-center text-[var(--sp-muted)]">
          No open olympiads right now.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <article
              key={item.id}
              className="flex flex-col rounded-2xl border border-[var(--sp-border)] bg-white p-6 shadow-sm"
            >
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--sp-teal)]">
                {item.category} · Grades {item.gradeFrom}-{item.gradeTo}
              </p>
              <h2 className="sp-display mb-2 text-2xl text-[var(--sp-navy)]">
                {item.title}
              </h2>
              <p className="mb-4 flex-1 text-sm text-[var(--sp-muted)]">
                {item.description || "Open for registration."}
              </p>
              <div className="mb-4 grid grid-cols-2 gap-2 text-sm">
                <div>
                  <p className="text-[var(--sp-muted)]">Exam date</p>
                  <p className="font-semibold">{formatDate(item.examDate)}</p>
                </div>
                <div>
                  <p className="text-[var(--sp-muted)]">Fee</p>
                  <p className="font-semibold">
                    {item.registrationFee > 0 ? `₹${item.registrationFee}` : "Free"}
                  </p>
                </div>
              </div>
              <Button
                variant="contained"
                color="secondary"
                onClick={() => navigate(`/register/${item.slug || item.id}`)}
              >
                Register
              </Button>
            </article>
          ))}
        </div>
      )}
    </PageShell>
  );
};

export default Olympiads;
