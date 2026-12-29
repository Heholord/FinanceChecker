import { describe, it, expect } from "vitest";
import fs from "node:fs";
import {
  findEarliestLatestDate,
  getDataByDate,
  getDateList,
  addToCategory,
  fillUpHistoricalData,
  insertElem,
  deleteElem,
  updateElem,
  addRedundantData,
  removeRedundantData,
} from "./utils.js";

// The frozen snapshot of the demo dataset: 962 entries, 2015-2018,
// a complete {version, categories, data} store.
const fixture = JSON.parse(
  fs.readFileSync(
    new URL("../../fixtures/store-sample.json", import.meta.url),
    "utf8",
  ),
);

const entry = (day, amount, info = "TEST") => ({
  year: "2020",
  month: "May",
  day,
  info,
  amount,
});

const tree = () => ({
  2020: {
    May: { 1: [entry("1", "-1"), entry("1", "-2")], 2: [entry("2", "-3")] },
  },
});

describe("store fixture sanity", () => {
  it("is a complete, current envelope", () => {
    expect(fixture.version).toBe("v2");
    expect(Object.keys(fixture)).toEqual(["version", "categories", "data"]);
    expect(Object.keys(fixture.data)).toEqual(["2015", "2016", "2017", "2018"]);
  });
});

describe("findEarliestLatestDate", () => {
  it("finds the span of the fixture", () => {
    const [earliest, latest] = findEarliestLatestDate(fixture.data);
    expect(earliest.getFullYear()).toBe(2015);
    expect(latest.getFullYear()).toBe(2018);
    expect(earliest.getTime()).toBeLessThan(latest.getTime());
  });

  it("returns the real first and last populated day, not the start of a month", () => {
    const [earliest, latest] = findEarliestLatestDate(fixture.data);
    expect(earliest.toLocaleDateString("en-CA")).toBe("2015-01-02");
    expect(latest.toLocaleDateString("en-CA")).toBe("2018-12-31");
  });

  it("keeps years whose only days are > 12 (the old parser dropped those)", () => {
    const data = { 2015: { January: { 13: [], 31: [] } } };
    const [earliest, latest] = findEarliestLatestDate(data);
    expect(earliest.toLocaleDateString("en-CA")).toBe("2015-01-13");
    expect(latest.toLocaleDateString("en-CA")).toBe("2015-01-31");
  });

  it("accepts localised month keys through replaceMonthName", () => {
    const data = { 2015: { Jänner: { 5: [] }, März: { 9: [] } } };
    const [earliest, latest] = findEarliestLatestDate(data);
    expect(earliest.toLocaleDateString("en-CA")).toBe("2015-01-05");
    expect(latest.toLocaleDateString("en-CA")).toBe("2015-03-09");
  });

  it("skips impossible days (Feb 30, Apr 31) and unknown months", () => {
    const data = {
      2020: {
        February: { 30: [], 28: [] },
        April: { 31: [], 30: [] },
        Smarch: { 4: [] },
      },
    };
    const [earliest, latest] = findEarliestLatestDate(data);
    expect(earliest.toLocaleDateString("en-CA")).toBe("2020-02-28");
    expect(latest.toLocaleDateString("en-CA")).toBe("2020-04-30");
  });

  it("falls through to the next valid year when the earliest year has none", () => {
    const data = {
      2014: { Smarch: { 4: [] } },
      2015: { January: { 2: [] } },
      2016: { December: { 31: [] } },
    };
    const [earliest, latest] = findEarliestLatestDate(data);
    expect(earliest.toLocaleDateString("en-CA")).toBe("2015-01-02");
    expect(latest.toLocaleDateString("en-CA")).toBe("2016-12-31");
  });

  it("knows leap years", () => {
    const [leapEarly, leapLate] = findEarliestLatestDate({
      2020: { February: { 29: [] } },
    });
    expect(leapEarly.toLocaleDateString("en-CA")).toBe("2020-02-29");
    expect(leapLate.toLocaleDateString("en-CA")).toBe("2020-02-29");
    const [nonLeap] = findEarliestLatestDate({
      2019: { February: { 29: [], 28: [] } },
    });
    expect(nonLeap.toLocaleDateString("en-CA")).toBe("2019-02-28");
  });

  it("returns the extreme sentinels for an empty store", () => {
    const [earliest, latest] = findEarliestLatestDate({});
    expect(earliest.getFullYear()).toBe(9999);
    expect(latest.getFullYear()).toBe(0);
  });
});

