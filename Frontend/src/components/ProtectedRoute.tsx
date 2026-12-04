import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function ProtectedRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-2 bg-base-200 text-sm text-base-content/70">
        <span className="loading loading-spinner loading-sm" />
        Loading session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  return <Outlet />;
}

export function PublicOnlyRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-2 bg-base-200 text-sm text-base-content/70">
        <span className="loading loading-spinner loading-sm" />
        Loading session...
      </div>
    );
  }

  if (user) {
    return <Navigate to="/notebooks" replace />;
  }

  return <Outlet />;
}
