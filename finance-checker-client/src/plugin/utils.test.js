import { describe, it, expect } from "vitest";
import {
  isEmpty,
  flatten,
  renderCategory,
  firstPartOfCategory,
  lastPartOfCategory,
  getYear,
  getMonthAsString,
  getMonthAsNr,
  resolveCategory,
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
  const categoryTree = {
    food: ["MIGROS", "BILLA"],
    rent: ["HAUSVERWALTUNG"],
  };

  it("flattens a branch into its leaf list", () => {
    expect(flatten(categoryTree.food)).toEqual(["MIGROS", "BILLA"]);
  });

  it("flattens nested branches", () => {
    expect(flatten({ a: ["X"], b: { c: ["Y"] } })).toEqual(["X", "Y"]);
  });

  it("copies a leaf instead of returning the caller's array", () => {
    const leaf = ["MIGROS", "BILLA"];
    const result = flatten(leaf);
    expect(result).toEqual(leaf);
    expect(result).not.toBe(leaf);
  });

  it("returns an empty list for nullish or scalar input", () => {
    expect(flatten(null)).toEqual([]);
    expect(flatten(undefined)).toEqual([]);
    expect(flatten("not-a-tree")).toEqual([]);
  });

  it("renders a tree into the nested {id, label, children} shape", () => {
    const categoryTree = {
      out: { food: ["MIGROS"], rent: ["HAUSVERWALTUNG"] },
    };
    expect(renderCategory("", categoryTree)).toEqual([
      {
        id: "out",
        label: "out",
        children: [
          { id: "out.food", label: "food", children: [] },
          { id: "out.rent", label: "rent", children: [] },
        ],
      },
    ]);
  });

  it("renders an empty list for a leaf or nullish node", () => {
    expect(renderCategory("", ["A"])).toEqual([]);
    expect(renderCategory("", null)).toEqual([]);
  });

  it("resolves a dotted path", () => {
    expect(resolveCategory("food", categoryTree)).toEqual(["MIGROS", "BILLA"]);
    expect(resolveCategory("", categoryTree)).toBe(categoryTree);
    expect(resolveCategory("out.food", { out: categoryTree })).toEqual([
      "MIGROS",
      "BILLA",
    ]);
    expect(resolveCategory("missing", categoryTree)).toBeUndefined();
    expect(resolveCategory("missing.deeper", categoryTree)).toBeUndefined();
  });

  it("reads the first and last segment of a path", () => {
    expect(firstPartOfCategory("in.food.migros")).toBe("in");
    expect(firstPartOfCategory("")).toBe("");
    expect(lastPartOfCategory("in.food.migros")).toBe("migros");
    expect(lastPartOfCategory("save")).toBe("save");
    expect(lastPartOfCategory("")).toBe("");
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
