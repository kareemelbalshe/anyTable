import React from "react";
import { ColumnDef, ColumnSummaryType } from "../types/column.types";
import { TableMessages } from "../i18n";
import { getNestedValue } from "./objectUtils";

export type ComputedSummaryResult =
  | { kind: "standard"; label: string; formatted: string; isNumeric: boolean }
  | { kind: "custom"; node: React.ReactNode };

function formatComputedNumber(
  num: number,
  col: ColumnDef<any>,
  decimals = 2
): string {
  const formatted = num.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
  if (col.type === "currency") {
    return `${formatted} ${col.currency || "EGP"}`;
  }
  return formatted;
}

function getSummaryPrefix(
  type: ColumnSummaryType,
  messages?: Partial<TableMessages>
): string {
  switch (type) {
    case "sum":
      return messages?.summarySum ?? "Sum";
    case "avg":
      return messages?.summaryAvg ?? "Avg";
    case "min":
      return messages?.summaryMin ?? "Min";
    case "max":
      return messages?.summaryMax ?? "Max";
    case "count":
      return messages?.summaryCount ?? "Count";
  }
}

/**
 * Computes summary / aggregation metadata for a column across the given rows.
 * Single-pass O(N) with O(1) memory (no `Math.min(...arr)` / `Math.max(...arr)` stack-overflow risk on 100k–1M+ rows).
 * Shared between TableFooter and TableCardList.
 */
export function computeColumnSummaryValue<TData = any>(
  col: ColumnDef<TData>,
  rows: TData[],
  messages?: Partial<TableMessages>
): ComputedSummaryResult | null {
  if (!col.summary) return null;

  if (typeof col.summary === "function") {
    const values = rows.map((row) => getNestedValue(row, col.key));
    return { kind: "custom", node: col.summary(values, rows) };
  }

  const label = col.summaryLabel ?? getSummaryPrefix(col.summary, messages);

  if (col.summary === "count") {
    let count = 0;
    for (let i = 0; i < rows.length; i++) {
      const v = getNestedValue(rows[i], col.key);
      if (v !== undefined && v !== null && v !== "") {
        count++;
      }
    }
    return {
      kind: "standard",
      label,
      formatted: count.toLocaleString(),
      isNumeric: false,
    };
  }

  let numericCount = 0;
  let sum = 0;
  let min = Infinity;
  let max = -Infinity;

  for (let i = 0; i < rows.length; i++) {
    const raw = getNestedValue(rows[i], col.key);
    if (raw === undefined || raw === null || raw === "") continue;
    const n = typeof raw === "number" ? raw : Number(raw);
    if (isNaN(n) || !isFinite(n)) continue;
    numericCount++;
    sum += n;
    if (n < min) min = n;
    if (n > max) max = n;
  }

  let computed = 0;
  if (numericCount > 0) {
    switch (col.summary) {
      case "sum":
        computed = sum;
        break;
      case "avg":
        computed = sum / numericCount;
        break;
      case "min":
        computed = min;
        break;
      case "max":
        computed = max;
        break;
    }
  }

  return {
    kind: "standard",
    label,
    formatted: formatComputedNumber(computed, col),
    isNumeric: true,
  };
}
