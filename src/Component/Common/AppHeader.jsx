import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { Button } from "@mui/material";
import { logout } from "../../store/authSlice";

const AppHeader = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { loggedIn, user } = useSelector((state) => state.auth);
  const isAdmin = String(user?.role || "").toLowerCase() === "admin";

  const onLogout = () => {
    dispatch(logout());
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--sp-border)]/80 bg-[#0B1F3A]/[0.92] text-white backdrop-blur-md">
      <div className="sp-container flex items-center justify-between gap-4 py-3">
        <Link to="/" className="flex items-center gap-3">
          <img src="/spandan.svg" alt="" className="h-9 w-9" />
          <div>
            <p className="sp-display text-lg leading-none tracking-wide">SPANDAN</p>
            <p className="text-[11px] uppercase tracking-[0.18em] text-white/70">
              Olympiad Portal
            </p>
          </div>
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-semibold md:flex">
          <Link to="/olympiads" className="hover:text-[var(--sp-gold-soft)]">
            Olympiads
          </Link>
          {loggedIn ? (
            <>
              <Link to="/dashboard" className="hover:text-[var(--sp-gold-soft)]">
                Dashboard
              </Link>
              {isAdmin ? (
                <>
                  <Link
                    to="/admin/olympiads"
                    className="hover:text-[var(--sp-gold-soft)]"
                  >
                    Manage
                  </Link>
                  <Link
                    to="/admin/registrations"
                    className="hover:text-[var(--sp-gold-soft)]"
                  >
                    Registrations
                  </Link>
                </>
              ) : null}
            </>
          ) : null}
        </nav>

        <div className="flex items-center gap-2">
          {loggedIn ? (
            <>
              <span className="hidden text-sm text-white/80 sm:inline">
                {user?.name}
              </span>
              <Button
                variant="outlined"
                size="small"
                onClick={onLogout}
                sx={{
                  color: "#fff",
                  borderColor: "rgba(255,255,255,0.35)",
                  "&:hover": { borderColor: "#fff", background: "rgba(255,255,255,0.08)" },
                }}
              >
                Logout
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="text"
                size="small"
                onClick={() => navigate("/login")}
                sx={{ color: "#fff" }}
              >
                Login
              </Button>
              <Button
                variant="contained"
                size="small"
                color="secondary"
                onClick={() => navigate("/signup")}
              >
                Sign up
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

export default AppHeader;
