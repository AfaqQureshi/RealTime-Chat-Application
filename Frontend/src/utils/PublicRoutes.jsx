import { Navigate, Outlet } from "react-router-dom";
import { useSelector } from "react-redux";

function PublicRoutes() {
  const currentUser =localStorage.getItem("user");

   return currentUser ? <Navigate to="/" replace /> : <Outlet />;
}

export default PublicRoutes;