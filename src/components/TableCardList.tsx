import React, { useState, useEffect, useCallback } from "react";
import { ColumnDef, ColumnFilterOption, SortDirection, SortItem } from "../types/column.types";
import { TableAction, ActionContext } from "../types/action.types";
import {
  ExpandableConfig,
  CellEditParams,
  GroupByConfig,
  ResponsiveCardRenderContext,
} from "../types/table.types";
import { CellRenderer } from "../renderers/CellRenderer";
import { ActionRenderer } from "../renderers/ActionRenderer";
import { TableEmptyState } from "./TableEmptyState";
import { TableMessages, enMessages } from "../i18n";
import { getNestedValue } from "../adapters/objectUtils";
import { computeColumnSummaryValue } from "../adapters/summaryUtils";
import { TableRenderItem } from "../adapters/groupingAdapter";

export interface TableCardListProps<TData = any> {
  rows: TData[];
  summaryRows?: TData[];
  columns: ColumnDef<TData>[];
  actions?: TableAction<TData>[];
  actionContext: ActionContext<TData>;
  rowKeyResolver: (row: TData, index: number) => string | number;
  loading?: boolean;
  loadingComponent?: React.ReactNode;
  emptyComponent?: React.ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  selectable?: boolean;
  selectedKeys?: Set<string | number>;
  allSelected?: boolean;
  isIndeterminate?: boolean;
  onToggleSelectRow?: (key: string | number, row: TData) => void;
  onToggleSelectAll?: () => void;
  onRowClick?: (row: TData, index: number, event: React.MouseEvent<any>) => void;
  rowClassName?: string | ((row: TData, index: number) => string);
  // Sorting controls
  isSortingEnabled?: boolean;
  sorts?: SortItem[];
  sortBy?: string | null;
  sortOrder?: SortDirection;
  onSort?: (key: string, isMulti?: boolean) => void;
  onSetSorting?: (key: string | null, order: SortDirection) => void;
  // Column Filters
  showColumnFilters?: boolean;
  columnFilters?: Record<string, any>;
  onColumnFilterChange?: (key: string, value: any) => void;
  autoFilterOptionsByCol?: Record<string, ColumnFilterOption[]>;
  // Expandable Rows
  expandable?: ExpandableConfig<TData>;
  expandedKeys?: Set<string | number>;
  isRowExpandable?: (row: TData, index: number) => boolean;
  onToggleExpandRow?: (key: string | number) => void;
  // Inline Editing & Undo/Redo
  onCellEdit?: (params: CellEditParams<TData>) => Promise<void | boolean> | void | boolean;
  externalOptimisticEdits?: Record<string, Record<string, any>>;
  highlightedCells?: Record<string, boolean>;
  // Grouping & Tree Data
  renderItems?: TableRenderItem<TData>[];
  groupConfig?: GroupByConfig<TData> | null;
  onToggleGroup?: (groupKey: string) => void;
  treeIndentSize?: number;
  onToggleTreeNode?: (key: string | number, row?: TData) => void;
  // Summary & Custom Card Renderer
  showSummary?: boolean;
  renderCard?: (
    row: TData,
    index: number,
    context: ResponsiveCardRenderContext<TData>
  ) => React.ReactNode;
  dir?: "ltr" | "rtl" | "auto";
  messages?: TableMessages;
}

function applyOptimisticOverrides<TData>(
  row: TData,
  overrides?: Record<string, any>
): TData {
  if (!overrides) return row;
  const clone: any = { ...(row as any) };
  for (const [key, val] of Object.entries(overrides)) {
    if (!key.includes(".")) {
      clone[key] = val;
    } else {
      const parts = key.split(".");
      let curr = clone;
      for (let i = 0; i < parts.length - 1; i++) {
        const part = parts[i];
        curr[part] = curr[part] && typeof curr[part] === "object" ? { ...curr[part] } : {};
        curr = curr[part];
      }
      curr[parts[parts.length - 1]] = val;
    }
  }
  return clone;
}

