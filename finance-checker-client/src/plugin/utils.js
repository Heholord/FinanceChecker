import moment from "moment";

export { moment };
const dataVersionNumber = 2;
export const dataVersion = "v" + dataVersionNumber;

// Speed up calls to hasOwnProperty
var hasOwnProperty = Object.prototype.hasOwnProperty;

export function isEmpty(obj) {
  //@see https://stackoverflow.com/questions/4994201/is-object-empty

  // null and undefined are "empty"
  if (obj == null) return true;

  // Assume if it has a length property with a non-zero value
  // that that property is correct.
  if (obj.length > 0) return false;
  if (obj.length === 0) return true;

  // If it isn't an object at this point
  // it is empty, but it can't be anything *but* empty
  // Is it empty?  Depends on your application.
  if (typeof obj !== "object") return true;

  // Otherwise, does it have any properties of its own?
  // Note that this doesn't handle
  // toString and valueOf enumeration bugs in IE < 9
  for (var key in obj) {
    if (hasOwnProperty.call(obj, key)) return false;
  }

  return true;
}

/**
 * Flattens a category branch into its list of leaf entries.
 *
 * A leaf (an array) is copied, never returned by reference; a branch is
 * walked recursively. Input that is neither an array nor an object yields [].
 *
 * @param {object|string[]} categoryTree branch (object) or leaf (string[])
 * @returns {string[]} all leaf entries in depth-first order
 */
export function flatten(categoryTree) {
  if (Array.isArray(categoryTree)) return [...categoryTree];
  if (!categoryTree || typeof categoryTree !== "object") return [];
  return Object.values(categoryTree).flatMap(flatten);
}

export function forEachYear(data, callback) {
  Object.keys(data).forEach((year) => {
    callback(year, data[year]);
  });
}

export function forEachMonth(data, callback) {
  forEachYear(data, (year, yearData) => {
    Object.keys(yearData).forEach((month) => {
      callback(year, month, yearData[month]);
    });
  });
}

export function forEachDay(data, callback) {
  forEachMonth(data, (year, month, monthData) => {
    Object.keys(monthData).forEach((day) => {
      callback(year, month, day, monthData[day]);
    });
  });
}

export function forEachElem(data, callback) {
  forEachDay(data, (year, month, day, dayData) => {
    dayData.forEach((elem) => {
      callback(year, month, day, elem);
    });
  });
}

/**
 * Returns the months as number
 * @param {string} dateString Input format MMMMyyyy (i.e September2008)
 */
export function getMonthAsString(dateString) {
  return dateString.substring(0, dateString.length - 4);
}

/**
 * Returns the months as string
 * @param {string} dateString Input format MMMMyyyy (i.e September2008)
 */
export function getMonthAsNr(dateString) {
  return convertMonthToNr(getMonthAsString(dateString));
}

export function convertMonthToNr(month) {
  return +moment().month(month).format("M");
}

export function convertMonthToString(month) {
  return moment().month(month).format("MMMM");
}

/**
 * Returns the years as string
 * @param {string} dateString Input format MMMMyyyy (i.e September2008)
 */
