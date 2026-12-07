import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { homePathForRole } from "../../util/roles";

/** Light chrome for the public events board and match details. */
export default function PublicShell({ children }) {
  const { loggedIn, user } = useSelector((state) => state.auth);
  const staffHome = homePathForRole(user?.role);

  return (
    <div className="min-h-dvh bg-surface-muted">
      <header className="sticky top-0 z-40 border-b border-line/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex min-h-[56px] max-w-5xl items-center justify-between gap-3 px-4 md:min-h-[64px] md:px-6">
          <Link to="/" className="min-w-0">
            <p className="truncate text-sm font-semibold leading-tight tracking-wide text-primary md:text-base">
              Kushal Neo Yuva Khel Mahotsav 2027
            </p>
            <p className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.16em] text-ink-muted">
              Live scoreboard
            </p>
          </Link>
          <Link
            to={loggedIn ? staffHome : "/login"}
            className="shrink-0 rounded-lg border border-primary/30 bg-primary-soft px-3 py-1.5 text-[12.5px] font-semibold text-primary transition-colors hover:bg-primary hover:text-white"
          >
            {loggedIn ? "Staff portal" : "Staff sign in"}
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl px-4 py-5 md:px-6 md:py-8">
        {children}
      </main>
    </div>
  );
}
