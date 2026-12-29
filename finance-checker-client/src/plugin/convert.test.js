import { describe, it, expect } from "vitest";
import { convert, detectStoreShape, versionNumber } from "./utils.js";

const entry = { info: "MIGROS", amount: "-12.40", category: "out.food" };

// A legacy (v1) store: "MMMMYYYY" keys, month names first.
const legacyStore = {
  categories: { out: { food: ["MIGROS"] } },
  data: {
    November2015: { 10: [entry] },
    December2015: { 1: [entry] },
  },
};

// A bare analysis slice: year-keyed data with no envelope and no version.
// Deliberately NOT accepted -- a store file must state its version.
const bareData = {
  2015: { November: { 10: [entry] } },
  2016: { December: { 1: [entry] } },
};

const currentStore = {
  version: "v2",
  categories: { out: { food: ["MIGROS"] } },
  data: bareData,
};

describe("detectStoreShape", () => {
  it("recognises a versioned store and a pre-versioning legacy export", () => {
    expect(detectStoreShape(currentStore)).toBe("current");
    expect(detectStoreShape(legacyStore)).toBe("legacy");
  });

  it("refuses a bare data tree: a store file always states its version", () => {
    expect(detectStoreShape(bareData)).toBe("unknown");
  });

  it("rejects everything else", () => {
    for (const bad of [
      null,
      undefined,
      [],
      "str",
      42,
      {},
      { foo: 1 },
      { data: 5 },
    ]) {
      expect(detectStoreShape(bad)).toBe("unknown");
    }
  });
});

describe("convert", () => {
  it("converts a legacy v1 store into v2", () => {
    const out = convert(legacyStore);
    expect(out.version).toBe("v2");
    expect(out.categories).toEqual(legacyStore.categories);
    expect(out.data["2015"]["November"]["10"]).toEqual([entry]);
    expect(out.data["2015"]["December"]["1"]).toEqual([entry]);
  });

  it("rejects a bare data tree and says it has no version", () => {
    expect(() => convert(bareData)).toThrow(/no version field/);
    expect(() => convert(bareData)).toThrow(/analysis export/);
  });

  it("treats an unversioned envelope as the pre-versioning (v0/v1) format", () => {
    const out = convert(legacyStore);
    expect(out.version).toBe("v2");
  });

  it("leaves a current store untouched", () => {
    expect(convert(currentStore)).toEqual(currentStore);
  });

  it("is idempotent for every accepted shape", () => {
    for (const input of [legacyStore, currentStore]) {
      const once = convert(input);
      const twice = convert(once);
      expect(twice).toEqual(once);
    }
  });

  it("does not mutate its input", () => {
    const snapshot = JSON.parse(JSON.stringify(legacyStore));
    convert(legacyStore);
    expect(legacyStore).toEqual(snapshot);
  });

  it("fails with a readable message instead of a TypeError", () => {
    for (const bad of [null, [], { foo: 1 }, { data: { nonsense: {} } }]) {
      expect(() => convert(bad)).toThrow(/Unrecognized data file/);
    }
  });

  it("refuses a file from a newer version instead of rendering it as v2", () => {
    const future = { version: "v3", categories: {}, data: {} };
    expect(() => convert(future)).toThrow(/newer version \(v3\)/);
    expect(() => convert(future)).toThrow(/reads up to v2/);
    // two-digit versions must not be misread through charAt(1)
    expect(() => convert({ version: "v10", categories: {}, data: {} })).toThrow(
      /newer version \(v10\)/,
    );
  });

  it("parses version strings without truncating", () => {
    expect(versionNumber("v1")).toBe(1);
    expect(versionNumber("v2")).toBe(2);
    expect(versionNumber("v10")).toBe(10);
    expect(versionNumber("nonsense")).toBeUndefined();
    expect(versionNumber(undefined)).toBeUndefined();
  });

  it("names the shape it found, so the user can tell what they opened", () => {
    expect(() => convert({ foo: 1, bar: 2 })).toThrow(/found: foo, bar/);
  });
});
