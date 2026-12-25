import { getNestedValue } from "./objectUtils";

/**
 * Compiles a reusable single-row search matcher once per query so flat & tree filtering
 * do not re-normalize or re-tokenize the query for every row/node.
 */
export function createSearchRowMatcher<TData = any>(
  query: string,
  searchableKeys?: (string | keyof TData)[],
  customFilter?: (row: TData, search: string) => boolean
): ((row: TData) => boolean) | null {
  if (!query || typeof query !== "string" || !query.trim()) return null;

  const normalizedQuery = query.trim().toLowerCase();

  if (customFilter && typeof customFilter === "function") {
    return (row: TData) => customFilter(row, normalizedQuery);
  }

  const queryTokens = normalizedQuery.split(/\s+/).filter(Boolean);
  const hasExplicitKeys = Boolean(searchableKeys && searchableKeys.length > 0);

  return (row: TData) => {
    if (!row || typeof row !== "object") return false;

    const valuesToSearch: string[] = [];

    if (hasExplicitKeys && searchableKeys) {
      for (let i = 0; i < searchableKeys.length; i++) {
        const val = getNestedValue(row, searchableKeys[i] as string);
        if (val !== null && val !== undefined) {
          if (typeof val === "object") {
            valuesToSearch.push(JSON.stringify(val).toLowerCase());
          } else {
            valuesToSearch.push(String(val).toLowerCase());
          }
        }
      }
    } else {
      extractSearchableStrings(row, valuesToSearch);
    }

    const rowText = valuesToSearch.join(" ");
    return queryTokens.every((token) => rowText.includes(token));
  };
}

/**
 * Filters a list of rows locally by checking whether any searchable column's value matches the search query.
 */
export function filterRowsBySearch<TData = any>(
  rows: TData[],
  query: string,
  searchableKeys?: (string | keyof TData)[],
  customFilter?: (row: TData, search: string) => boolean
): TData[] {
  if (!rows || !rows.length) return [];
  const matcher = createSearchRowMatcher(query, searchableKeys, customFilter);
  if (!matcher) return rows;
  return rows.filter(matcher);
}

function extractSearchableStrings(obj: any, collector: string[], depth = 0): void {
  if (depth > 4 || obj === null || obj === undefined) return;

  if (typeof obj !== "object") {
    collector.push(String(obj).toLowerCase());
    return;
  }

  if (Array.isArray(obj)) {
    for (const item of obj) {
      extractSearchableStrings(item, collector, depth + 1);
    }
    return;
  }

  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      // Skip internal keys and passwords
      if (key.startsWith("__") || key.toLowerCase().includes("password")) continue;
      extractSearchableStrings(obj[key], collector, depth + 1);
    }
  }
}