describe("getDataByDate", () => {
  it("returns the whole dataset when no date is given", () => {
    expect(getDataByDate(fixture.data, undefined)).toBe(fixture.data);
  });

  it("narrows to a year", () => {
    const only = getDataByDate(fixture.data, "2016");
    expect(Object.keys(only)).toEqual(["2016"]);
    expect(only["2016"]).toBe(fixture.data["2016"]);
  });

  it("narrows to a month, keyed MMMMYYYY", () => {
    const only = getDataByDate(fixture.data, "November2015");
    expect(Object.keys(only)).toEqual(["2015"]);
    expect(Object.keys(only["2015"])).toEqual(["November"]);
  });

  it("returns nothing for a year that has no data", () => {
    expect(getDataByDate(fixture.data, "1999")).toEqual({});
  });
});

describe("getDateList", () => {
  it("lists years when no date is given", () => {
    expect(getDateList(undefined, "2015-01-01", "2018-12-31")).toEqual([
      "2015",
      "2016",
      "2017",
      "2018",
    ]);
  });

  it("lists month names for a year", () => {
    const months = getDateList("2016", "2015-01-01", "2018-12-31");
    expect(months).toHaveLength(12);
    expect(months).toContain("February");
  });

  it("lists day numbers for a month, correct length", () => {
    expect(
      getDateList("February2016", "2015-01-01", "2018-12-31"),
    ).toHaveLength(29); // leap year
    expect(
      getDateList("February2015", "2015-01-01", "2018-12-31"),
    ).toHaveLength(28);
    expect(getDateList("November2015", "2015-01-01", "2018-12-31")[0]).toBe(
      "1",
    );
  });
});

describe("addToCategory", () => {
  it("accumulates sum, historical values and entries", () => {
    let out = {};
    out = addToCategory(out, "food", null, { year: "2020", amount: "-10.50" });
    out = addToCategory(out, "food", null, { year: "2020", amount: "-4.50" });
    expect(out.food.sum).toBe(-15);
    expect(out.food.values["2020"]).toBe(-15);
    expect(out.food.entries).toHaveLength(2);
  });

  it("keys historical values by the selected granularity", () => {
    let out = {};
    out = addToCategory(out, "food", "2020", {
      month: "May",
      day: "3",
      amount: "-5",
    });
    expect(Object.keys(out.food.values)).toEqual(["May"]);
    out = addToCategory(out, "food", "May2020", {
      month: "May",
      day: "3",
      amount: "-5",
    });
    // Integer-like keys sort first in JS objects, so compare as a set.
    expect(Object.keys(out.food.values).sort()).toEqual(["3", "May"]);
  });
});

describe("fillUpHistoricalData", () => {
  it("fills missing buckets with zero and returns the sorting", () => {
    const partial = {
      food: { sum: -10, values: { 2015: -10 }, entries: [] },
    };
    const out = fillUpHistoricalData(
      partial,
      undefined,
      "2015-01-01",
      "2017-12-31",
    );
    expect(out.sorting).toEqual(["2015", "2016", "2017"]);
    expect(out.data.food.values).toEqual({ 2015: -10, 2016: 0, 2017: 0 });
  });

  it("does not overwrite values that exist", () => {
    const partial = { food: { sum: 0, values: { 2016: -42 }, entries: [] } };
    const out = fillUpHistoricalData(
      partial,
      undefined,
      "2015-01-01",
      "2017-12-31",
    );
    expect(out.data.food.values["2016"]).toBe(-42);
  });

  it("fills every day of a month", () => {
    const partial = { food: { sum: 0, values: { 1: -5 }, entries: [] } };
    const out = fillUpHistoricalData(
      partial,
      "February2016",
      "2015-01-01",
      "2018-12-31",
    );
    expect(out.sorting).toHaveLength(29);
    expect(Object.keys(out.data.food.values)).toHaveLength(29);
  });
});

