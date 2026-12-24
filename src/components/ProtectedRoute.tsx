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
): boolean => canAccessRoles(role ? [role] : [], requiredRole);

/** Multi-hat guard: access if ANY held hat satisfies the requirement.
 * Admin passes everything; employer/seller hats never pass an admin guard;
 * job-seeker areas accept the job_seeker or employer hat. */
export const canAccessRoles = (
  roles: readonly UserRole[],
  requiredRole?: UserRole,
): boolean => {
  if (!roles.length) return false;
  if (roles.includes("admin")) return true;
  if (!requiredRole) return true;
  if (requiredRole === "job_seeker") return roles.includes("job_seeker") || roles.includes("employer");
  return roles.includes(requiredRole);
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
  const { user, userRole, roles, hats, loading, roleLoading } = useAuth();
  const location = useLocation();

  // Optimistic render for job-seeker/role-free areas once a session exists;
  // privileged areas still wait for the authoritative role lookup.
  if (loading || (user && roleLoading && (requiredRole === "employer" || requiredRole === "admin"))) {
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
  // Seller-only accounts hold no user_roles row yet: they may open
  // role-free routes (Profile, Seller Dashboard) but not job-seeker areas
  // until they self-activate that hat from Profile.
  const sellerOnly = hats.seller && !roles.length;
  const effectiveRole: UserRole = userRole ?? "job_seeker";
  const effectiveRoles: UserRole[] = roles.length ? roles : sellerOnly ? [] : [effectiveRole];

  if (sellerOnly && !requiredRole) return <>{children}</>;
  if (!canAccessRoles(effectiveRoles, requiredRole)) {
    return <Navigate to={sellerOnly ? "/profile" : homeForRole(effectiveRole)} replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
