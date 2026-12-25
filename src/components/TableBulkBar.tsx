import React, { useState } from "react";
import { BulkAction } from "../types/table.types";
import { TableMessages, enMessages } from "../i18n";

export interface TableBulkBarProps<TData = any> {
  selectedRows: TData[];
  selectedKeys: (string | number)[];
  bulkActions: BulkAction<TData>[];
  onClearSelection: () => void;
  onRefresh: () => Promise<void>;
  messages?: TableMessages;
  dir?: "ltr" | "rtl" | "auto";
}

const VARIANT_CLASSES: Record<
  NonNullable<BulkAction["variant"]>,
  string
> = {
  primary:
    "bg-primary text-white hover:bg-primary-soft shadow-sm shadow-primary/20",
  danger:
    "bg-red-600 text-white hover:bg-red-700 shadow-sm shadow-red-600/20",
  warning:
    "bg-amber-500 text-white hover:bg-amber-600 shadow-sm shadow-amber-500/20",
  success:
    "bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm shadow-emerald-600/20",
  neutral:
    "bg-white dark:bg-slate-800 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-slate-700",
};

function TableBulkBarInner<TData = any>({
  selectedRows,
  selectedKeys,
  bulkActions,
  onClearSelection,
  onRefresh,
  messages = enMessages,
  dir = "ltr",
}: TableBulkBarProps<TData>) {
  const [loadingActionId, setLoadingActionId] = useState<string | null>(null);

  if (selectedRows.length === 0 || bulkActions.length === 0) {
    return null;
  }

  const handleActionClick = async (action: BulkAction<TData>) => {
    setLoadingActionId(action.id);
    try {
      await action.onClick(selectedRows, selectedKeys, {
        clearSelection: onClearSelection,
        refresh: onRefresh,
      });
    } finally {
      setLoadingActionId(null);
    }
  };

  return (
    <div
      dir={dir}
      className="w-full px-4 py-2.5 rounded-2xl border border-primary/25 bg-primary/10 dark:bg-primary/15 flex flex-wrap items-center justify-between gap-3 any-table-fade-in"
    >
      <div className="flex items-center gap-2.5 text-xs font-bold text-primary">
        <span className="inline-flex items-center justify-center min-w-6 h-6 px-1.5 rounded-lg bg-primary text-white text-[11px] font-black shadow-xs">
          {selectedRows.length}
        </span>
        <span>{messages.selectedCount}</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {bulkActions.map((action) => {
          const isBusy = loadingActionId === action.id;
          const variant = action.variant || "neutral";

          return (
            <button
              key={action.id}
              type="button"
              disabled={Boolean(loadingActionId)}
              onClick={() => handleActionClick(action)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all active:scale-95 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]}`}
            >
              {isBusy ? (
                <svg className="w-3.5 h-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8v8H4z"
                  />
                </svg>
              ) : (
                action.icon && <span>{action.icon}</span>
              )}
              <span>{action.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          disabled={Boolean(loadingActionId)}
          onClick={onClearSelection}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-200/70 dark:hover:bg-slate-800 transition cursor-pointer disabled:opacity-50"
        >
          <span>✕</span>
          <span>{messages.clearSelection}</span>
        </button>
      </div>
    </div>
  );
}

export const TableBulkBar = React.memo(TableBulkBarInner) as typeof TableBulkBarInner;
