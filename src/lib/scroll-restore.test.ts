import { describe, expect, it } from "vitest";
import {
  clearScrollEntry,
  consumeRestoreIntent,
  hasRestoreIntent,
  markRestoreIntent,
  readScrollEntry,
  saveScrollEntry,
  scrollStorageKey,
  shouldRestoreScroll,
  type KeyValueStorage,
} from "./scroll-restore";

const fakeStorage = (): KeyValueStorage & { map: Map<string, string> } => {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
};

describe("scroll entry store", () => {
  it("round-trips scrollY and tapped element id, keyed by route", () => {
    const storage = fakeStorage();
    saveScrollEntry(storage, "/academy", { scrollY: 1420, elementId: "course-interview-preparation" }, 1000);
    saveScrollEntry(storage, "/academy/interview-preparation", { scrollY: 640, elementId: "lesson-x" }, 1001);

    expect(readScrollEntry(storage, "/academy")).toEqual({
      scrollY: 1420,
      elementId: "course-interview-preparation",
      savedAt: 1000,
    });
    expect(readScrollEntry(storage, "/academy/interview-preparation")?.scrollY).toBe(640);
    expect(readScrollEntry(storage, "/jobs")).toBeNull();
    expect(storage.map.has(scrollStorageKey("/academy"))).toBe(true);
  });

  it("overwrites the previous position for the same route", () => {
    const storage = fakeStorage();
    saveScrollEntry(storage, "/academy", { scrollY: 100, elementId: "a" });
    saveScrollEntry(storage, "/academy", { scrollY: 900, elementId: "b" });
    expect(readScrollEntry(storage, "/academy")).toMatchObject({ scrollY: 900, elementId: "b" });
  });

  it("clamps negative scrollY and defaults elementId to null", () => {
    const storage = fakeStorage();
    saveScrollEntry(storage, "/academy", { scrollY: -50 });
    expect(readScrollEntry(storage, "/academy")).toMatchObject({ scrollY: 0, elementId: null });
  });

  it("rejects corrupt or malformed stored values", () => {
    const storage = fakeStorage();
    storage.setItem(scrollStorageKey("/academy"), "not json");
    expect(readScrollEntry(storage, "/academy")).toBeNull();
    storage.setItem(scrollStorageKey("/academy"), JSON.stringify({ scrollY: "high" }));
    expect(readScrollEntry(storage, "/academy")).toBeNull();
    storage.setItem(scrollStorageKey("/academy"), JSON.stringify({ scrollY: -5 }));
    expect(readScrollEntry(storage, "/academy")).toBeNull();
    storage.setItem(scrollStorageKey("/academy"), JSON.stringify([1, 2]));
    expect(readScrollEntry(storage, "/academy")).toBeNull();
  });

  it("clears an entry", () => {
    const storage = fakeStorage();
    saveScrollEntry(storage, "/academy", { scrollY: 10 });
    clearScrollEntry(storage, "/academy");
    expect(readScrollEntry(storage, "/academy")).toBeNull();
  });

  it("survives a storage that throws", () => {
    const broken: KeyValueStorage = {
      getItem: () => { throw new Error("denied"); },
      setItem: () => { throw new Error("denied"); },
      removeItem: () => { throw new Error("denied"); },
    };
    expect(() => saveScrollEntry(broken, "/academy", { scrollY: 1 })).not.toThrow();
    expect(readScrollEntry(broken, "/academy")).toBeNull();
    expect(() => markRestoreIntent(broken, "/academy")).not.toThrow();
    expect(consumeRestoreIntent(broken, "/academy")).toBe(false);
  });
});

describe("restore intent", () => {
  it("is consumed exactly once and only for its route", () => {
    const storage = fakeStorage();
    markRestoreIntent(storage, "/academy/cv-writing-masterclass");
    expect(hasRestoreIntent(storage, "/academy/cv-writing-masterclass")).toBe(true);
    expect(consumeRestoreIntent(storage, "/academy")).toBe(false);
    expect(consumeRestoreIntent(storage, "/academy/cv-writing-masterclass")).toBe(true);
    expect(consumeRestoreIntent(storage, "/academy/cv-writing-masterclass")).toBe(false);
  });
});

describe("shouldRestoreScroll", () => {
  it("restores on browser back (POP) when an entry exists", () => {
    expect(shouldRestoreScroll({ navigationType: "POP", hasEntry: true, hasIntent: false })).toBe(true);
  });

  it("restores on in-app back (PUSH + intent) when an entry exists", () => {
    expect(shouldRestoreScroll({ navigationType: "PUSH", hasEntry: true, hasIntent: true })).toBe(true);
  });

  it("does not restore on fresh forward navigation", () => {
    expect(shouldRestoreScroll({ navigationType: "PUSH", hasEntry: true, hasIntent: false })).toBe(false);
    expect(shouldRestoreScroll({ navigationType: "REPLACE", hasEntry: true, hasIntent: false })).toBe(false);
  });

  it("does not restore without a saved entry", () => {
    expect(shouldRestoreScroll({ navigationType: "POP", hasEntry: false, hasIntent: false })).toBe(false);
    expect(shouldRestoreScroll({ navigationType: "PUSH", hasEntry: false, hasIntent: true })).toBe(false);
  });
});
