import { describe, it, expect } from "vitest";
import {
  isEmpty,
  flatten,
  firstPartOfCategory,
  getYear,
  getMonthAsString,
  getMonthAsNr,
  resolveCategory,
  actOnCategory,
  strStartsWith,
} from "./utils.js";

// Deliberately the smoke suite for the harness, not the money-math suite
// (that is 05). If this passes, vitest is wired to the real source tree.

describe("guards", () => {
  it("treats null, undefined and empty containers as empty", () => {
    expect(isEmpty(null)).toBe(true);
    expect(isEmpty(undefined)).toBe(true);
    expect(isEmpty({})).toBe(true);
    expect(isEmpty([])).toBe(true);
    expect(isEmpty("")).toBe(true);
  });

  it("treats populated containers and scalars carefully", () => {
    expect(isEmpty({ a: 1 })).toBe(false);
    expect(isEmpty([1])).toBe(false);
    expect(isEmpty("x")).toBe(false);
    // Characterises current behaviour: numbers are reported empty.
    expect(isEmpty(42)).toBe(true);
  });
});

describe("category tree", () => {
  const tree = {
    food: ["MIGROS", "BILLA"],
    rent: ["HAUSVERWALTUNG"],
  };

  it("flattens a branch into its leaf list", () => {
    expect(flatten(tree.food)).toEqual(["MIGROS", "BILLA"]);
  });

  it("flattens nested branches", () => {
    expect(flatten({ a: ["X"], b: { c: ["Y"] } })).toEqual(["X", "Y"]);
  });

  it("visits branches and leaves exactly once per node", () => {
    const seen = [];
    actOnCategory(
      tree,
      (key) => seen.push("branch:" + key),
      () => seen.push("category"),
      () => seen.push("leaf"),
    );
    expect(seen.filter((s) => s.startsWith("branch:")).sort()).toEqual([
      "branch:food",
      "branch:rent",
    ]);
    expect(seen).toContain("category");
    expect(seen).not.toContain("leaf");
  });

  it("resolves a dotted path", () => {
    expect(resolveCategory(["food"], tree)).toEqual(["MIGROS", "BILLA"]);
    expect(resolveCategory([], tree)).toBe(tree);
  });

  it("reads the first segment of a path", () => {
    expect(firstPartOfCategory("in.food.migros")).toBe("in");
    expect(firstPartOfCategory("")).toBe("");
  });

  it("matches known root prefixes", () => {
    expect(strStartsWith("in.food", ["in", "out"])).toBe(true);
    expect(strStartsWith("save.x", ["in", "out"])).toBe(false);
  });
});

describe("date keys", () => {
  it("splits the legacy MMMMYYYY key format", () => {
    expect(getYear("November2015")).toBe("2015");
    expect(getMonthAsString("November2015")).toBe("November");
  });

  it("maps a month name to its number", () => {
    expect(getMonthAsNr("November2015")).toBe(11);
  });
});
