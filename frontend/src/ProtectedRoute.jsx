import { Navigate, Outlet } from "react-router-dom";
import { PuffLoader } from "react-spinners";
import { useAuth } from "@/UserContext";

const ProtectedRoute = ({ requiredRole }) => {
  const { user, loading, role } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <PuffLoader color="#1d5921" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/role" replace />;
  }

  if (requiredRole && role !== requiredRole) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
