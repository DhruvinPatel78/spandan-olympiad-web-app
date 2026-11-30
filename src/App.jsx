import { useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { CssBaseline, ThemeProvider } from "@mui/material";
import theme from "./theme";
import PrivateRoute from "./util/PrivateRoute";
import { getCurrentUser } from "./util/authApi";
import { logout, setUser } from "./store/authSlice";
import Landing from "./Pages/Landing";
import Login from "./Pages/Login";
import Signup from "./Pages/Signup";
import Olympiads from "./Pages/Olympiads";
import Register from "./Pages/Register";
import Dashboard from "./Pages/Dashboard";
import AdminOlympiads from "./Pages/Admin/Olympiads";
import AdminRegistrations from "./Pages/Admin/Registrations";

function App() {
  const dispatch = useDispatch();
  const token = useSelector((state) => state.auth.token);

  useEffect(() => {
    if (!token) return;
    getCurrentUser()
      .then((user) => dispatch(setUser(user)))
      .catch(() => dispatch(logout()));
  }, [token, dispatch]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/olympiads" element={<Olympiads />} />
        <Route path="/register/:slug" element={<Register />} />
        <Route
          path="/dashboard"
          element={
            <PrivateRoute>
              <Dashboard />
            </PrivateRoute>
          }
        />
        <Route
          path="/admin/olympiads"
          element={
            <PrivateRoute adminOnly>
              <AdminOlympiads />
            </PrivateRoute>
          }
        />
        <Route
          path="/admin/registrations"
          element={
            <PrivateRoute adminOnly>
              <AdminRegistrations />
            </PrivateRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </ThemeProvider>
  );
}

export default App;
