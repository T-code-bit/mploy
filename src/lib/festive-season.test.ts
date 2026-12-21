import { describe, expect, it } from "vitest";
import { isFestiveSeason, nairobiCalendarDate } from "./festive-season";

// Nairobi is UTC+3 year-round (no DST).
describe("festive season (21 Dec 2026 – 2 Jan 2027 inclusive, Africa/Nairobi)", () => {
  it("is off before the season starts", () => {
    expect(isFestiveSeason(new Date("2026-12-20T20:59:59Z"))).toBe(false); // 20 Dec 23:59 Nairobi
  });

  it("turns on at Nairobi midnight on 21 Dec 2026", () => {
    expect(isFestiveSeason(new Date("2026-12-20T21:00:00Z"))).toBe(true); // 21 Dec 00:00 Nairobi
    expect(isFestiveSeason(new Date("2026-12-25T09:00:00Z"))).toBe(true); // Christmas Day
    expect(isFestiveSeason(new Date("2026-12-31T21:30:00Z"))).toBe(true); // 1 Jan 00:30 Nairobi
  });

  it("is still on late on 2 Jan 2027 Nairobi time", () => {
    expect(isFestiveSeason(new Date("2027-01-02T20:59:59Z"))).toBe(true); // 2 Jan 23:59 Nairobi
  });

  it("turns off automatically at Nairobi midnight on 3 Jan 2027", () => {
    expect(isFestiveSeason(new Date("2027-01-02T21:00:00Z"))).toBe(false); // 3 Jan 00:00 Nairobi
    expect(isFestiveSeason(new Date("2027-01-03T12:00:00Z"))).toBe(false);
  });

  it("does not recur the following December", () => {
    expect(isFestiveSeason(new Date("2027-12-25T09:00:00Z"))).toBe(false);
  });

  it("judges by Nairobi date, not UTC date", () => {
    // 2 Jan 22:00 UTC is already 3 Jan in Nairobi -> off, even though UTC says 2 Jan.
    expect(nairobiCalendarDate(new Date("2027-01-02T22:00:00Z"))).toBe("2027-01-03");
    expect(isFestiveSeason(new Date("2027-01-02T22:00:00Z"))).toBe(false);
  });
});
