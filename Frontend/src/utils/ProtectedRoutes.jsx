import { Navigate, Outlet } from "react-router-dom";
import { useSelector } from "react-redux";

function ProtectedRoute() {
  const currentUser =localStorage.getItem("user");

  return currentUser ? <Outlet /> : <Navigate to="/login" replace />;
}

export default ProtectedRoute;