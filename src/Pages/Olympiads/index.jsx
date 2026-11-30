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
        <h1 className="sp-display text-3xl text-ink">Olympiads</h1>
        <p className="text-ink-muted">
          Choose an event and complete registration in a few steps.
        </p>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <CircularProgress />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-card border border-dashed border-line bg-surface/70 px-6 py-12 text-center text-ink-muted">
          No open olympiads right now.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <article
              key={item.id}
              className="flex flex-col rounded-card border border-line bg-surface p-6 shadow-card transition hover:border-primary/40"
            >
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-primary">
                {item.category} · Grades {item.gradeFrom}-{item.gradeTo}
              </p>
              <h2 className="sp-display mb-2 text-2xl text-ink">{item.title}</h2>
              <p className="mb-4 flex-1 text-sm text-ink-muted">
                {item.description || "Open for registration."}
              </p>
              <div className="mb-4 grid grid-cols-2 gap-2 text-sm">
                <div>
                  <p className="text-ink-muted">Exam date</p>
                  <p className="font-semibold text-ink">{formatDate(item.examDate)}</p>
                </div>
                <div>
                  <p className="text-ink-muted">Fee</p>
                  <p className="font-semibold text-ink">
                    {item.registrationFee > 0
                      ? `₹${item.registrationFee}`
                      : "Free"}
                  </p>
                </div>
              </div>
              <Button
                variant="contained"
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
