import { describe, expect, it } from "vitest";
import {
  ADMIN_LIST_LIMIT,
  ADMIN_VIEWS,
  PAGE_SIZE,
  edgeFunctionBodyError,
  edgeFunctionErrorMessage,
  errorMessage,
  filterBySearch,
  formatAdminDate,
  formatAdminDateTime,
  formatKesAmount,
  isAdminView,
  maskCode,
  maskPhone,
  paginate,
  parseAdminTab,
  statusBadgeVariant,
  statusLabel,
  tierLabel,
  tierPrice,
} from "./admin";

describe("admin tab model", () => {
  it("lists every admin view exactly once", () => {
    expect(new Set(ADMIN_VIEWS).size).toBe(ADMIN_VIEWS.length);
    expect(ADMIN_VIEWS).toContain("overview");
    expect(ADMIN_VIEWS).toContain("settings");
    expect(ADMIN_VIEWS).toHaveLength(13);
  });

  it("recognises valid views and rejects anything else", () => {
    expect(isAdminView("jobs")).toBe(true);
    expect(isAdminView("marketplace")).toBe(true);
    expect(isAdminView("nope")).toBe(false);
    expect(isAdminView("")).toBe(false);
    expect(isAdminView(null)).toBe(false);
    expect(isAdminView(undefined)).toBe(false);
    expect(isAdminView(42)).toBe(false);
  });

  it("prefers ?tab= over the legacy hash", () => {
    expect(parseAdminTab("?tab=users", "#jobs")).toBe("users");
    expect(parseAdminTab(new URLSearchParams("tab=reviews"), "#jobs")).toBe("reviews");
    expect(parseAdminTab("tab=kids", "")).toBe("kids");
  });

  it("falls back to the legacy hash when ?tab= is missing or invalid", () => {
    expect(parseAdminTab("", "#broadcast")).toBe("broadcast");
    expect(parseAdminTab("?tab=bogus", "#messages")).toBe("messages");
    expect(parseAdminTab(null, "transactions")).toBe("transactions");
  });

  it("defaults to overview", () => {
    expect(parseAdminTab("", "")).toBe("overview");
    expect(parseAdminTab(null, null)).toBe("overview");
    expect(parseAdminTab("?tab=", "#")).toBe("overview");
    expect(parseAdminTab("?other=1", "#nope")).toBe("overview");
  });
});

describe("formatAdminDate / formatAdminDateTime", () => {
  it("formats in Africa/Nairobi time, not UTC", () => {
    // 22:30 UTC on 20 Dec is already 01:30 on 21 Dec in Nairobi (UTC+3).
    expect(formatAdminDate("2026-12-20T22:30:00Z")).toBe("21 Dec 2026");
    expect(formatAdminDateTime("2026-12-20T22:30:00Z")).toContain("21 Dec 2026");
    expect(formatAdminDateTime("2026-12-20T22:30:00Z")).toMatch(/1:30/);
  });

  it("formats ordinary timestamps", () => {
    expect(formatAdminDate("2026-01-05T09:00:00+03:00")).toBe("5 Jan 2026");
    expect(formatAdminDateTime("2026-01-05T09:05:00+03:00")).toContain("5 Jan 2026");
    expect(formatAdminDateTime("2026-01-05T09:05:00+03:00")).toMatch(/9:05/);
  });

  it("accepts Date objects and epoch numbers", () => {
    const date = new Date("2026-06-15T12:00:00+03:00");
    expect(formatAdminDate(date)).toBe("15 Jun 2026");
    expect(formatAdminDate(date.getTime())).toBe("15 Jun 2026");
  });

  it("returns an em dash for missing or invalid input", () => {
    for (const bad of [null, undefined, "", "not-a-date", Number.NaN]) {
      expect(formatAdminDate(bad)).toBe("—");
      expect(formatAdminDateTime(bad)).toBe("—");
    }
  });
});

describe("formatKesAmount", () => {
  it("formats whole shillings with grouping", () => {
    expect(formatKesAmount(0)).toBe("KES 0");
    expect(formatKesAmount(999)).toBe("KES 999");
    expect(formatKesAmount(1999)).toBe("KES 1,999");
    expect(formatKesAmount(1234567)).toBe("KES 1,234,567");
    expect(formatKesAmount("2500")).toBe("KES 2,500");
    expect(formatKesAmount(999.6)).toBe("KES 1,000");
  });

  it("returns an em dash for unknown amounts", () => {
    expect(formatKesAmount(null)).toBe("—");
    expect(formatKesAmount(undefined)).toBe("—");
    expect(formatKesAmount("")).toBe("—");
    expect(formatKesAmount("abc")).toBe("—");
    expect(formatKesAmount(Number.NaN)).toBe("—");
  });
});

