import { SortDirection, SortItem } from "../types/column.types";
import { getNestedValue } from "./objectUtils";

// Module-level reusable Intl.Collator avoids creating millions of collator instances during large sorts
const NATURAL_COLLATOR = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

/**
 * Compares two rows by a single column key and direction.
 * Places null/undefined values consistently at the end in both asc and desc orders.
 */
export function compareSingleColumn<TData = any>(
  a: TData,
  b: TData,
  sortBy: string,
  sortOrder: "asc" | "desc",
  customComparator?: (a: TData, b: TData) => number
): number {
  const valA = getNestedValue(a, sortBy);
  const valB = getNestedValue(b, sortBy);

  // 1. Handle Null / Undefined (always at the end)
  if (valA === undefined || valA === null) {
    if (valB === undefined || valB === null) return 0;
    return 1;
  }
  if (valB === undefined || valB === null) {
    return -1;
  }

  if (customComparator && typeof customComparator === "function") {
    const res = customComparator(a, b);
    return sortOrder === "desc" ? -res : res;
  }

  let comparison = 0;

  // 2. Numbers
  if (typeof valA === "number" && typeof valB === "number") {
    comparison = valA - valB;
  }
  // 3. Booleans
  else if (typeof valA === "boolean" && typeof valB === "boolean") {
    comparison = valA === valB ? 0 : valA ? -1 : 1;
  }
  // 4. Dates
  else if (valA instanceof Date && valB instanceof Date) {
    comparison = valA.getTime() - valB.getTime();
  }
  // 5. Date-like Strings
  else if (
    typeof valA === "string" &&
    typeof valB === "string" &&
    isIsoDateString(valA) &&
    isIsoDateString(valB)
  ) {
    comparison = new Date(valA).getTime() - new Date(valB).getTime();
  }
  // 6. Generic Strings (reused Intl.Collator for natural numeric & case-insensitive sorting)
  else {
    const strA = String(valA);
    const strB = String(valB);
    comparison = NATURAL_COLLATOR.compare(strA, strB);
  }

  return sortOrder === "desc" ? -comparison : comparison;
}

/**
 * Pure non-mutating sort comparator for tabular data (single column).
 */
export function sortRows<TData = any>(
  rows: TData[],
  sortBy: string | null,
  sortOrder: SortDirection,
  customComparator?: (a: TData, b: TData) => number
): TData[] {
  if (!rows || !rows.length || !sortBy || !sortOrder) {
    return rows;
  }

  const copy = [...rows];
  copy.sort((a, b) =>
    compareSingleColumn(a, b, sortBy, sortOrder, customComparator)
  );
  return copy;
}

/**
 * Pure non-mutating multi-column sort comparator.
 * Evaluates sort items in priority order until a non-zero comparison is found.
 */
export function sortRowsMulti<TData = any>(
  rows: TData[],
  sorts: SortItem[],
  comparators?: Record<string, ((a: TData, b: TData) => number) | undefined>
): TData[] {
  if (!rows || !rows.length || !sorts || sorts.length === 0) {
    return rows;
  }

  const copy = [...rows];
  copy.sort((a, b) => {
    for (let i = 0; i < sorts.length; i++) {
      const { key, order } = sorts[i];
      const cmp = compareSingleColumn(a, b, key, order, comparators?.[key]);
      if (cmp !== 0) return cmp;
    }
    return 0;
  });
  return copy;
}

function isIsoDateString(val: string): boolean {
  if (val.length < 10) return false;
  // Basic ISO 8601 regex check (e.g. 2026-08-29 or 2026-08-29T12:00:00.000Z)
  return /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?)?$/.test(
    val
  );
}
