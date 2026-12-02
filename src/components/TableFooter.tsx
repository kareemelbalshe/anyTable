import React from "react";
import { ColumnDef, ColumnSummaryType } from "../types/column.types";
import { getNestedValue } from "../adapters/objectUtils";
import { useAnyTableTheme } from "../theme/themeContext";
import { TableMessages, enMessages } from "../i18n";

export interface TableFooterProps<TData = any> {
  columns: ColumnDef<TData>[];
  rows: TData[];
  hasExpandable?: boolean;
  selectable?: boolean;
  hasActions?: boolean;
  pinnedStyles?: Record<string, React.CSSProperties>;
  columnWidths?: Record<string, number>;
  dir?: "ltr" | "rtl" | "auto";
  messages?: TableMessages;
}

function formatComputedNumber(
  num: number,
  col: ColumnDef<any>,
  decimals = 2
): string {
  if (col.type === "currency") {
    const formatted = num.toLocaleString(undefined, {
      minimumFractionDigits: 0,
      maximumFractionDigits: decimals,
    });
    return `${formatted} ${col.currency || "EGP"}`;
  }
  return num.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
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

export function TableFooter<TData = any>({
  columns,
  rows,
  hasExpandable = false,
  selectable = false,
  hasActions = false,
  pinnedStyles = {},
  columnWidths = {},
  dir = "ltr",
  messages = enMessages,
}: TableFooterProps<TData>) {
  const theme = useAnyTableTheme();
  const isRtl = dir === "rtl";

  const hasAnySummary = columns.some((col) => Boolean(col.summary));
  if (!hasAnySummary || rows.length === 0) {
    return null;
  }

  return (
    <tfoot className="bg-gray-50/95 dark:bg-slate-800/90 border-t-2 border-gray-200 dark:border-gray-700 font-semibold text-xs text-gray-800 dark:text-gray-100">
      <tr>
        {hasExpandable && <td className="w-10 px-2 py-3" />}
        {selectable && <td className="w-11 px-4 py-3" />}

        {columns.map((col, idx) => {
          const colKey = String(col.key);
          const pinnedStyle = pinnedStyles[colKey];
          const isPinned = Boolean(pinnedStyle);

          const alignClass =
            col.align === "center"
              ? "text-center"
              : col.align === "right"
              ? "text-right"
              : col.align === "left"
              ? "text-left"
              : isRtl
              ? "text-right"
              : "text-left";

          const cellStyle: React.CSSProperties = {
            width: columnWidths[colKey] ?? col.width,
            minWidth: col.minWidth,
            maxWidth: col.maxWidth,
            ...(isPinned ? pinnedStyle : {}),
            backgroundColor: isPinned
              ? theme.colors?.theadBg || (theme.colors?.tableBg ?? undefined)
              : undefined,
          };

          let content: React.ReactNode = null;

          if (typeof col.summary === "function") {
            const values = rows.map((row) => getNestedValue(row, col.key));
            content = col.summary(values, rows);
          } else if (col.summary) {
            const values = rows.map((row) => getNestedValue(row, col.key));
            const label = col.summaryLabel ?? getSummaryPrefix(col.summary, messages);

            if (col.summary === "count") {
              const count = values.filter(
                (v) => v !== undefined && v !== null && v !== ""
              ).length;
              content = (
                <span className="inline-flex items-center gap-1.5">
                  <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
                    {label}:
                  </span>
                  <span className="font-bold text-gray-900 dark:text-white">
                    {count.toLocaleString()}
                  </span>
                </span>
              );
            } else {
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
                      numericValues.reduce((acc, n) => acc + n, 0) /
                      numericValues.length;
                    break;
                  case "min":
                    computed = Math.min(...numericValues);
                    break;
                  case "max":
                    computed = Math.max(...numericValues);
                    break;
                }
              }

              content = (
                <span className="inline-flex items-center gap-1.5">
                  <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
                    {label}:
                  </span>
                  <span className="font-bold text-primary">
                    {formatComputedNumber(computed, col)}
                  </span>
                </span>
              );
            }
          } else if (idx === 0) {
            content = (
              <span className="text-[11px] uppercase tracking-wider font-bold text-gray-500 dark:text-gray-400">
                {messages.summaryTotal}
              </span>
            );
          }

          return (
            <td
              key={colKey}
              style={cellStyle}
              className={`py-3 px-4 whitespace-nowrap ${alignClass} ${
                isPinned
                  ? isRtl
                    ? "border-l border-gray-200/60 dark:border-gray-700/60"
                    : "border-r border-gray-200/60 dark:border-gray-700/60"
                  : ""
              }`}
            >
              {content}
            </td>
          );
        })}

        {hasActions && <td className="py-3 px-4" />}
      </tr>
    </tfoot>
  );
}