describe("maskPhone", () => {
  it("masks Kenyan international numbers, keeping prefix and last three", () => {
    expect(maskPhone("+254735844320")).toBe("+254 ••• ••• 320");
    expect(maskPhone("+254 735 844 320")).toBe("+254 ••• ••• 320");
  });

  it("masks local-format numbers", () => {
    expect(maskPhone("0735844320")).toBe("07•• ••• 320");
    expect(maskPhone("0712 345 678")).toBe("07•• ••• 678");
  });

  it("never leaks the middle digits", () => {
    const masked = maskPhone("+254735844320");
    expect(masked).not.toContain("735");
    expect(masked).not.toContain("844");
  });

  it("handles missing and very short input", () => {
    expect(maskPhone(null)).toBe("—");
    expect(maskPhone(undefined)).toBe("—");
    expect(maskPhone("")).toBe("—");
    expect(maskPhone("  ")).toBe("—");
    expect(maskPhone("123")).toBe("•••");
  });
});

describe("maskCode", () => {
  it("masks Paystack customer and subscription codes", () => {
    expect(maskCode("CUS_abcd1234wxyz")).toBe("CUS_•••wxyz");
    expect(maskCode("SUB_xyz98765")).toBe("SUB_•••8765");
  });

  it("masks codes without a recognised prefix", () => {
    expect(maskCode("abcdefgh1234")).toBe("•••1234");
  });

  it("never leaks the middle of the code", () => {
    expect(maskCode("CUS_secretmiddle99")).not.toContain("secretmiddle");
  });

  it("handles missing and short input", () => {
    expect(maskCode(null)).toBe("—");
    expect(maskCode(undefined)).toBe("—");
    expect(maskCode("")).toBe("—");
    expect(maskCode("ab")).toBe("••••");
    expect(maskCode("CUS_1234")).toBe("•••1234");
  });
});

describe("statusBadgeVariant / statusLabel", () => {
  it("maps positive, neutral and negative statuses", () => {
    expect(statusBadgeVariant("active")).toBe("default");
    expect(statusBadgeVariant("approved")).toBe("default");
    expect(statusBadgeVariant("hired")).toBe("default");
    expect(statusBadgeVariant("pending")).toBe("secondary");
    expect(statusBadgeVariant("reviewing")).toBe("secondary");
    expect(statusBadgeVariant("paused")).toBe("secondary");
    expect(statusBadgeVariant("rejected")).toBe("destructive");
    expect(statusBadgeVariant("suspended")).toBe("destructive");
    expect(statusBadgeVariant("failed")).toBe("destructive");
  });

  it("normalises case, spaces and hyphens, and defaults to outline", () => {
    expect(statusBadgeVariant("Active")).toBe("default");
    expect(statusBadgeVariant("job seeker")).toBe("secondary");
    expect(statusBadgeVariant("reviewed")).toBe("outline");
    expect(statusBadgeVariant("something-new")).toBe("outline");
    expect(statusBadgeVariant(null)).toBe("outline");
    expect(statusBadgeVariant(undefined)).toBe("outline");
    expect(statusBadgeVariant("")).toBe("outline");
  });

  it("maps booleans", () => {
    expect(statusBadgeVariant(true)).toBe("default");
    expect(statusBadgeVariant(false)).toBe("secondary");
  });

  it("humanises labels", () => {
    expect(statusLabel("job_seeker")).toBe("Job seeker");
    expect(statusLabel("active")).toBe("Active");
    expect(statusLabel(true)).toBe("Active");
    expect(statusLabel(false)).toBe("Inactive");
    expect(statusLabel(null)).toBe("—");
    expect(statusLabel("")).toBe("—");
  });
});

describe("filterBySearch", () => {
  const rows = [
    { title: "Nurse", company: "City Hospital", location: "Nairobi" },
    { title: "Driver", company: "Swift Logistics", location: "Mombasa" },
    { title: "Nurse Assistant", company: null, location: "Kisumu" },
  ];

  it("returns all rows for an empty query", () => {
    expect(filterBySearch(rows, "", ["title"])).toEqual(rows);
    expect(filterBySearch(rows, "   ", ["title"])).toEqual(rows);
    expect(filterBySearch(rows, null, ["title"])).toEqual(rows);
    expect(filterBySearch(rows, undefined, ["title"])).toEqual(rows);
  });

  it("matches case-insensitively across the given fields only", () => {
    expect(filterBySearch(rows, "nurse", ["title", "company"])).toHaveLength(2);
    expect(filterBySearch(rows, "NAIROBI", ["title", "company", "location"])).toHaveLength(1);
    expect(filterBySearch(rows, "nairobi", ["title"])).toHaveLength(0);
  });

  it("requires every token to match somewhere (AND semantics)", () => {
    expect(filterBySearch(rows, "nurse kisumu", ["title", "location"])).toHaveLength(1);
    expect(filterBySearch(rows, "nurse mombasa", ["title", "location"])).toHaveLength(0);
  });

  it("supports accessor functions for joined data and null values", () => {
    const joined = [
      { status: "pending", jobs: { title: "Cook", company: "Hotel" } },
      { status: "hired", jobs: null },
    ];
    const fields = [(row: (typeof joined)[number]) => row.jobs?.title, "status"] as const;
    expect(filterBySearch(joined, "cook", fields)).toHaveLength(1);
    expect(filterBySearch(joined, "hired", fields)).toHaveLength(1);
    expect(filterBySearch(rows, "assistant", ["company", "title"])).toHaveLength(1);
  });

  it("does not mutate the input", () => {
    const copy = [...rows];
    filterBySearch(rows, "nurse", ["title"]);
    expect(rows).toEqual(copy);
  });
});

