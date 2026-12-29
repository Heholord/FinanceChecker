import { describe, it, expect, beforeEach } from "vitest";
import store from "./store.js";

function entry(day, info, amount, category) {
  const e = { year: "2020", month: "May", day, info, amount };
  if (category) e.category = category;
  return e;
}

function seed(entries) {
  store.commit("setCategories", {
    in: { salary: ["EMPLOYER"] },
    out: { food: ["MIGROS", "BILLA"], rent: ["HAUSVERWALTUNG"] },
  });
  store.commit("setData", {
    2020: {
      May: { 1: entries.filter((e) => e.day === "1") },
    },
  });
  store.commit("setDataStartDate", "2020-01-01");
  store.commit("setDataEndDate", "2020-12-31");
}

describe("filterOnCategoryAndDate", () => {
  beforeEach(() => {
    store.commit("setData", {});
  });

  it("names a leaf bucket after the leaf category, not 'all'", () => {
    seed([entry("1", "MIGROS", "-10")]);
    const out = store.getters.filterOnCategoryAndDate("out.food", undefined);
    expect(Object.keys(out.data)).toEqual(["food"]);
    expect(out.data.food.sum).toBe(-10);
    expect(out.data.food.entries).toHaveLength(1);
    expect(out.data.food.entries[0].date).toBe("2020-05-01");
    expect(out.data.food.values["2020"]).toBe(-10);
  });

  it("uses the explicit category path only when it matches the leaf", () => {
    seed([entry("1", "SOMETHING", "-5", "out.food")]);
    const out = store.getters.filterOnCategoryAndDate("out.food", undefined);
    expect(Object.keys(out.data)).toEqual(["food"]);
    expect(out.data.food.sum).toBe(-5);
  });

  it("still lists the children when filtering a branch", () => {
    seed([entry("1", "MIGROS", "-10"), entry("1", "HAUSVERWALTUNG", "-500")]);
    const out = store.getters.filterOnCategoryAndDate("out", undefined);
    expect(Object.keys(out.data).sort()).toEqual(["food", "rent"]);
    expect(out.data.rent.sum).toBe(-500);
  });

  it("returns roots in/out when filtering everything", () => {
    seed([entry("1", "MIGROS", "-10"), entry("1", "EMPLOYER", "2000")]);
    const out = store.getters.filterOnCategoryAndDate("", undefined);
    expect(Object.keys(out.data).sort()).toEqual(["in", "out"]);
    expect(out.data.in.sum).toBe(2000);
    expect(out.data.out.sum).toBe(-10);
  });

  it("pre-seeds an empty leaf with a real sum field", () => {
    seed([entry("1", "MIGROS", "-10")]);
    const out = store.getters.filterOnCategoryAndDate("out.rent", undefined);
    expect(out.data.rent.sum).toBe(0);
    expect(out.data.rent.entries).toEqual([]);
    expect(out.data.rent.value).toBeUndefined();
  });
});
