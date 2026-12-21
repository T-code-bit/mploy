import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

export type UserRole = "job_seeker" | "employer" | "admin";

/**
 * Pure route-guard decision.
 * - No resolved role can access nothing.
 * - Admins may access every route.
 * - With no `requiredRole`, any authenticated role may access the route.
 * - `requiredRole="job_seeker"` allows job seekers and employers (employers
 *   may use job-seeker areas such as the CV builder), but never the reverse.
 * - `requiredRole="employer"` / `"admin"` are exact matches (plus admin).
 *   In particular, an employer must NOT pass an admin guard.
 */
export const canAccess = (
  role: UserRole | null | undefined,
  requiredRole?: UserRole,
): boolean => {
  if (!role) return false;
  if (role === "admin") return true;
  if (!requiredRole) return true;
  if (requiredRole === "job_seeker") return role === "job_seeker" || role === "employer";
  return role === requiredRole;
};

export const homeForRole = (role: UserRole | null | undefined): string => {
  if (role === "admin") return "/admin";
  if (role === "employer") return "/employer";
  return "/dashboard";
};

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: UserRole;
}

const ProtectedRoute = ({ children, requiredRole }: ProtectedRouteProps) => {
  const { user, userRole, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background" role="status" aria-label="Loading">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (!user) {
    const from = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to="/auth" replace state={{ from }} />;
  }

  // AuthContext resolves a role (defaulting to job_seeker) with a timeout, so
  // a null role here is treated as least-privileged rather than spinning
  // forever. It can never satisfy employer/admin guards.
  const effectiveRole: UserRole = userRole ?? "job_seeker";

  if (!canAccess(effectiveRole, requiredRole)) {
    return <Navigate to={homeForRole(effectiveRole)} replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
