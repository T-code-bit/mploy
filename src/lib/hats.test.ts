import { describe, expect, it } from "vitest";
import { hatsFrom, switchableHats, isExistingEmailSignup, hatHome } from "./hats";
import { canAccessRoles } from "@/components/ProtectedRoute";

describe("multi-role hats", () => {
  it("one user can hold jobseeker + employer + seller hats", () => {
    const hats = hatsFrom(["job_seeker", "employer"], true);
    expect(hats).toEqual({ jobSeeker: true, employer: true, seller: true, admin: false });
    expect(switchableHats(hats)).toEqual(["job_seeker", "employer", "seller"]);
  });
  it("seller-only account has no jobseeker hat until self-activated (Cavin case)", () => {
    const hats = hatsFrom([], true);
    expect(hats).toEqual({ jobSeeker: false, employer: false, seller: true, admin: false });
    expect(switchableHats(hats)).toEqual(["seller"]);
    expect(hatsFrom(["job_seeker"], true).jobSeeker).toBe(true);
  });
  it("admin is never implied by other hats", () => {
    expect(hatsFrom(["job_seeker", "employer"], true).admin).toBe(false);
  });
  it("route guards use all hats, employer hat does not pass admin", () => {
    expect(canAccessRoles(["job_seeker", "employer"], "employer")).toBe(true);
    expect(canAccessRoles(["job_seeker", "employer"], "job_seeker")).toBe(true);
    expect(canAccessRoles(["job_seeker"], "employer")).toBe(false);
    expect(canAccessRoles(["job_seeker", "employer"], "admin")).toBe(false);
    expect(canAccessRoles(["admin"], "employer")).toBe(true);
  });
  it("existing email signup is detected for guidance, not duplication", () => {
    expect(isExistingEmailSignup("User already registered", null)).toBe(true);
    expect(isExistingEmailSignup(null, [])).toBe(true);
    expect(isExistingEmailSignup(null, [{ id: "x" }])).toBe(false);
  });
  it("hat homes", () => {
    expect(hatHome("employer")).toBe("/employer");
    expect(hatHome("seller")).toBe("/seller/dashboard");
  });
});
