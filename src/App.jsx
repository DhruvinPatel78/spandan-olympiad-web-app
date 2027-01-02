import { lazy, Suspense, useEffect, useLayoutEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { CssBaseline, ThemeProvider } from "@mui/material";
import theme from "./theme";
import PrivateRoute from "./util/PrivateRoute";
import ExportProvider from "./util/export/ExportProvider";
import { getCurrentUser } from "./util/authApi";
import { logout, setUser } from "./store/authSlice";
import Login from "./Pages/Login";
import ForgotPassword from "./Pages/ForgotPassword";
import InstallPrompt from "./Component/UI/InstallPrompt";
import PageLoader from "./Component/UI/PageLoader";
import PwaAutoLogout from "./util/PwaAutoLogout";
import { pruneListFilterStates } from "./util/listFilterStore";

const Dashboard = lazy(() => import("./Pages/Dashboard"));
const Profile = lazy(() => import("./Pages/Profile"));
const Users = lazy(() => import("./Pages/Users"));
const Players = lazy(() => import("./Pages/Players"));
const Teams = lazy(() => import("./Pages/Teams"));
const AddTeam = lazy(() => import("./Pages/Teams/AddTeam"));
const Accommodations = lazy(() => import("./Pages/Accommodations"));
const SportsConvenors = lazy(() => import("./Pages/SportsConvenors"));
const Tshirts = lazy(() => import("./Pages/Tshirts"));
const Visitors = lazy(() => import("./Pages/Visitors"));
const PaidVisitors = lazy(() => import("./Pages/PaidVisitors"));
const Travel = lazy(() => import("./Pages/Travel"));
const Meeting = lazy(() => import("./Pages/Meeting"));
const Events = lazy(() => import("./Pages/Events"));
const EventForm = lazy(() => import("./Pages/Events/EventForm"));
const Logs = lazy(() => import("./Pages/Logs"));
const LogDetails = lazy(() => import("./Pages/Logs/Details"));
const PublicMediaTeams = lazy(() => import("./Pages/PublicMedia"));
const PublicMediaTeamPlayers = lazy(() => import("./Pages/PublicMedia/TeamPlayers"));
const MyAccommodation = lazy(() => import("./Pages/MyAccommodation"));
const MyAccommodationTeams = lazy(() => import("./Pages/MyAccommodation/Teams"));
const MyAccommodationTeamDetail = lazy(
  () => import("./Pages/MyAccommodation/TeamDetail"),
);
const MyAccommodationVisitors = lazy(
  () => import("./Pages/MyAccommodation/Visitors"),
);
const MyAccommodationKarykartas = lazy(
  () => import("./Pages/MyAccommodation/Karykartas"),
);

const RootRedirect = () => {
  const { loggedIn } = useSelector((state) => state.auth);
  return <Navigate to={loggedIn ? "/dashboard" : "/login"} replace />;
};

// Clear persisted list filters once the user leaves that module's routes (list + add/edit/detail).
const RouteFilterGuard = () => {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    pruneListFilterStates(pathname);
  }, [pathname]);
  return null;
};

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
      <PwaAutoLogout />
      <RouteFilterGuard />
      <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/m/:token" element={<PublicMediaTeams />} />
        <Route
          path="/m/:token/teams/:teamId"
          element={<PublicMediaTeamPlayers />}
        />
        <Route path="/my-accommodation" element={<MyAccommodation />} />
        <Route
          path="/my-accommodation/teams"
          element={<MyAccommodationTeams />}
        />
        <Route
          path="/my-accommodation/teams/:teamId"
          element={<MyAccommodationTeamDetail />}
        />
        <Route
          path="/my-accommodation/visitors"
          element={<MyAccommodationVisitors />}
        />
        <Route
          path="/my-accommodation/karykartas"
          element={<MyAccommodationKarykartas />}
        />
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route
          path="/dashboard"
          element={
            <PrivateRoute>
              <Dashboard />
            </PrivateRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <PrivateRoute>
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
            <PrivateRoute
              roles={["admin", "manager", "accommodation_manager", "sports"]}
            >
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
          path="/sports-convenors"
          element={
            <PrivateRoute roles={["admin", "manager", "accommodation_manager"]}>
              <SportsConvenors />
            </PrivateRoute>
          }
        />
        <Route
          path="/tshirts"
          element={
            <PrivateRoute roles={["admin", "manager"]}>
              <Tshirts />
            </PrivateRoute>
          }
        />
        <Route
          path="/accommodations"
          element={
            <PrivateRoute
              roles={["admin", "manager", "accommodation_manager", "travel"]}
            >
              <Accommodations />
            </PrivateRoute>
          }
        />
        <Route
          path="/visitors"
          element={
            <PrivateRoute
              roles={[
                "admin",
                "manager",
                "accommodation_manager",
                "samaj",
                "travel",
              ]}
            >
              <Visitors />
            </PrivateRoute>
          }
        />
        <Route
          path="/paid-visitors"
          element={
            <PrivateRoute
              roles={[
                "admin",
                "manager",
                "accommodation_manager",
                "samaj",
                "travel",
              ]}
            >
              <PaidVisitors />
            </PrivateRoute>
          }
        />
        <Route
          path="/travel"
          element={
            <PrivateRoute
              roles={["admin", "manager", "accommodation_manager", "travel"]}
            >
              <Travel />
            </PrivateRoute>
          }
        />
        <Route
          path="/meeting"
          element={
            <PrivateRoute roles={["admin", "manager"]}>
              <Meeting />
            </PrivateRoute>
          }
        />
        <Route
          path="/events"
          element={
            <PrivateRoute roles={["admin", "manager", "sports"]}>
              <Events />
            </PrivateRoute>
          }
        />
        <Route
          path="/events/new"
          element={
            <PrivateRoute roles={["admin", "sports"]}>
              <EventForm />
            </PrivateRoute>
          }
        />
        <Route
          path="/events/:id/edit"
          element={
            <PrivateRoute roles={["admin", "sports"]}>
              <EventForm />
            </PrivateRoute>
          }
        />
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
        <Route path="*" element={<RootRedirect />} />
      </Routes>
      </Suspense>
      </ExportProvider>
    </ThemeProvider>
  );
}

export default App;
