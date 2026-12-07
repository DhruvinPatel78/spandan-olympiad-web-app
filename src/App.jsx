import { useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { CssBaseline, ThemeProvider } from "@mui/material";
import theme from "./theme";
import PrivateRoute from "./util/PrivateRoute";
import ExportProvider from "./util/export/ExportProvider";
import { getCurrentUser } from "./util/authApi";
import { logout, setUser } from "./store/authSlice";
import Login from "./Pages/Login";
import ForgotPassword from "./Pages/ForgotPassword";
import Dashboard from "./Pages/Dashboard";
import Profile from "./Pages/Profile";
import Users from "./Pages/Users";
import Players from "./Pages/Players";
import Teams from "./Pages/Teams";
import AddTeam from "./Pages/Teams/AddTeam";
import Accommodations from "./Pages/Accommodations";
import Events from "./Pages/Events";
import EventForm from "./Pages/Events/EventForm";
import EventScorePage from "./Pages/Events/EventScorePage";
import PublicEventsList from "./Pages/Public/EventsList";
import PublicEventDetails from "./Pages/Public/EventDetails";
import Logs from "./Pages/Logs";
import LogDetails from "./Pages/Logs/Details";
import InstallPrompt from "./Component/UI/InstallPrompt";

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
      <ExportProvider>
      <InstallPrompt />
      <Routes>
        <Route path="/" element={<PublicEventsList />} />
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route
          path="/dashboard"
          element={
            <PrivateRoute roles={["admin", "manager"]}>
              <Dashboard />
            </PrivateRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <PrivateRoute roles={["admin", "manager", "scorer"]}>
              <Profile />
            </PrivateRoute>
          }
        />
        <Route
          path="/users"
          element={
            <PrivateRoute roles={["admin", "manager"]}>
              <Users />
            </PrivateRoute>
          }
        />
        <Route
          path="/players"
          element={
            <PrivateRoute roles={["admin", "manager"]}>
              <Players />
            </PrivateRoute>
          }
        />
        <Route
          path="/teams"
          element={
            <PrivateRoute roles={["admin", "manager"]}>
              <Teams />
            </PrivateRoute>
          }
        />
        <Route
          path="/teams/new"
          element={
            <PrivateRoute roles={["admin", "manager"]}>
              <AddTeam />
            </PrivateRoute>
          }
        />
        <Route
          path="/teams/:id/edit"
          element={
            <PrivateRoute roles={["admin"]}>
              <AddTeam />
            </PrivateRoute>
          }
        />
        <Route
          path="/accommodations"
          element={
            <PrivateRoute roles={["admin", "manager"]}>
              <Accommodations />
            </PrivateRoute>
          }
        />
        <Route
          path="/events"
          element={
            <PrivateRoute roles={["admin", "manager", "scorer"]}>
              <Events />
            </PrivateRoute>
          }
        />
        <Route
          path="/events/new"
          element={
            <PrivateRoute roles={["admin"]}>
              <EventForm />
            </PrivateRoute>
          }
        />
        <Route
          path="/events/:id/edit"
          element={
            <PrivateRoute roles={["admin"]}>
              <EventForm />
            </PrivateRoute>
          }
        />
        <Route
          path="/events/:id/score"
          element={
            <PrivateRoute roles={["admin", "manager", "scorer"]}>
              <EventScorePage />
            </PrivateRoute>
          }
        />
        <Route path="/events/:id" element={<PublicEventDetails />} />
        <Route
          path="/logs"
          element={
            <PrivateRoute adminOnly>
              <Logs />
            </PrivateRoute>
          }
        />
        <Route
          path="/logs/:id"
          element={
            <PrivateRoute adminOnly>
              <LogDetails />
            </PrivateRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </ExportProvider>
    </ThemeProvider>
  );
}

export default App;
