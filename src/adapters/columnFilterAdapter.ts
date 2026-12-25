import { ColumnDef } from "../types/column.types";
import { getNestedValue } from "./objectUtils";

/**
 * Removes empty, null, or undefined filter entries.
 */
export function cleanActiveFilters(
  filters: Record<string, any> = {}
): Record<string, any> {
  const cleaned: Record<string, any> = {};
  for (const [key, val] of Object.entries(filters)) {
    if (val === undefined || val === null) continue;
    if (typeof val === "string" && val.trim() === "") continue;
    cleaned[key] = typeof val === "string" ? val.trim() : val;
  }
  return cleaned;
}

/**
 * Evaluates numeric filter expressions such as ">=100", "<=500", ">10", "<20", "=50", or plain numbers.
 */
function matchesNumericFilter(cellVal: any, filterStr: string): boolean {
  const trimmed = filterStr.trim();
  const match = trimmed.match(/^(>=|<=|>|<|=)\s*(-?\d+(?:\.\d+)?)$/);
  const numericCell = Number(cellVal);

  if (match && !isNaN(numericCell)) {
    const operator = match[1];
    const target = Number(match[2]);
    switch (operator) {
      case ">=":
        return numericCell >= target;
      case "<=":
        return numericCell <= target;
      case ">":
        return numericCell > target;
      case "<":
        return numericCell < target;
      case "=":
        return numericCell === target;
    }
  }

  const plainTarget = Number(trimmed);
  if (!isNaN(plainTarget) && !isNaN(numericCell) && trimmed !== "") {
    return numericCell === plainTarget || String(cellVal).includes(trimmed);
  }

  return String(cellVal ?? "")
    .toLowerCase()
    .includes(trimmed.toLowerCase());
}

/**
 * Compiles a reusable single-row column filter matcher once per filter set so flat & tree filtering
 * avoid rebuilding `colMap` and cleaning active filter entries for every row/node.
 */
export function createColumnFilterRowMatcher<TData = any>(
  filters: Record<string, any>,
  columns: ColumnDef<TData>[]
): ((row: TData) => boolean) | null {
  const activeFilters = cleanActiveFilters(filters);
  const entries = Object.entries(activeFilters);
  if (entries.length === 0) return null;

  const colMap = new Map<string, ColumnDef<TData>>();
  for (let i = 0; i < columns.length; i++) {
    const col = columns[i];
    colMap.set(String(col.key), col);
  }

  return (row: TData) => {
    for (let i = 0; i < entries.length; i++) {
      const [colKey, rawFilterVal] = entries[i];
      const col = colMap.get(colKey);

      if (col?.filterFn) {
        if (!col.filterFn(row, String(rawFilterVal))) return false;
        continue;
      }

      const cellVal = getNestedValue(row, colKey);
      const filterType = col?.filterable;

      if (col?.type === "boolean" || filterType === "boolean") {
        const expected = String(rawFilterVal).toLowerCase();
        if (String(Boolean(cellVal)) !== expected) return false;
        continue;
      }

      if (
        filterType === "select" ||
        col?.type === "status" ||
        (col?.filterOptions && col.filterOptions.length > 0)
      ) {
        if (
          String(cellVal ?? "").toLowerCase() !==
          String(rawFilterVal).toLowerCase()
        ) {
          return false;
        }
        continue;
      }

      if (
        col?.type === "number" ||
        col?.type === "currency" ||
        filterType === "number"
      ) {
        if (!matchesNumericFilter(cellVal, String(rawFilterVal))) return false;
        continue;
      }

      if (
        col?.type === "date" ||
        col?.type === "datetime" ||
        filterType === "date"
      ) {
        const filterStr = String(rawFilterVal).toLowerCase();
        const rawStr = String(cellVal ?? "").toLowerCase();
        let isoDate = "";
        if (cellVal) {
          const parsed = new Date(cellVal);
          if (!isNaN(parsed.getTime())) {
            isoDate = parsed.toISOString().slice(0, 10);
          }
        }
        if (!rawStr.includes(filterStr) && !isoDate.includes(filterStr)) {
          return false;
        }
        continue;
      }

      if (
        !String(cellVal ?? "")
          .toLowerCase()
          .includes(String(rawFilterVal).toLowerCase())
      ) {
        return false;
      }
    }
    return true;
  };
}

/**
 * Filters client-side rows using per-column filter values.
 */
export function filterRowsByColumns<TData = any>(
  rows: TData[],
  filters: Record<string, any>,
  columns: ColumnDef<TData>[]
): TData[] {
  const matcher = createColumnFilterRowMatcher(filters, columns);
  if (!matcher) return rows;
  return rows.filter(matcher);
}