export function getYear(dateString) {
  return dateString.substring(dateString.length - 4, dateString.length);
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function monthNumber(name) {
  // replaceMonthName() folds localised names (Jänner, März, ...) onto the
  // canonical English list, which is what the bucket keys use.
  return MONTH_NAMES.indexOf(replaceMonthName(name));
}

function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function isRealDay(year, monthIndex, day) {
  if (day < 1) return false;
  const max =
    monthIndex === 1 && isLeapYear(year) ? 29 : DAYS_IN_MONTH[monthIndex];
  return day <= max;
}

/**
 * Earliest or latest valid day within one year's bucket, by month order and
 * then day order. Reads month/day keys only until it finds a valid one.
 */
function boundInYear(yearKey, yearData, latest) {
  const year = Number(yearKey);
  const months = Object.keys(yearData)
    .map((name) => ({ name, index: monthNumber(name) }))
    .filter((m) => m.index !== -1)
    .sort((a, b) => (latest ? b.index - a.index : a.index - b.index));

  for (const { name, index } of months) {
    const dayBuckets = yearData[name];
    const days = Object.keys(dayBuckets)
      .map(Number)
      .filter((day) => Number.isInteger(day) && isRealDay(year, index, day))
      .sort((a, b) => (latest ? b - a : a - b));
    if (days.length > 0) return { year, month: index, day: days[0] };
  }
  return null;
}

/**
 * Earliest and latest day that has an entry, read off the year/month/day
 * hierarchy instead of scanning every day bucket: the first valid year in
 * order, then the first valid month in it, then the first valid day in that
 * month (and the same in reverse for the upper bound). No date parsing, no
 * moment, no locale dependence beyond replaceMonthName().
 *
 * Invalid keys (unknown month name, impossible day) are skipped; if a whole
 * boundary year turns out to contain none, the next year in order is tried.
 *
 * @param {object} data year -> month -> day -> entries
 * @returns {[Date, Date]} [earliest, latest] at local midnight; extreme
 *   sentinels (9999-12-31 / 0000-01-01) when `data` has no usable bucket
 */
export function findEarliestLatestDate(data) {
  const years = Object.keys(data || {})
    .filter((key) => Number.isInteger(Number(key)))
    .sort((a, b) => Number(a) - Number(b));

  let earliest = null;
  for (const yearKey of years) {
    earliest = boundInYear(yearKey, data[yearKey], false);
    if (earliest) break;
  }

  let latest = null;
  for (let i = years.length - 1; i >= 0; i--) {
    latest = boundInYear(years[i], data[years[i]], true);
    if (latest) break;
  }

  if (earliest === null || latest === null) {
    return [new Date("9999-12-31T00:00:00"), new Date("0000-01-01T00:00:00")];
  }

  const toDate = (t) =>
    new Date(
      String(t.year).padStart(4, "0") +
        "-" +
        String(t.month + 1).padStart(2, "0") +
        "-" +
        String(t.day).padStart(2, "0") +
        "T00:00:00",
    );
  return [toDate(earliest), toDate(latest)];
}

/**
 * Fills the gaps in an aggregation so charts have a value for every bucket.
 * For each category in `returnValue`, every date in the date list that has no
 * historical value is set to 0. Existing values are never overwritten.
 *
 * @param {object} returnValue category -> { sum, values: {bucket: number}, entries }
 * @param {string|undefined} date ``"YYYY"`` -> keys are month names,
 *   ``"MMMMYYYY"`` -> keys are day numbers, undefined -> keys are years.
 * @param {string} dataStartDate ISO date, lower bound for the year list
 * @param {string} dataEndDate ISO date, upper bound for the year list
 * @returns {{sorting: string[], data: object}} the x-axis order and the filled data
 */
export function fillUpHistoricalData(
  returnValue,
  date,
  dataStartDate,
  dataEndDate,
) {
  const dateList = getDateList(date, dataStartDate, dataEndDate);

  Object.keys(returnValue).forEach((elemKey) => {
    let elem = returnValue[elemKey];
    dateList.forEach((dateElem) => {
      if (!Object.keys(elem.values).includes(dateElem)) {
        elem.values[dateElem] = 0;
      }
    });
    returnValue[elemKey] = elem;
  });

  return { sorting: dateList, data: returnValue };
}

/**
 * Adds one entry to a category's aggregate, creating it on first use.
 * Accumulates the running sum, the historical bucket value and the entry list.
 * Mutates and returns `returnValue`.
 *
 * @param {object} returnValue category -> { sum, values, entries } (may be empty)
 * @param {string} category the sub-category key (the leaf name for a leaf category)
 * @param {string|undefined} dateSelection granularity of the bucket key,
 *   same convention as getDateList(): undefined -> year, "YYYY" -> month,
 *   "MMMMYYYY" -> day
 * @param {object} elem entry, `amount` is parsed with +elem.amount
 * @returns {object} the same `returnValue`
 */
export function addToCategory(returnValue, category, dateSelection, elem) {
  const sum = +elem.amount;
  if (!returnValue[category])
    returnValue[category] = {
      sum: 0,
      values: {}, //historical values
      entries: [],
    };
  returnValue[category].sum += sum;
  const histValue = getHistoricalValue(dateSelection, elem);
  if (!returnValue[category].values[histValue.key])
    returnValue[category].values[histValue.key] = 0;
  returnValue[category].values[histValue.key] += histValue.value;
  returnValue[category].entries.push(elem);
  return returnValue;
}

export function strStartsWith(str, list) {
  for (let elem in list) {
    if (str.startsWith(list[elem])) {
      return true;
    }
  }
  return false;
}

/**
 * Resolves a dotted category path against a category tree.
 *
 * Tree shape: branches are objects keyed by category name, leaves are arrays
 * of info strings (categories.out.food = ["MIGROS", ...]). An empty path
 * returns the tree itself. Missing or unknown segments return undefined --
 * the walk stops instead of indexing `undefined`.
 *
 * Only caller: the `findCategory` getter in store.js, which calls this for
 * paths starting with "in"/"out"/"save" and returns the whole tree otherwise.
 *
 * @param {string} path dotted path, e.g. "out.food"; "" for the whole tree
 * @param {object|string[]} categoryTree tree to walk (branches objects, leaves arrays)
 * @returns {object|string[]|undefined} the node at that path
 */
export function resolveCategory(path, categoryTree) {
  let node = categoryTree;
  for (const part of path.split(".")) {
    if (part === "") return node;
    if (node === null || node === undefined) return undefined;
    node = node[part];
  }
  return node;
}

/**
 * Turns a category tree into the nested {id, label, children} shape the
 * Element UI tree component consumes.
 *
 * @param {string|undefined} path dotted path of the parent, "" at the root
 * @param {object|string[]} categoryTree branch (object) or leaf (string[])
 * @returns {Array<{id: string, label: string, children: Array}>} leaves -> []
 */
export function renderCategory(path, categoryTree) {
  if (!categoryTree || Array.isArray(categoryTree)) return [];
  return Object.keys(categoryTree).map((key) => {
    const newPath = isEmpty(path) ? key : path + "." + key;
    return {
      id: newPath,
      label: key,
      children: renderCategory(newPath, categoryTree[key]),
    };
  });
}

/**
 * Which bucket an entry belongs to in a historical series, and its value.
 *
 * @param {string|undefined} date same granularity convention as getDateList()
 * @param {object} elem entry with year / month / day / amount
 * @returns {{key: string, value: number}} bucket key and signed amount
 */
export function getHistoricalValue(date, elem) {
  let historicalValue = { key: undefined, value: +elem.amount };

  if (date) {
    if (!isNaN(+date)) {
      historicalValue.key = elem.month;
    } else {
      historicalValue.key = elem.day;
    }
  } else {
    historicalValue.key = elem.year;
  }
  return historicalValue;
}

/**
 * Narrows the store to one date slice. Returns the store itself (not a copy)
 * when no date is given.
 *
 * @param {object} fullData year -> month -> day -> entries
 * @param {string|undefined} date ``"YYYY"`` for a year, ``"MMMMYYYY"`` for a
 *   month, undefined for everything
 * @returns {object} the matching subtree (shared references, not deep-cloned)
 */
export function getDataByDate(fullData, date) {
  let data = fullData;

  if (date) {
    if (!isNaN(+date)) {
      data = {};
      forEachYear(fullData, (year) => {
        if (year === date) {
          data[year] = fullData[year];
        }
      });
    } else {
      data = {};
      forEachMonth(fullData, (year, month) => {
        if (month + year === date) {
          data[year] = {};
          data[year][month] = fullData[year][month];
        }
      });
    }
  }
  return data;
}

/**
 * The bucket keys for a given granularity -- the x-axis of every chart.
 *
 * @param {string|undefined} date undefined -> year numbers in
 *   [dataStartDate, dataEndDate]; ``"YYYY"`` -> the 12 month names;
 *   ``"MMMMYYYY"`` -> day numbers of that month ("1".."31")
 * @param {string} dataStartDate ISO date, only used when `date` is undefined
 * @param {string} dataEndDate ISO date, only used when `date` is undefined
 * @returns {string[]} bucket keys, in display order
 */
export function getDateList(date, dataStartDate, dataEndDate) {
  let datesList = [];

  if (date) {
    if (date.length === 4) {
      datesList = moment.months();
    } else if (date.length > 4) {
      const year = getYear(date);
      const month = getMonthAsNr(date);
      const monthlenght = new Date(+year, month, 0).getDate();
      for (let i = 1; i <= monthlenght; i++) {
        datesList.push("" + i);
      }
    }
  } else {
    let startYear = moment(dataStartDate).year();
    let endYear = moment(dataEndDate).year();
    for (; startYear <= endYear; startYear++) {
      datesList.push("" + startYear);
    }
  }
  return datesList;
}

/**
 * Joins together all arrays of this object
 * @param {*} obj Object with array at its leaves
 * @returns flattend array (all leaves joined together)
 */
export function join(obj) {
  if (Array.isArray(obj)) {
    return obj;
  } else if (typeof obj === "object") {
    let array = [];
    Object.keys(obj).forEach((key) => {
      array.push(...join(obj[key]));
    });
    return array;
  }
  return [];
}

/**
 * Finds the dotted path of the leaf that contains `findValue` (an info
 * string), searching a category tree depth-first. Returns false when no leaf
 * contains it.
 *
 * @param {string} path dotted path of `categoryTree` ("" at the root)
 * @param {string} findValue info string to look for in leaf arrays
 * @param {object|string[]} categoryTree tree to search
 * @returns {string|false} dotted path of the matching leaf, or false
 */
export function getCategoryPath(path, findValue, categoryTree) {
  let returnValue = false;
  if (Array.isArray(categoryTree) && categoryTree.includes(findValue)) {
    return path;
  } else if (typeof categoryTree === "object") {
    Object.keys(categoryTree).forEach(function (key) {
      let newValue = getCategoryPath(
        path + "." + key,
        findValue,
        categoryTree[key],
      );
      if (newValue) returnValue = newValue;
    });
  }
  return returnValue;
}

/**
 * Makes sure the year/month/day bucket exists in `data`, creating the missing
 * levels. Mutates `data`; the day bucket is left as an existing array.
 *
 * @param {object} data year -> month -> day -> entries, mutated in place
 * @param {string|number} year
 * @param {string} month month name, e.g. "May"
 * @param {string|number} day
 */
export function prepareDataOnDate(data, year, month, day) {
  if (!data[year]) data[year] = {};
  if (!data[year][month]) data[year][month] = {};
  if (!data[year][month][day]) data[year][month][day] = [];
}

/**
 * Reverse of removeRedundantData(): rebuilds the year/month/day fields on
 * every entry from the bucket it sits in, and normalises month names through
 * replaceMonthName(). Returns a new store data tree; does not mutate `data`.
 *
 * Note: the restored year/month/day/... fields are STRINGS taken from the
 * bucket keys, while the George parser writes them as numbers.
 *
 * @param {object} data year -> month -> day -> entries (date fields stripped)
 * @returns {object} new data tree with the date fields restored
 */
export function addRedundantData(data) {
  let returnValue = {};
  forEachElem(data, (year, month, day, elem) => {
    let replacedMonth = replaceMonthName(month);
    prepareDataOnDate(returnValue, year, replacedMonth, day);

    returnValue[year][replacedMonth][day].push({
      year: year,
      month: replacedMonth,
      day: day,
      ...elem,
    });
  });
  return returnValue;
}

/**
 * Strips the duplicated date fields (year, month, day, date) from every entry
 * before export, and returns a complete, versioned store envelope.
 *
 * @param {{categories: object, data: object}} data store (or anything shaped
 *   like {categories, data})
 * @returns {{version: string, categories: object, data: object}} exportable envelope
 */
export function removeRedundantData(data) {
  let returnValue = {
    version: dataVersion,
    categories: data.categories,
    data: {},
  };
  forEachElem(data.data, (year, month, day, elem) => {
    let copyElem = clone(elem);
    delete copyElem.year;
    delete copyElem.month;
    delete copyElem.day;
    delete copyElem.date;

    prepareDataOnDate(returnValue.data, year, month, day);

    returnValue.data[year][month][day].push(copyElem);
  });
  return returnValue;
}

export function download(categoryTree, data) {
  let downloadData = {
    categories: categoryTree,
    data: data,
  };
  return (
    "data:text/json;charset=utf-8," +
    encodeURIComponent(JSON.stringify(removeRedundantData(downloadData)))
  );
}

export function clone(obj) {
  if (null == obj || "object" != typeof obj) return obj;
  var copy = obj.constructor();
  for (var attr in obj) {
    // try fix https://ourcodeworld.com/articles/read/1425/how-to-fix-eslint-error-do-not-access-objectprototype-method-hasownproperty-from-target-object-no-prototype-builtins
    if (Object.prototype.hasOwnProperty.call(obj, attr)) {
      copy[attr] = obj[attr];
    }
    // if (obj.hasOwnProperty(attr)) copy[attr] = obj[attr];
  }
  return copy;
}

// TODO: sort this after plain utils(clone, isEmpty, ...), category function, data functions, graphic function

const replacements = [
  { repl: "January", find: ["Jänner", "jänner", "january", "januar"] },
  { repl: "February", find: ["Februar"] },
  { repl: "March", find: ["März"] },
  { repl: "April", find: ["april"] },
  { repl: "May", find: ["Mai"] },
  { repl: "June", find: ["Juni"] },
  { repl: "July", find: ["Juli"] },
  { repl: "August", find: ["august"] },
  { repl: "September", find: ["september"] },
  { repl: "October", find: ["Oktober"] },
  { repl: "November", find: ["november"] },
  { repl: "December", find: ["Dezember"] },
];
export function replaceMonthName(month) {
  let returnValue = month;
  replacements.forEach((repPair) => {
    repPair.find.forEach((find) => {
      if (month === find) {
        returnValue = repPair.repl;
        return;
      }
    });
    if (returnValue !== month) {
      return;
    }
  });
  return returnValue;
}

export function firstPartOfCategory(str) {
  const parts = str === "" ? [] : str.split(".");
  return parts.length > 0 ? parts[0] : "";
}

/** Last segment of a dotted category path: "out.food" -> "food". */
export function lastPartOfCategory(str) {
  if (str === "") return "";
  const parts = str.split(".");
  return parts[parts.length - 1];
}

/**
 * Elements can be assigend to multiple categories if the rootcategory (i.e "in", "out", "save", "...") are different.
 *
 * @param {*} elem element that should be checked
 * @param {string} categoryPath categorypath in which the element should be assigned
 */
export function isValidCat(elem, categoryPath) {
  if (!elem.category) {
    const rootCategory = firstPartOfCategory(categoryPath);
    if (["in", "out"].includes(rootCategory)) {
      if (rootCategory === "in" && +elem.amount < 0) {
        return false;
      } else if (rootCategory === "out" && +elem.amount > 0) {
        return false;
      }
    }
    return true;
  }
}

export function isEqualEntry(entry, compareEntry) {
  if (
    entry.year === compareEntry.year &&
    entry.month === compareEntry.month &&
    entry.day === compareEntry.day &&
    entry.info === compareEntry.info &&
    entry.amount === compareEntry.amount
  ) {
    return true;
  }
  return false;
}

const converterFunctions = [
  undefined, // v0
  function (oldData) {
    // v1 -> v2
    let returnValue = {};

    Object.keys(oldData.data).forEach((yearMonth) => {
      const year = getYear(yearMonth);
      const month = getMonthAsString(yearMonth);
      if (!returnValue[year]) returnValue[year] = {};
      if (!returnValue[year][month]) returnValue[year][month] = {};

      Object.keys(oldData.data[yearMonth]).forEach((day) => {
        returnValue[year][month][day] = oldData.data[yearMonth][day];
      });
    });
    return { version: "v2", categories: oldData.categories, data: returnValue };
  },
];

const versionedStore = /^v(\d+)$/;
const yearKey = /^\d{4}$/;
// Legacy v1 keys look like "November2015" (month name first, then year).
const legacyDateKey = /^[A-Za-z\u00C0-\u024F]+\d{4}$/;

function keysSample(object) {
  if (object == null || typeof object !== "object") {
    return String(object);
  }
  if (Array.isArray(object)) return `[array of ${object.length}]`;
  return Object.keys(object).slice(0, 4).join(", ") || "(none)";
}

function isPlainObject(value) {
  return value != null && typeof value === "object" && !Array.isArray(value);
}

/** Parses "v3" into 3. Returns undefined when the string is not a version. */
export function versionNumber(value) {
  const match = typeof value === "string" ? versionedStore.exec(value) : null;
  return match ? +match[1] : undefined;
}

function isLegacyDataRoot(data) {
  if (!isPlainObject(data)) return false;
  const keys = Object.keys(data);
  return keys.length === 0 || keys.some((key) => legacyDateKey.test(key));
}

function isYearMap(object) {
  const keys = Object.keys(object);
  return keys.length > 0 && keys.every((key) => yearKey.test(key));
}

/**
 * Works out which of the shapes that exist in the wild this file is.
 *
 * - "current"  { version, categories, data } -- any vN the app understands
 * - "legacy"   { categories, data: {"November2015": {day: [...]}} }
 *              no version field is allowed here and only here: files written
 *              before versioning existed are v0/v1 by definition.
 *
 * Everything else is rejected loudly. A bare year-keyed tree is deliberately
 * NOT accepted: a store file always states its version, so an unversioned
 * tree is either a legacy envelope or not ours at all. Anything that is not
 * this shape used to throw "TypeError: Cannot convert undefined or null to
 * object" from inside Object.keys, which told the user nothing.
 */
export function detectStoreShape(input) {
  if (!isPlainObject(input)) return "unknown";
  if (typeof input.version === "string" && versionedStore.test(input.version)) {
    return "current";
  }
  // No version is allowed only for the pre-versioning envelope (v0/v1).
  // A bare year-keyed tree is never valid: a store file always states its version.
  if (Object.keys(input).length === 0) return "unknown";
  if ("data" in input) {
    return isLegacyDataRoot(input.data) ? "legacy" : "unknown";
  }
  return "unknown";
}

function normalizeStoreShape(input) {
  switch (detectStoreShape(input)) {
    case "current": {
      const found = versionNumber(input.version);
      if (found > dataVersionNumber) {
        throw new Error(
          `This file was written by a newer version (${input.version}); ` +
            `this build reads up to v${dataVersionNumber}. ` +
            "Update FinanceChecker before importing it.",
        );
      }
      return input;
    }
    case "legacy":
      return input;
    default:
      throw new Error(
        "Unrecognized data file. Expected a FinanceChecker store " +
          "({version, categories, data}) or a legacy export; found: " +
          keysSample(input) +
          ". " +
          (isPlainObject(input) && isYearMap(input)
            ? "This looks like a bare analysis export: it has no version field. " +
              "Only files written by FinanceChecker carry one, so re-export it " +
              "from the app (or add a version) before importing."
            : "A store file must state its version; only the pre-versioning " +
              "(v0/v1) envelope may omit it."),
      );
  }
}

export function convert(oldData) {
  oldData = normalizeStoreShape(oldData);
  let currentVersionNr = oldData.version ? +oldData.version.charAt(1) : 1;
  // convert as long as it's not up-to-date
  while (currentVersionNr < dataVersionNumber) {
    oldData = converterFunctions[currentVersionNr](oldData);
    currentVersionNr = oldData.version ? +oldData.version.charAt(1) : 1;
  }
  return oldData;
}

/**
 * Replaces an entry: remove the old one (a silent no-op when it is not there,
 * see deleteElem) and insert the new one, which is bucketed by its own
 * year/month/day.
 *
 * Deliberately no same-day special case: delete + insert produces the same
 * contents in every case, and nothing in the app depends on the order of
 * entries within one day bucket. A same-day edit therefore moves the entry to
 * the end of its bucket; a cross-day edit moves it to the new day.
 *
 * @param {object} data year -> month -> day -> entries, mutated in place
 * @param {object} oldValue entry to replace (looked up by identity)
 * @param {object} newValue replacement entry
 */
export function updateElem(data, oldValue, newValue) {
  deleteElem(data, oldValue);
  insertElem(data, newValue);
}

/**
 * Removes one entry from its day bucket. Lookup is by IDENTITY (indexOf), so
 * `oldValue` must be the very object stored in the array.
 *
 * A missing entry is a silent no-op: no bucket, or an entry that is not in
 * the list (indexOf === -1), leaves the data untouched. Previously
 * splice(-1, 1) removed the LAST entry of the day -- silent data loss.
 *
 * @param {object} data year -> month -> day -> entries, mutated in place
 * @param {object} oldValue the entry object to remove
 * @returns {boolean} true when an entry was removed, false when nothing matched
 */
export function deleteElem(data, oldValue) {
  const dateList =
    data[oldValue.year] && data[oldValue.year][oldValue.month]
      ? data[oldValue.year][oldValue.month][oldValue.day]
      : undefined;
  if (!dateList) return false;
  const index = dateList.indexOf(oldValue);
  if (index === -1) return false;
  dateList.splice(index, 1);
  return true;
}

/**
 * Appends an entry to its day bucket, creating the year/month/day levels when
 * they do not exist yet.
 *
 * @param {object} data year -> month -> day -> entries, mutated in place
 * @param {object} newValue entry with year, month, day
 */
export function insertElem(data, newValue) {
  prepareDataOnDate(data, newValue.year, newValue.month, newValue.day);
  data[newValue.year][newValue.month][newValue.day].push(newValue);
}
