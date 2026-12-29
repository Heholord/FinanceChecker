import { describe, it, expect } from "vitest";
import fs from "node:fs";
import { parse } from "./austria.george.json.js";

// The fixture is the current George export format, 278 transactions covering
// 2025-01 to 2025-06, supplied anonymized. If it is ever replaced, these
// numbers are the contract that has to be re-derived deliberately.
const fixtureUrl = new URL(
  "../../../fixtures/george-export.json",
  import.meta.url,
);
const content = fs.readFileSync(fixtureUrl, "utf8");
const rawRows = JSON.parse(content);

function walk(parsed) {
  const out = [];
  for (const year of Object.keys(parsed)) {
    for (const month of Object.keys(parsed[year])) {
      for (const day of Object.keys(parsed[year][month])) {
        for (const entry of parsed[year][month][day]) {
          out.push({ year, month, day, entry });
        }
      }
    }
  }
  return out;
}

describe("austria.george.json parser", () => {
  const parsed = parse(content);
  const entries = walk(parsed);

  it("parses the fixture without throwing", () => {
    expect(typeof parsed).toBe("object");
    expect(parsed).not.toBeNull();
  });

  it("keeps every row that has a usable amount, and drops the rest", () => {
    const usable = rawRows.filter((row) => {
      const amount = row.amount.value / Math.pow(10, row.amount.precision);
      return !isNaN(amount) && +amount !== 0;
    });
    expect(rawRows).toHaveLength(278);
    expect(usable).toHaveLength(275);
    expect(entries).toHaveLength(usable.length);
  });

  it("drops exactly the zero-amount rows", () => {
    const zeroRows = rawRows.filter(
      (row) => row.amount.value / Math.pow(10, row.amount.precision) === 0,
    );
    expect(zeroRows).toHaveLength(3);
    expect(entries).toHaveLength(rawRows.length - zeroRows.length);
  });

  it("groups by year, month name and day", () => {
    expect(Object.keys(parsed)).toEqual(["2025"]);
    const months = new Set();
    const days = new Set();
    for (const { year, month, day } of entries) {
      months.add(`${year}-${month}`);
      days.add(`${year}-${month}-${day}`);
    }
    expect(months.size).toBe(6);
    expect(days.size).toBe(83);
  });

  it("puts each entry in the bucket its date belongs to", () => {
    for (const { year, month, day, entry } of entries) {
      // Buckets are object keys (strings); the entry fields are not. That
      // inconsistency is real -- characterised here, fixed by ticket 17.
      expect(typeof entry.year).toBe("number");
      expect(typeof entry.day).toBe("number");
      expect(String(entry.year)).toBe(year);
      expect(entry.month).toBe(month);
      expect(String(entry.day)).toBe(day);
      expect(String(Number(day))).toBe(day);
    }
  });

  it("converts amounts to numbers with the right sign and magnitude", () => {
    for (const { entry } of entries) {
      expect(typeof entry.amount).toBe("number");
      expect(Number.isFinite(entry.amount)).toBe(true);
      expect(entry.amount).not.toBe(0);
    }
    const total = entries.reduce((sum, { entry }) => sum + entry.amount, 0);
    expect(total).toBeCloseTo(-1365.49, 2);
  });

  it("upper-cases descriptions, so grouping is not case-sensitive", () => {
    for (const { entry } of entries) {
      expect(typeof entry.info).toBe("string");
      expect(entry.info).toBe(entry.info.toUpperCase());
    }
  });

  it("spans the fixture's date range", () => {
    const dates = entries
      .map(({ year, month, day }) => new Date(`${year} ${month} ${day}`))
      .sort((a, b) => a - b);
    const first = dates[0];
    const last = dates[dates.length - 1];
    expect([first.getFullYear(), first.getMonth() + 1]).toEqual([2025, 1]);
    expect([last.getFullYear(), last.getMonth() + 1]).toEqual([2025, 6]);
  });
});
