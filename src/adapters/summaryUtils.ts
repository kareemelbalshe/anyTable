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

function getSummaryPrefix(type: ColumnSummaryType, messages: TableMessages): string {
  switch (type) {
    case "sum":
      return messages.summarySum;
    case "avg":
      return messages.summaryAvg;
    case "min":
      return messages.summaryMin;
    case "max":
      return messages.summaryMax;
    case "count":
      return messages.summaryCount;
  }
}

/**
 * Computes summary / aggregation metadata for a column across the given rows.
 * Shared between TableFooter and TableCardList.
 */
export function computeColumnSummaryValue<TData = any>(
  col: ColumnDef<TData>,
  rows: TData[],
  messages: TableMessages
): ComputedSummaryResult | null {
  if (!col.summary) return null;

  const values = rows.map((row) => getNestedValue(row, col.key));

  if (typeof col.summary === "function") {
    return { kind: "custom", node: col.summary(values, rows) };
  }

  const label = col.summaryLabel ?? getSummaryPrefix(col.summary, messages);

  if (col.summary === "count") {
    const count = values.filter(
      (v) => v !== undefined && v !== null && v !== ""
    ).length;
    return {
      kind: "standard",
      label,
      formatted: count.toLocaleString(),
      isNumeric: false,
    };
  }

  const numericValues = values
    .map((v) => (typeof v === "number" ? v : Number(v)))
    .filter((n) => !isNaN(n) && isFinite(n));

  let computed = 0;
  if (numericValues.length > 0) {
    switch (col.summary) {
      case "sum":
        computed = numericValues.reduce((acc, n) => acc + n, 0);
        break;
      case "avg":
        computed =
          numericValues.reduce((acc, n) => acc + n, 0) / numericValues.length;
        break;
      case "min":
        computed = Math.min(...numericValues);
        break;
      case "max":
        computed = Math.max(...numericValues);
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
