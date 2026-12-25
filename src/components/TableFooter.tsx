import React, { useMemo } from "react";
import { ColumnDef } from "../types/column.types";
import { useAnyTableTheme } from "../theme/themeContext";
import { TableMessages, enMessages } from "../i18n";
import { computeColumnSummaryValue } from "../adapters/summaryUtils";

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

function TableFooterInner<TData = any>({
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

  const hasAnySummary = useMemo(
    () => columns.some((col) => Boolean(col.summary)),
    [columns]
  );

  // Memoize potentially heavy 100k-row summary calculations so scroll frames never re-aggregate
  const summaryResults = useMemo(() => {
    if (!hasAnySummary || rows.length === 0) return [];
    return columns.map((col) => computeColumnSummaryValue(col, rows, messages));
  }, [hasAnySummary, columns, rows, messages]);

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

          const computed = summaryResults[idx];
          let content: React.ReactNode = null;

          if (computed) {
            if (computed.kind === "custom") {
              content = computed.node;
            } else {
              content = (
                <span className="inline-flex items-center gap-1.5">
                  <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
                    {computed.label}:
                  </span>
                  <span
                    className={
                      computed.isNumeric
                        ? "font-bold text-primary"
                        : "font-bold text-gray-900 dark:text-white"
                    }
                  >
                    {computed.formatted}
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
              data-col-key={colKey}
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

export const TableFooter = React.memo(TableFooterInner) as typeof TableFooterInner;