describe("insertElem / deleteElem / updateElem", () => {
  it("inserts into an existing bucket", () => {
    const data = tree();
    insertElem(data, entry("1", "-7"));
    expect(data["2020"].May["1"]).toHaveLength(3);
  });

  it("inserts into a bucket that does not exist yet", () => {
    const data = tree();
    insertElem(data, { ...entry("9", "-7"), month: "June" });
    expect(data["2020"].June["9"]).toHaveLength(1);
  });

  it("deletes a present element", () => {
    const data = tree();
    deleteElem(data, data["2020"].May["1"][0]);
    expect(data["2020"].May["1"]).toHaveLength(1);
    expect(data["2020"].May["1"][0].amount).toBe("-2");
  });

  it("replaces an entry when the day does not change", () => {
    const data = tree();
    const target = data["2020"].May["1"][1];
    updateElem(data, target, { ...target, amount: "-99" });
    const amounts = data["2020"].May["1"].map((e) => e.amount);
    expect(amounts).toHaveLength(2);
    expect(amounts.sort()).toEqual(["-1", "-99"]);
  });

  it("same-day edit moves the entry to the end of its bucket (order is not significant)", () => {
    const data = tree();
    const target = data["2020"].May["1"][0];
    updateElem(data, target, { ...target, amount: "-99" });
    expect(data["2020"].May["1"].map((e) => e.amount)).toEqual(["-2", "-99"]);
  });

  // ---------------------------------------------------------------
  // Characterised bugs. These assert what the code does TODAY.
  // Fixing them is ticket 19, not this ticket. Do not "fix" silently.
  // ---------------------------------------------------------------

  it("is a silent no-op when the element is not in the list", () => {
    const data = tree();
    const before = JSON.stringify(data);
    expect(deleteElem(data, { ...entry("1", "not in this list") })).toBe(false);
    expect(JSON.stringify(data)).toBe(before);
  });

  it("is a silent no-op for a day bucket that does not exist", () => {
    const data = tree();
    expect(deleteElem(data, { ...entry("1", "-1"), month: "June" })).toBe(
      false,
    );
    expect(data["2020"].May["1"]).toHaveLength(2);
  });

  it("reports true and removes exactly the target when found", () => {
    const data = tree();
    expect(deleteElem(data, data["2020"].May["1"][0])).toBe(true);
    expect(data["2020"].May["1"]).toHaveLength(1);
  });

  it("moves an entry to another day, without leaving a copy behind", () => {
    const data = tree();
    const target = data["2020"].May["1"][0];
    const moved = { ...target, day: "2", amount: "-10" };
    updateElem(data, target, moved);
    expect(data["2020"].May["1"].map((e) => e.amount)).toEqual(["-2"]);
    expect(data["2020"].May["2"].map((e) => e.amount)).toEqual(["-3", "-10"]);
  });

  it("creates the target bucket when moving to a day that has no entries yet", () => {
    const data = tree();
    const target = data["2020"].May["1"][1];
    updateElem(data, target, { ...target, month: "June", day: "9" });
    expect(data["2020"].June["9"]).toHaveLength(1);
    expect(data["2020"].May["1"]).toHaveLength(1);
  });

  it("inserts when the entry to update is not in the store", () => {
    const data = tree();
    updateElem(data, { ...entry("1", "ghost") }, entry("1", "-42"));
    expect(data["2020"].May["1"].map((e) => e.amount)).toEqual([
      "-1",
      "-2",
      "-42",
    ]);
  });

  it("does not replace the last entry when a same-day target is missing", () => {
    const data = tree();
    updateElem(data, { ...entry("1", "ghost") }, entry("1", "-42"));
    expect(data["2020"].May["1"].some((e) => e.amount === "-42")).toBe(true);
    expect(data["2020"].May["1"].filter((e) => e.amount === "-2")).toHaveLength(
      1,
    );
  });
});

describe("redundant data round-trip", () => {
  it("strips the date fields on export", () => {
    const exported = removeRedundantData({
      categories: { out: ["X"] },
      data: {
        2020: { May: { 1: [{ ...entry("1", "-1"), date: "2020-05-01" }] } },
      },
    });
    const e = exported.data["2020"].May["1"][0];
    expect(e).toEqual({ info: "TEST", amount: "-1" });
    expect(exported.version).toBe("v2");
  });

  it("restores them: every entry gets the date of the bucket it sits in", () => {
    const restored = addRedundantData(removeRedundantData(fixture).data);
    for (const y in restored)
      for (const m in restored[y])
        for (const d in restored[y][m])
          for (const e of restored[y][m][d]) {
            expect(e.year).toBe(y);
            expect(e.month).toBe(m);
            expect(e.day).toBe(d);
          }
  });

  it("is idempotent at the stripped level (strip -> restore -> strip)", () => {
    const once = removeRedundantData(fixture);
    const twice = removeRedundantData({
      categories: once.categories,
      data: addRedundantData(once.data),
    });
    expect(twice).toEqual(once);
  });

  it("round-trips the whole 962-entry fixture without loss", () => {
    const restored = addRedundantData(removeRedundantData(fixture).data);
    let before = 0;
    let after = 0;
    for (const y in fixture.data)
      for (const m in fixture.data[y])
        for (const d in fixture.data[y][m])
          before += fixture.data[y][m][d].length;
    for (const y in restored)
      for (const m in restored[y])
        for (const d in restored[y][m]) after += restored[y][m][d].length;
    expect(after).toBe(before);
    expect(after).toBe(962);
  });
});
