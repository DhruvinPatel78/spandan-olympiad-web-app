import { Navigate } from "react-router-dom";
import { useSelector } from "react-redux";

const PrivateRoute = ({ children, adminOnly = false }) => {
  const { loggedIn, user } = useSelector((state) => state.auth);

  if (!loggedIn) {
    return <Navigate to="/login" replace />;
  }

  if (adminOnly && String(user?.role || "").toLowerCase() !== "admin") {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

export default PrivateRoute;
