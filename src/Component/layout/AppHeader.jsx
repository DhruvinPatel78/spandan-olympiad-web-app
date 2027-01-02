import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  Avatar,
  IconButton,
  Menu,
  MenuItem,
  Typography,
} from "@mui/material";
import { logout } from "../../store/authSlice";
const AppHeader = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const { loggedIn, user } = useSelector((state) => state.auth);
  const onPublicAccommodation = location.pathname.startsWith("/my-accommodation");
  const homePath = onPublicAccommodation
    ? "/my-accommodation"
    : loggedIn
      ? "/dashboard"
      : "/login";
  const [anchorEl, setAnchorEl] = useState(null);

  const initials = String(user?.name || "U")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  const menuItems = [
    { label: "Profile", path: "/profile" },
    { label: "Logout", action: "logout" },
  ];

  const onLogout = () => {
    dispatch(logout());
    navigate("/login");
  };

  const handleMenuItem = (item) => {
    setAnchorEl(null);
    if (item.action === "logout") {
      onLogout();
      return;
    }
    if (item.path) navigate(item.path);
  };

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-[1100] w-full bg-primary text-white shadow-none">
        <div className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 md:min-h-[72px] md:px-6">
          <Link
            to={homePath}
            className="flex min-w-0 items-center gap-3"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold leading-none tracking-wide md:text-lg">
                Kushal Neo Yuva Khel Mahotsav 2027
              </p>
              <p className="mt-0.5 text-[11px] uppercase tracking-[0.18em] text-white/70">
                Olympiad (7,8,9,10 Jan 2027)
              </p>
            </div>
          </Link>

          {loggedIn ? (
            <div className="flex shrink-0 items-center gap-3">
              <IconButton
                onClick={(e) => setAnchorEl(e.currentTarget)}
                aria-label="Open account menu"
                sx={{ p: 0 }}
              >
                <Avatar
                  sx={{
                    bgcolor: "#fff",
                    color: "#6b1a78",
                    fontWeight: 700,
                    width: 40,
                    height: 40,
                    fontSize: 15,
                  }}
                >
                  {initials || "U"}
                </Avatar>
              </IconButton>
            </div>
          ) : null}

          <Menu
            anchorEl={anchorEl}
            open={Boolean(anchorEl)}
            onClose={() => setAnchorEl(null)}
            anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
            transformOrigin={{ vertical: "top", horizontal: "right" }}
            sx={{
              mt: 1,
              "& .MuiPaper-root": {
                borderRadius: "10px",
                boxShadow: "0 8px 24px rgba(107, 26, 120, 0.12)",
                minWidth: 180,
                border: "1px solid #e8dde9",
              },
            }}
          >
            {menuItems.map((item) => (
              <MenuItem
                key={item.label}
                onClick={() => handleMenuItem(item)}
                sx={{ minHeight: 44, py: 1.25 }}
              >
                <Typography className="!text-sm !font-semibold !text-primary">
                  {item.label}
                </Typography>
              </MenuItem>
            ))}
          </Menu>
        </div>
      </header>
      <div aria-hidden className="min-h-[56px] md:min-h-[72px]" />
    </>
  );
};

export default AppHeader;