export function TableCardList<TData = any>({
  rows,
  summaryRows,
  columns,
  actions,
  actionContext,
  rowKeyResolver,
  loading = false,
  loadingComponent,
  emptyComponent,
  emptyTitle,
  emptyDescription,
  selectable = false,
  selectedKeys,
  allSelected = false,
  isIndeterminate = false,
  onToggleSelectRow,
  onToggleSelectAll,
  onRowClick,
  rowClassName,
  isSortingEnabled = false,
  sortBy,
  sortOrder,
  onSetSorting,
  showColumnFilters = false,
  columnFilters = {},
  onColumnFilterChange,
  autoFilterOptionsByCol = {},
  expandable,
  expandedKeys,
  isRowExpandable,
  onToggleExpandRow,
  onCellEdit,
  externalOptimisticEdits,
  highlightedCells = {},
  renderItems,
  groupConfig,
  onToggleGroup,
  treeIndentSize = 18,
  onToggleTreeNode,
  showSummary = true,
  renderCard,
  dir = "ltr",
  messages = enMessages,
}: TableCardListProps<TData>) {
  const isRtl = dir === "rtl";
  const hasActions = Boolean(actions && actions.length > 0);
  const hasExpandable = Boolean(expandable && typeof expandable.render === "function");

  // Inline Editing state (aligned with TableBody)
  const [editingCell, setEditingCell] = useState<{
    rowKey: string | number;
    colKey: string;
  } | null>(null);
  const [editValue, setEditValue] = useState<any>("");
  const [editError, setEditError] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState<boolean>(false);
  const [optimisticEditsState, setOptimisticEditsState] = useState<
    Record<string, Record<string, any>>
  >({});
  const optimisticEdits = externalOptimisticEdits ?? optimisticEditsState;

  useEffect(() => {
    if (!externalOptimisticEdits) {
      setOptimisticEditsState({});
    }
  }, [rows, externalOptimisticEdits]);

  const cancelEdit = useCallback(() => {
    setEditingCell(null);
    setEditValue("");
    setEditError(null);
    setIsSavingEdit(false);
  }, []);

  const commitEdit = useCallback(
    async (
      row: TData,
      rowKey: string | number,
      col: ColumnDef<TData>,
      rowIndex: number,
      rawNextValue?: any
    ) => {
      if (!onCellEdit || isSavingEdit) return;
      const colKey = String(col.key);
      const oldValue = getNestedValue(row, colKey);
      let nextValue = rawNextValue !== undefined ? rawNextValue : editValue;

      if (col.editType === "number" || col.type === "number" || col.type === "currency") {
        const parsed = Number(nextValue);
        if (nextValue !== "" && !isNaN(parsed)) nextValue = parsed;
      } else if (col.editType === "boolean" || col.type === "boolean") {
        nextValue =
          typeof nextValue === "boolean"
            ? nextValue
            : String(nextValue).toLowerCase() === "true";
      }

      if (nextValue === oldValue) {
        cancelEdit();
        return;
      }

      if (typeof col.validateEdit === "function") {
        const validationResult = col.validateEdit(nextValue, row);
        if (validationResult === false) {
          setEditError(messages.invalidValue);
          return;
        }
        if (typeof validationResult === "string" && validationResult.trim() !== "") {
          setEditError(validationResult);
          return;
        }
      }

      setIsSavingEdit(true);
      setEditError(null);
      try {
        const result = await onCellEdit({
          row,
          rowKey,
          columnKey: colKey,
          oldValue,
          newValue: nextValue,
          rowIndex,
        });
        if (result === false) {
          setEditError(messages.updateRejected);
          setIsSavingEdit(false);
          return;
        }
        if (!externalOptimisticEdits) {
          setOptimisticEditsState((prev) => ({
            ...prev,
            [String(rowKey)]: {
              ...(prev[String(rowKey)] || {}),
              [colKey]: nextValue,
            },
          }));
        }
        setEditingCell(null);
        setEditError(null);
      } catch (err: any) {
        setEditError(err?.message || messages.saveFailed);
      } finally {
        setIsSavingEdit(false);
      }
    },
    [onCellEdit, isSavingEdit, editValue, cancelEdit, externalOptimisticEdits, messages]
  );

  const sortableColumns = columns.filter((col) => col.sortable !== false);
  const filterableColumns = columns.filter((col) => col.filterable !== false);

  const visibleCardColumns = columns.filter((col) => !col.hideInCard);
  const titleColumn =
    visibleCardColumns.find((col) => col.cardTitle) || visibleCardColumns[0] || columns[0];
  const bodyColumns = visibleCardColumns.filter((col) => col !== titleColumn);

  const summaryColumns = columns.filter((col) => Boolean(col.summary));
  const activeSummaryRows = summaryRows || rows;

  return (
    <div dir={dir} data-testid="anytable-card-view" className="w-full flex flex-col">
      {/* Compact Card Controls Strip (Select All + Sort) */}
      {(selectable || (isSortingEnabled && sortableColumns.length > 0)) && (
        <div className="px-3.5 py-2.5 border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-slate-800/60 flex flex-wrap items-center justify-between gap-2.5">
          {selectable && (
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700 dark:text-gray-200 cursor-pointer">
              <input
                type="checkbox"
                checked={allSelected}
                aria-label={messages.selectAll}
                ref={(el) => {
                  if (el) el.indeterminate = Boolean(isIndeterminate);
                }}
                onChange={onToggleSelectAll}
                className="w-4 h-4 rounded border-gray-300 dark:border-gray-600 text-primary focus:ring-primary/30 cursor-pointer"
              />
              <span>{messages.selectAll}</span>
            </label>
          )}

          {isSortingEnabled && sortableColumns.length > 0 && onSetSorting && (
            <div className="inline-flex items-center gap-1.5 ms-auto">
              <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                {messages.sortByLabel}:
              </span>
              <select
                aria-label={messages.sortByLabel}
                value={sortBy || ""}
                onChange={(e) => {
                  const nextKey = e.target.value;
                  if (!nextKey) {
                    onSetSorting(null, null);
                  } else {
                    onSetSorting(nextKey, sortOrder || "asc");
                  }
                }}
                className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-slate-900 text-xs text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer"
              >
                <option value="">—</option>
                {sortableColumns.map((col) => {
                  const key = String(col.key);
                  const label =
                    typeof col.title === "string" || typeof col.title === "number"
                      ? col.title
                      : key;
                  return (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  );
                })}
              </select>
              {sortBy && (
                <button
                  type="button"
                  onClick={() =>
                    onSetSorting(sortBy, sortOrder === "asc" ? "desc" : "asc")
                  }
                  className="px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-slate-900 text-xs font-bold text-primary hover:bg-primary/10 transition cursor-pointer"
                  title={sortOrder === "asc" ? messages.sortAscending : messages.sortDescending}
                >
                  {sortOrder === "asc" ? "▲" : "▼"}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Collapsible Per-Column Filter Grid */}
      {showColumnFilters && filterableColumns.length > 0 && (
        <div className="px-3.5 py-3 border-b border-gray-200 dark:border-gray-800 bg-gray-50/40 dark:bg-slate-800/30 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {filterableColumns.map((col) => {
            const colKey = String(col.key);
            const colLabel =
              typeof col.title === "string" || typeof col.title === "number"
                ? col.title
                : colKey;
            const activeValue = columnFilters[colKey] ?? "";
            const isBooleanCol = col.filterable === "boolean" || col.type === "boolean";
            const statusOptions: ColumnFilterOption[] | undefined = col.statusMap
              ? Object.entries(col.statusMap).map(([val, cfg]) => ({
                  value: val,
                  label: cfg.label || val,
                }))
              : undefined;
            const selectOptions: ColumnFilterOption[] | undefined = isBooleanCol
              ? [
                  { label: messages.filterTrue, value: "true" },
                  { label: messages.filterFalse, value: "false" },
                ]
              : col.filterOptions ||
                (col.filterable === "select" || col.type === "status"
                  ? statusOptions || autoFilterOptionsByCol[colKey]
                  : undefined);
            const isDateCol = col.filterable === "date" || col.type === "date";

            return (
              <div key={`card-filter-${colKey}`} className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                  {colLabel}
                </label>
                {selectOptions && selectOptions.length > 0 ? (
                  <select
                    aria-label={`${messages.filters} ${colLabel}`}
                    value={String(activeValue)}
                    onChange={(e) => onColumnFilterChange?.(colKey, e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-slate-900 text-xs text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-primary/30"
                  >
                    <option value="">{messages.filterAll}</option>
                    {selectOptions.map((opt) => (
                      <option key={String(opt.value)} value={String(opt.value)}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={isDateCol ? "date" : "text"}
                    aria-label={`${messages.filters} ${colLabel}`}
                    value={String(activeValue)}
                    placeholder={col.filterPlaceholder || messages.filterPlaceholder}
                    onChange={(e) => onColumnFilterChange?.(colKey, e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-slate-900 text-xs text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Loading / Empty / Card Items */}
      {loading && rows.length === 0 ? (
        loadingComponent ? (
          loadingComponent
        ) : (
          <div className="grid grid-cols-1 gap-3 p-3.5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={`card-skeleton-${idx}`}
                className="h-32 rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-100/70 dark:bg-slate-800/60 any-table-pulse"
              />
            ))}
          </div>
        )
      ) : rows.length === 0 ? (
        emptyComponent ? (
          emptyComponent
        ) : (
          <TableEmptyState
            title={emptyTitle}
            description={emptyDescription}
            messages={messages}
          />
        )
      ) : (
        <div className="grid grid-cols-1 gap-3 p-3.5">
          {(() => {
            const itemsToRender: TableRenderItem<TData>[] =
              renderItems ??
              rows.map((row, index) => ({
                kind: "row" as const,
                row,
                dataIndex: index,
              }));

            return itemsToRender.map((item) => {
              if (item.kind === "group") {
                const { groupKey, groupValue, rows: groupRows, count, isCollapsed } = item;
                const summaryCols =
                  groupConfig?.showSubtotals !== false
                    ? columns.filter((c) => Boolean(c.summary))
                    : [];

                return (
                  <div
                    key={`card-group-${groupKey}`}
                    data-testid={`group-header-${groupKey}`}
                    className="rounded-xl bg-gray-100/90 dark:bg-slate-800/80 border border-gray-200 dark:border-gray-700 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                  >
                    <button
                      type="button"
                      aria-expanded={!isCollapsed}
                      aria-label={isCollapsed ? messages.expandGroup : messages.collapseGroup}
                      onClick={() => onToggleGroup?.(groupKey)}
                      className="inline-flex items-center gap-2 text-xs font-bold text-gray-900 dark:text-white cursor-pointer"
                    >
                      <svg
                        className={`w-4 h-4 transition-transform ${
                          !isCollapsed ? "rotate-90 text-primary" : isRtl ? "rotate-180" : ""
                        }`}
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2.2}
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                      </svg>
                      {groupConfig?.label && (
                        <span className="text-gray-500 dark:text-gray-400">{groupConfig.label}:</span>
                      )}
                      <span>{String(groupValue)}</span>
                      {groupConfig?.showCount !== false && (
                        <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[11px] font-bold">
                          {count} {messages.groupCountItems}
                        </span>
                      )}
                    </button>

                    {summaryCols.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        {summaryCols.map((sc) => {
                          const computed = computeColumnSummaryValue(sc, groupRows, messages);
                          if (!computed) return null;
                          return (
                            <span
                              key={`card-sub-${groupKey}-${String(sc.key)}`}
                              className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-gray-200 dark:border-gray-700"
                            >
                              {computed.kind === "custom" ? (
                                computed.node
                              ) : (
                                <>
                                  <span className="text-gray-500 dark:text-gray-400">{computed.label}: </span>
                                  <span className="font-bold text-primary">{computed.formatted}</span>
                                </>
                              )}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }

              const rawRow = item.row;
              const index = item.dataIndex;
              const treeDepth = item.depth;
              const treeHasChildren = Boolean(item.hasChildren);
              const treeExpanded = Boolean(item.isTreeExpanded);
              const treeLoading = Boolean(item.isTreeLoading);
              const rowKey = rowKeyResolver(rawRow, index);
              const row = applyOptimisticOverrides(
                rawRow,
                optimisticEdits[String(rowKey)]
              );
              const isSelected = Boolean(selectedKeys?.has(rowKey));
              const canExpand = hasExpandable
                ? isRowExpandable
                  ? isRowExpandable(row, index)
                  : true
                : false;
              const isExpanded = Boolean(canExpand && expandedKeys?.has(rowKey));

              const customCardClass =
                typeof rowClassName === "function"
                  ? rowClassName(row, index)
                  : rowClassName || "";

              if (renderCard) {
                return (
                  <div key={String(rowKey)} data-testid={`table-card-${String(rowKey)}`}>
                    {renderCard(row, index, {
                      columns: visibleCardColumns,
                      isSelected,
                      isExpanded,
                      onToggleSelect: selectable
                        ? () => onToggleSelectRow?.(rowKey, row)
                        : undefined,
                      onToggleExpand: canExpand
                        ? () => onToggleExpandRow?.(rowKey)
                        : undefined,
                    })}
                  </div>
                );
              }

              return (
                <article
                  key={String(rowKey)}
                  data-testid={`table-card-${String(rowKey)}`}
                  data-tree-depth={treeDepth !== undefined ? treeDepth : undefined}
                  style={
                    treeDepth
                      ? { marginInlineStart: `${treeDepth * treeIndentSize}px` }
                      : undefined
                  }
                  onClick={(e) => {
                    if (expandable?.expandRowByClick && canExpand) {
                      onToggleExpandRow?.(rowKey);
                    }
                    onRowClick?.(row, index, e);
                  }}
                  className={`rounded-2xl border transition-all p-4 flex flex-col gap-3 shadow-xs ${
                    isSelected
                      ? "border-primary/50 bg-primary/5 dark:bg-primary/10"
                      : "border-gray-200 dark:border-gray-800 bg-white dark:bg-slate-900"
                  } ${onRowClick || (expandable?.expandRowByClick && canExpand) ? "cursor-pointer" : ""} ${customCardClass}`}
                >
                  {/* Card Header: Checkbox + Tree Toggle + Title Column + Expand Button */}
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-gray-100 dark:border-gray-800">
                    <div className="flex items-center gap-2 min-w-0">
                      {treeDepth !== undefined && treeHasChildren && (
                        <button
                          type="button"
                          aria-expanded={treeExpanded}
                          aria-label={treeExpanded ? messages.collapseRow : messages.expandRow}
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleTreeNode?.(rowKey, row);
                          }}
                          className="inline-flex items-center justify-center w-6 h-6 rounded-md text-gray-500 hover:text-primary hover:bg-primary/10 transition cursor-pointer shrink-0"
                        >
                          {treeLoading ? (
                            <svg className="w-3.5 h-3.5 animate-spin text-primary" viewBox="0 0 24 24" fill="none">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                            </svg>
                          ) : (
                            <svg
                              className={`w-3.5 h-3.5 transition-transform ${
                                treeExpanded ? "rotate-90 text-primary" : isRtl ? "rotate-180" : ""
                              }`}
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                              strokeWidth={2.2}
                            >
                              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                            </svg>
                          )}
                        </button>
                      )}
                      {selectable && (
                        <input
                          type="checkbox"
                          checked={isSelected}
                          title={messages.selectRow}
                          aria-label={messages.selectRow}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => onToggleSelectRow?.(rowKey, row)}
                          className="w-4 h-4 rounded border-gray-300 dark:border-gray-600 text-primary focus:ring-primary/30 cursor-pointer shrink-0"
                        />
                      )}
                      {titleColumn && (
                        <div className="font-bold text-sm text-gray-900 dark:text-white min-w-0 truncate">
                          <CellRenderer row={row} column={titleColumn} rowIndex={index} />
                        </div>
                      )}
                    </div>

                  {canExpand && (
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      aria-label={isExpanded ? messages.collapseRow : messages.expandRow}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleExpandRow?.(rowKey);
                      }}
                      className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-gray-500 hover:text-primary hover:bg-primary/10 transition cursor-pointer shrink-0"
                    >
                      <svg
                        className={`w-4 h-4 transition-transform duration-200 ${
                          isExpanded
                            ? "rotate-90 text-primary"
                            : isRtl
                            ? "rotate-180"
                            : ""
                        }`}
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2.2}
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M9 5l7 7-7 7"
                        />
                      </svg>
                    </button>
                  )}
                </div>

                {/* Card Body Fields */}
                <div className="grid grid-cols-1 gap-2">
                  {bodyColumns.map((col) => {
                    const colKey = String(col.key);
                    const currentVal = getNestedValue(row, colKey);
                    const isCellEditable =
                      Boolean(onCellEdit) &&
                      (typeof col.editable === "function"
                        ? col.editable(row, index)
                        : Boolean(col.editable));
                    const isEditing =
                      editingCell?.rowKey === rowKey && editingCell?.colKey === colKey;

                    const editSelectOptions: ColumnFilterOption[] | undefined =
                      col.editOptions ||
                      col.filterOptions ||
                      (col.statusMap
                        ? Object.entries(col.statusMap).map(([val, cfg]) => ({
                            value: val,
                            label: cfg.label || val,
                          }))
                        : undefined);

                    const useSelectEditor =
                      col.editType === "select" ||
                      col.editType === "boolean" ||
                      col.type === "boolean" ||
                      Boolean(editSelectOptions && editSelectOptions.length > 0);

                    return (
                      <div
                        key={colKey}
                        className={`flex items-start justify-between gap-3 text-xs rounded-lg px-1.5 py-0.5 transition-colors ${
                          highlightedCells[`${String(rowKey)}::${colKey}`]
                            ? "bg-emerald-500/15 ring-1 ring-emerald-500/40"
                            : ""
                        }`}
                      >
                        <span className="font-semibold text-gray-500 dark:text-gray-400 shrink-0">
                          {col.title}
                        </span>
                        <div
                          className={`min-w-0 text-end ${
                            isCellEditable ? "cursor-text" : ""
                          }`}
                          title={
                            isCellEditable && !isEditing
                              ? messages.editCellHint
                              : undefined
                          }
                          onDoubleClick={(e) => {
                            if (isCellEditable && !isEditing) {
                              e.stopPropagation();
                              setEditingCell({ rowKey, colKey });
                              setEditValue(currentVal ?? "");
                              setEditError(null);
                            }
                          }}
                        >
                          {isEditing ? (
                            <div
                              className="flex flex-col gap-1 min-w-[120px]"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {useSelectEditor ? (
                                <select
                                  autoFocus
                                  disabled={isSavingEdit}
                                  value={String(editValue)}
                                  onChange={(e) => {
                                    const nextVal = e.target.value;
                                    setEditValue(nextVal);
                                    commitEdit(row, rowKey, col, index, nextVal);
                                  }}
                                  onBlur={() => {
                                    if (!isSavingEdit) cancelEdit();
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === "Escape") {
                                      e.preventDefault();
                                      cancelEdit();
                                    }
                                  }}
                                  className="w-full px-2 py-1 rounded-lg border border-primary text-xs bg-white dark:bg-slate-900"
                                >
                                  {col.editType === "boolean" || col.type === "boolean" ? (
                                    <>
                                      <option value="true">{messages.filterTrue}</option>
                                      <option value="false">{messages.filterFalse}</option>
                                    </>
                                  ) : (
                                    editSelectOptions?.map((opt) => (
                                      <option
                                        key={String(opt.value)}
                                        value={String(opt.value)}
                                      >
                                        {opt.label}
                                      </option>
                                    ))
                                  )}
                                </select>
                              ) : (
                                <input
                                  autoFocus
                                  disabled={isSavingEdit}
                                  type={
                                    col.editType === "number" ||
                                    col.type === "number" ||
                                    col.type === "currency"
                                      ? "number"
                                      : "text"
                                  }
                                  value={editValue}
                                  onChange={(e) => {
                                    setEditValue(e.target.value);
                                    if (editError) setEditError(null);
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      e.preventDefault();
                                      commitEdit(row, rowKey, col, index);
                                    } else if (e.key === "Escape") {
                                      e.preventDefault();
                                      cancelEdit();
                                    }
                                  }}
                                  onBlur={() => {
                                    if (!isSavingEdit) {
                                      commitEdit(row, rowKey, col, index);
                                    }
                                  }}
                                  className={`w-full px-2 py-1 rounded-lg border text-xs bg-white dark:bg-slate-900 ${
                                    editError ? "border-red-500" : "border-primary"
                                  }`}
                                />
                              )}
                              {editError && (
                                <span className="text-[10px] font-semibold text-red-500">
                                  {editError}
                                </span>
                              )}
                            </div>
                          ) : (
                            <CellRenderer row={row} column={col} rowIndex={index} />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Expanded Panel Inside Card */}
                {isExpanded && expandable && (
                  <div className="pt-3 border-t border-gray-100 dark:border-gray-800 any-table-fade-in">
                    {expandable.render(row, index)}
                  </div>
                )}

                {/* Card Actions Footer */}
                {hasActions && (
                  <div
                    className="pt-2.5 border-t border-gray-100 dark:border-gray-800 flex flex-wrap items-center justify-end gap-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <ActionRenderer
                      row={row}
                      actions={actions || []}
                      context={actionContext}
                    />
                  </div>
                )}
              </article>
              );
            });
          })()}
        </div>
      )}

      {/* Card Summary Footer Strip */}
      {showSummary !== false && summaryColumns.length > 0 && activeSummaryRows.length > 0 && (
        <div
          data-testid="card-view-summary"
          className="px-4 py-3 border-t-2 border-gray-200 dark:border-gray-700 bg-gray-50/90 dark:bg-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs"
        >
          <span className="font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-[11px]">
            {messages.summaryTotal}
          </span>
          <div className="flex flex-wrap items-center gap-3">
            {summaryColumns.map((col) => {
              const computed = computeColumnSummaryValue(
                col,
                activeSummaryRows,
                messages
              );
              if (!computed) return null;
              return (
                <div key={`card-summary-${String(col.key)}`}>
                  {computed.kind === "custom" ? (
                    computed.node
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="text-gray-500 dark:text-gray-400">
                        {typeof col.title === "string" ? col.title : String(col.key)} ({computed.label}):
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
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
