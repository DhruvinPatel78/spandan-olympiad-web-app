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
      <section className="relative overflow-hidden rounded-[28px] bg-[linear-gradient(135deg,#071526_0%,#0B1F3A_48%,#0F766E_100%)] px-6 py-14 text-white shadow-[var(--sp-shadow)] sm:px-12 sm:py-20">
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, rgba(212,160,23,0.35), transparent 35%), radial-gradient(circle at 80% 10%, rgba(255,255,255,0.12), transparent 30%)",
          }}
        />
        <div className="relative max-w-2xl">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.28em] text-[var(--sp-gold-soft)]">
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
              color="secondary"
              onClick={() => navigate("/olympiads")}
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
            <h2 className="sp-display text-2xl text-[var(--sp-navy)]">Open now</h2>
            <p className="text-sm text-[var(--sp-muted)]">
              Published olympiads accepting registrations
            </p>
          </div>
          <Button onClick={() => navigate("/olympiads")}>View all</Button>
        </div>

        {olympiads.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--sp-border)] bg-white/70 px-6 py-10 text-center text-[var(--sp-muted)]">
            No published olympiads yet. Seed the backend or add one from admin.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {olympiads.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(`/register/${item.slug || item.id}`)}
                className="rounded-2xl border border-[var(--sp-border)] bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--sp-teal)]">
                  {item.category}
                </p>
                <h3 className="sp-display mb-2 text-xl text-[var(--sp-navy)]">
                  {item.title}
                </h3>
                <p className="line-clamp-3 text-sm text-[var(--sp-muted)]">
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