describe("paginate", () => {
  const rows = Array.from({ length: 60 }, (_, index) => index + 1);

  it("uses PAGE_SIZE by default and reports the showing range", () => {
    expect(PAGE_SIZE).toBe(25);
    const first = paginate(rows, 1);
    expect(first.items).toHaveLength(25);
    expect(first).toMatchObject({
      page: 1, total: 60, totalPages: 3, start: 1, end: 25,
      hasPrevious: false, hasNext: true,
    });
    const last = paginate(rows, 3);
    expect(last.items).toHaveLength(10);
    expect(last).toMatchObject({ start: 51, end: 60, hasPrevious: true, hasNext: false });
  });

  it("clamps out-of-range pages", () => {
    expect(paginate(rows, 0).page).toBe(1);
    expect(paginate(rows, -5).page).toBe(1);
    expect(paginate(rows, 99).page).toBe(3);
    expect(paginate(rows, Number.NaN).page).toBe(1);
  });

  it("handles empty input", () => {
    expect(paginate([], 1)).toMatchObject({
      items: [], page: 1, total: 0, totalPages: 1, start: 0, end: 0,
      hasPrevious: false, hasNext: false,
    });
  });

  it("honours a custom page size and guards invalid sizes", () => {
    expect(paginate(rows, 2, 10).items[0]).toBe(11);
    expect(paginate(rows, 1, 0).pageSize).toBe(PAGE_SIZE);
    expect(paginate(rows, 1, -1).pageSize).toBe(PAGE_SIZE);
  });

  it("caps list fetches at a sane limit", () => {
    expect(ADMIN_LIST_LIMIT).toBe(500);
  });
});

describe("tierPrice / tierLabel", () => {
  it("prices the known tiers", () => {
    expect(tierPrice("basic")).toBe(999);
    expect(tierPrice("premium")).toBe(1999);
    expect(tierPrice("free")).toBe(0);
    expect(tierPrice("Premium")).toBe(1999);
  });

  it("treats unknown tiers as free rather than guessing a price", () => {
    expect(tierPrice("enterprise")).toBe(0);
    expect(tierPrice(null)).toBe(0);
    expect(tierPrice(undefined)).toBe(0);
    expect(tierPrice("")).toBe(0);
  });

  it("labels tiers", () => {
    expect(tierLabel("basic")).toBe("Basic");
    expect(tierLabel("PREMIUM")).toBe("Premium");
    expect(tierLabel("free")).toBe("Free");
    expect(tierLabel(null)).toBe("—");
    expect(tierLabel("")).toBe("—");
  });
});

describe("errorMessage", () => {
  it("extracts messages from Errors, strings and plain objects", () => {
    expect(errorMessage(new Error("boom"), "fallback")).toBe("boom");
    expect(errorMessage("plain failure", "fallback")).toBe("plain failure");
    expect(errorMessage({ message: "db said no" }, "fallback")).toBe("db said no");
  });

  it("falls back when there is nothing useful", () => {
    expect(errorMessage(new Error(""), "fallback")).toBe("fallback");
    expect(errorMessage(null, "fallback")).toBe("fallback");
    expect(errorMessage(undefined, "fallback")).toBe("fallback");
    expect(errorMessage({}, "fallback")).toBe("fallback");
    expect(errorMessage(42, "fallback")).toBe("fallback");
  });
});

describe("edgeFunctionErrorMessage", () => {
  it("prefers the server error from the response body", async () => {
    const error = {
      message: "Edge Function returned a non-2xx status code",
      context: new Response(JSON.stringify({ error: "Admin access required" }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      }),
    };
    await expect(edgeFunctionErrorMessage(error, "fallback")).resolves.toBe(
      "Admin access required",
    );
  });

  it("falls back to the SDK message for non-JSON bodies", async () => {
    const error = {
      message: "non-2xx",
      context: new Response("oops", { status: 500 }),
    };
    await expect(edgeFunctionErrorMessage(error, "fallback")).resolves.toBe("non-2xx");
  });

  it("falls back when there is no context or message", async () => {
    await expect(edgeFunctionErrorMessage(new Error("sdk"), "fallback")).resolves.toBe("sdk");
    await expect(edgeFunctionErrorMessage(null, "fallback")).resolves.toBe("fallback");
    await expect(edgeFunctionErrorMessage({}, "fallback")).resolves.toBe("fallback");
  });
});

describe("edgeFunctionBodyError", () => {
  it("reads { error } bodies and ignores success bodies", () => {
    expect(edgeFunctionBodyError({ error: "Nope" })).toBe("Nope");
    expect(edgeFunctionBodyError({ queued: 3 })).toBeNull();
    expect(edgeFunctionBodyError({ error: "  " })).toBeNull();
    expect(edgeFunctionBodyError(null)).toBeNull();
    expect(edgeFunctionBodyError("error")).toBeNull();
  });
});
