import { Navigate } from "react-router-dom";
import { useSelector } from "react-redux";

const PrivateRoute = ({ children, adminOnly = false, roles }) => {
  const { loggedIn, user } = useSelector((state) => state.auth);
  const role = String(user?.role || "").toLowerCase();

  if (!loggedIn) {
    return <Navigate to="/login" replace />;
  }

  if (adminOnly && role !== "admin") {
    return <Navigate to="/dashboard" replace />;
  }

  if (
    Array.isArray(roles) &&
    roles.length > 0 &&
    !roles.map((item) => String(item).toLowerCase()).includes(role)
  ) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

export default PrivateRoute;
