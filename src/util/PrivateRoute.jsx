import { Navigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { homePathForRole, normalizeRole } from "./roles";

const PrivateRoute = ({ children, adminOnly = false, roles }) => {
  const { loggedIn, user } = useSelector((state) => state.auth);
  const role = normalizeRole(user?.role);
  const fallback = homePathForRole(role);

  if (!loggedIn) {
    return <Navigate to="/login" replace />;
  }

  if (adminOnly && role !== "admin") {
    return <Navigate to={fallback} replace />;
  }

  if (
    Array.isArray(roles) &&
    roles.length > 0 &&
    !roles.map((item) => normalizeRole(item)).includes(role)
  ) {
    return <Navigate to={fallback} replace />;
  }

  return children;
};

export default PrivateRoute;
