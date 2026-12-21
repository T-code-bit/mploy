import { describe, it, expect } from "vitest";
import { canAccess, homeForRole } from "@/components/ProtectedRoute";

describe("canAccess", () => {
  it("denies when no role is resolved", () => {
    expect(canAccess(null)).toBe(false);
    expect(canAccess(undefined)).toBe(false);
    expect(canAccess(null, "job_seeker")).toBe(false);
  });

  it("admin may access every route", () => {
    expect(canAccess("admin")).toBe(true);
    expect(canAccess("admin", "job_seeker")).toBe(true);
    expect(canAccess("admin", "employer")).toBe(true);
    expect(canAccess("admin", "admin")).toBe(true);
  });

  it("employer must NOT pass the admin guard", () => {
    expect(canAccess("employer", "admin")).toBe(false);
  });

  it("job seeker must not pass employer or admin guards", () => {
    expect(canAccess("job_seeker", "employer")).toBe(false);
    expect(canAccess("job_seeker", "admin")).toBe(false);
  });

  it("employer may use job-seeker routes; job seeker may use their own", () => {
    expect(canAccess("employer", "job_seeker")).toBe(true);
    expect(canAccess("job_seeker", "job_seeker")).toBe(true);
    expect(canAccess("employer", "employer")).toBe(true);
  });

  it("any authenticated role passes an unguarded protected route", () => {
    expect(canAccess("job_seeker")).toBe(true);
    expect(canAccess("employer")).toBe(true);
  });
});

describe("homeForRole", () => {
  it("routes each role to its home", () => {
    expect(homeForRole("admin")).toBe("/admin");
    expect(homeForRole("employer")).toBe("/employer");
    expect(homeForRole("job_seeker")).toBe("/dashboard");
    expect(homeForRole(null)).toBe("/dashboard");
  });
});
