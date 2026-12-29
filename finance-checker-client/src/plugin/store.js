import Vue from "vue";
import Vuex from "vuex";
import {
  moment,
  forEachElem,
  findEarliestLatestDate,
  fillUpHistoricalData,
  addToCategory,
  strStartsWith,
  resolveCategory,
  getDataByDate,
  flatten,
  getDateList,
  isEmpty,
  addRedundantData,
  clone,
  firstPartOfCategory,
  lastPartOfCategory,
  isValidCat,
  updateElem,
  deleteElem,
  insertElem,
} from "./utils";

Vue.use(Vuex);

const debug = import.meta.env.DEV;

const store = new Vuex.Store({
  state: {
    categories: {},
    data: {},
    dataStartDate: "1900-01-01",
    dataEndDate: "9999-12-31",
    firstTimeTour: true,
  },
  strict: debug,
  getters: {
    isfirstTimeTour: (state) => state.firstTimeTour,
    categories: (state) => state.categories,
    data: (state) => state.data,
    hasData: (state) => !isEmpty(state.data),
    disabledDates: (state) => (date) => {
      return (
        date.getTime() < moment(state.dataStartDate) ||
        date.getTime() > moment(state.dataEndDate)
      );
    },
    findCategory: (state) => (path) => {
      if (!strStartsWith(path, ["in", "out", "save"])) return state.categories;
      return resolveCategory(path, state.categories);
    },
    /**
     * TODO: this should only be a filter
     * the assignment to categories should be a nother function
     * @param {string} categoryPath the path of the category whos subcategories should be obtained. If the category itself is a leaf, its last path segment is used as the single key.
     * @param {string} date the date can be "undefined", a year (i.e 2010) or a month (MMMMYYYY, i.e. February2000)
     * @returns {object} creates an object with following structure:
     * - sorting {array}: list with the sorted keys of the historical data (i.e [2000, 2001, ..., 2020], [Jannuar, Feb...., December], [01, 02, ..., 31])
     * - data {object}: Object with the subcategories of the given categoryPath as keys. Each entry of the data consists of three values:
     *  - category {string}: name of the category
     *  - sum {integer}: sum of all entries in this category by a given date
     *  - values {object}: historical data (all date entries are classified into historical data).
     *            So the historical key is dependent on the given date format. If date is "undefined" then the years are the keys. If the given date is a year (i.e 2010) then the months are the keys and if the year is of format (MMMMYYYY, i.e. February2000) then the keys are the days of this month.
     *            the value is the sum of all entries in this historical category.
     */
    filterOnCategoryAndDate: (state, getters) => (categoryPath, date) => {
      const categoryTree = getters.findCategory(categoryPath);
      // A leaf category is an array of info strings; it has no subcategories,
      // so its own name (last path segment) is the single bucket in the result.
      const leafName = lastPartOfCategory(categoryPath);
      const categoryList = {};
      const returnValue = {};

      if (Array.isArray(categoryTree)) {
        categoryList[leafName] = categoryTree;
        returnValue[leafName] = { sum: 0, values: {}, entries: [] };
      } else if (categoryTree && typeof categoryTree === "object") {
        Object.keys(categoryTree).forEach((key) => {
          categoryList[key] = flatten(categoryTree[key]);
        });
      }

      const data = getDataByDate(state.data, date);

      forEachElem(data, (year, month, day, elem) => {
        const workElem = clone(elem);
        workElem.date = moment(year + month + day, "YYYYMMMMD").format(
          "YYYY-MM-DD",
        );
        const cat = getCorrespondingCategory(
          workElem,
          categoryPath,
          categoryList,
        );
        if (cat) {
          addToCategory(returnValue, cat, date, workElem);
        }
      });

      return fillUpHistoricalData(
        returnValue,
        date,
        state.dataStartDate,
        state.dataEndDate,
      );
    },
    dateList: (state) => (date) => {
      return getDateList(date, state.dataStartDate, state.dataEndDate);
    },
  },
  mutations: {
    setToured(state) {
      state.firstTimeTour = false;
    },
    setCategories(state, categoryTree) {
      state.categories = categoryTree;
    },
    setData(state, data) {
      state.data = data;
    },
    setDataStartDate(state, dataStartDate) {
      state.dataStartDate = dataStartDate;
    },
    setDataEndDate(state, dataEndDate) {
      state.dataEndDate = dataEndDate;
    },
    /**
     * Edit entry. If oldEntry and newEntry are given, then an update is initiated.
     * If only oldEntry is given then the corresponding entry will be deleted.
     * If only a newEntry is given then the entry will be added to the store.
     * @param {object} param
     * - oldEntry
     * - newEntry
     */
    updateEntriy(state, { oldEntry, newEntry }) {
      if (oldEntry) {
        if (newEntry) {
          // update
          updateElem(state.data, oldEntry, newEntry);
        } else {
          // delete
          deleteElem(state.data, oldEntry);
        }
      } else if (newEntry) {
        //insert
        insertElem(state.data, newEntry);
      }
    },
    buildCategory(state, categoryPath) {
      const parts = categoryPath.split(".");
      let categoryTree = state.categories;
      for (let idx in parts) {
        const part = parts[idx];
        if (categoryTree[part]) {
          if (Array.isArray(categoryTree[part])) {
            if (isEmpty(categoryTree[part])) {
              categoryTree[part] = {};
            } else {
              categoryTree[part] = { other: categoryTree[part] };
            }
          }
        } else {
          if (idx == parts.length - 1) {
            categoryTree[part] = [];
          } else {
            categoryTree[part] = {};
          }
        }
        categoryTree = categoryTree[part];
      }
    },
    addToCategory(state, { elem, categoryPath }) {
      const parts = categoryPath.split("."); //todo substitute with common method (check resolveCategory function)
      let categoryTree = state.categories;
      for (let idx in parts) {
        const part = parts[idx];
        if (categoryTree[part]) {
          if (Array.isArray(categoryTree[part])) {
            categoryTree[part].push(elem.info);
          }
          categoryTree = categoryTree[part];
        }
      }
    },
  },
  actions: {
    setData({ commit }, data) {
      let categoryTree = data.categories;
      commit("setData", addRedundantData(data.data));

      const startEndDates = findEarliestLatestDate(data.data);

      commit("setDataStartDate", moment(startEndDates[0]).format("YYYY-MM-DD"));
      commit("setDataEndDate", moment(startEndDates[1]).format("YYYY-MM-DD"));
      // special categories preprocessing (adding to categories-object) if not existent
      forEachElem(data.data, (year, month, day, elem) => {
        if (elem.category) {
          const strParts = elem.category.split(".");
          let lastCategoryTree = categoryTree;
          for (let index in strParts) {
            const part = strParts[index];
            // if category does not exist yet
            if (!lastCategoryTree[part]) {
              //if it is the last category
              if (index == strParts.length - 1) {
                lastCategoryTree[part] = [];
              } else {
                //else if there are subcategories waiting
                lastCategoryTree[part] = {};
              }
            }
            lastCategoryTree = lastCategoryTree[part]; // go deeper
          }
        }
      });
      commit("setCategories", categoryTree);
      return new Promise((resolve) => {
        resolve();
      });
    },
  },
});

/**
 * Given a category tree and an element, this function returns the category to which the element belongs to.
 * If the element has a special category configured then the root of this category will be returned
 * TODO: Document further and correctly
 * @param {*} elem
 * @param {*} categoryPath
 * @param {*} categoryList
 */
function getCorrespondingCategory(elem, categoryPath, categoryList) {
  // An entry with an explicit category path wins over the info-list match.
  if (elem.category && elem.category.startsWith(categoryPath)) {
    let str = elem.category.replace(categoryPath, "");
    str = cleanStringHead(str);
    const firstPart = firstPartOfCategory(str);
    if (!isEmpty(firstPart)) return firstPart;
    // The entry sits exactly on the selected leaf category: use its name.
    return lastPartOfCategory(categoryPath);
  }

  for (const cat of Object.keys(categoryList)) {
    const subcatPath = isEmpty(categoryPath) ? cat : categoryPath + "." + cat;
    if (categoryList[cat].includes(elem.info) && isValidCat(elem, subcatPath)) {
      return cat;
    }
  }
  return false;
}

function cleanStringHead(str) {
  if (str.startsWith(".")) {
    return str.replace(".", "").trim();
  }
  return str;
}

export default store;
