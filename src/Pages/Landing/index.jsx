import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@mui/material";
import PageShell from "../../Component/Common/PageShell";
import { getPublishedOlympiads } from "../../util/olympiadApi";

const Landing = () => {
  const navigate = useNavigate();
  const [olympiads, setOlympiads] = useState([]);

  useEffect(() => {
    getPublishedOlympiads()
      .then((data) => setOlympiads(Array.isArray(data) ? data.slice(0, 3) : []))
      .catch(() => setOlympiads([]));
  }, []);

  return (
    <PageShell dense>
      <section className="relative overflow-hidden rounded-shell bg-hero-brand px-6 py-14 text-white shadow-raised sm:px-12 sm:py-20">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "radial-gradient(circle at 18% 22%, rgba(255,255,255,0.16), transparent 34%), radial-gradient(circle at 82% 12%, rgba(196,163,90,0.22), transparent 32%)",
          }}
        />
        <div className="relative max-w-2xl">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.28em] text-white/75">
            Spandan Olympiad
          </p>
          <h1 className="sp-display mb-4 text-4xl sm:text-5xl">
            Register. Compete. Shine.
          </h1>
          <p className="mb-8 max-w-xl text-base text-white/80 sm:text-lg">
            A focused portal for school olympiad registration — clear forms,
            live seat tracking, and instant confirmation codes.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="contained"
              onClick={() => navigate("/olympiads")}
              sx={{
                backgroundColor: "#fff",
                color: "#6b1a78",
                "&:hover": { backgroundColor: "#f4eaf6" },
              }}
            >
              Browse olympiads
            </Button>
            <Button
              variant="outlined"
              onClick={() => navigate("/signup")}
              sx={{
                color: "#fff",
                borderColor: "rgba(255,255,255,0.4)",
                "&:hover": {
                  borderColor: "#fff",
                  background: "rgba(255,255,255,0.08)",
                },
              }}
            >
              Create account
            </Button>
          </div>
        </div>
      </section>

      <section className="mt-12">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="sp-display text-2xl text-ink">Open now</h2>
            <p className="text-sm text-ink-muted">
              Published olympiads accepting registrations
            </p>
          </div>
          <Button onClick={() => navigate("/olympiads")}>View all</Button>
        </div>

        {olympiads.length === 0 ? (
          <div className="rounded-card border border-dashed border-line bg-surface/70 px-6 py-10 text-center text-ink-muted">
            No published olympiads yet. Seed the backend or add one from admin.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {olympiads.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(`/register/${item.slug || item.id}`)}
                className="rounded-card border border-line bg-surface p-5 text-left shadow-card transition hover:-translate-y-0.5 hover:border-primary hover:shadow-raised"
              >
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-primary">
                  {item.category}
                </p>
                <h3 className="sp-display mb-2 text-xl text-ink">
                  {item.title}
                </h3>
                <p className="line-clamp-3 text-sm text-ink-muted">
                  {item.description || "Open for registration."}
                </p>
              </button>
            ))}
          </div>
        )}
      </section>
    </PageShell>
  );
};

export default Landing;
