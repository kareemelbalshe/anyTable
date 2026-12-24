import React, { useState, useEffect, useCallback, useRef } from "react";
import { ColumnDef, ColumnFilterOption } from "../types/column.types";
import { TableAction, ActionContext } from "../types/action.types";
import {
  ExpandableConfig,
  CellEditParams,
  GroupByConfig,
  KeyboardNavigationConfig,
} from "../types/table.types";
import { CellRenderer } from "../renderers/CellRenderer";
import { ActionRenderer } from "../renderers/ActionRenderer";
import { useAnyTableTheme } from "../theme/themeContext";
import { TableMessages, enMessages } from "../i18n";
import { getNestedValue } from "../adapters/objectUtils";
import { TableRenderItem } from "../adapters/groupingAdapter";
import { computeColumnSummaryValue } from "../adapters/summaryUtils";
import { formatExportCellValue } from "../export/exportEngine";

export interface TableBodyProps<TData = any> {
  rows: TData[];
  columns: ColumnDef<TData>[];
  actions?: TableAction<TData>[];
  actionContext: ActionContext<TData>;
  rowKeyResolver: (row: TData, index: number) => string | number;
  selectable?: boolean;
  selectedKeys?: Set<string | number>;
  onToggleSelectRow?: (key: string | number, row: TData) => void;
  onRowClick?: (row: TData, index: number, event: React.MouseEvent<HTMLTableRowElement>) => void;
  striped?: boolean;
  hoverable?: boolean;
  rowClassName?: string | ((row: TData, index: number) => string);
  isVirtualized?: boolean;
  paddingTop?: number;
  paddingBottom?: number;
  startIndex?: number;
  pinnedStyles?: Record<string, React.CSSProperties>;
  columnWidths?: Record<string, number>;
  dir?: "ltr" | "rtl" | "auto";
  actionsWidth?: string | number;
  messages?: TableMessages;
  // Expandable Rows
  expandable?: ExpandableConfig<TData>;
  expandedKeys?: Set<string | number>;
  isRowExpandable?: (row: TData, index: number) => boolean;
  onToggleExpandRow?: (key: string | number) => void;
  // Inline Cell Editing & Undo/Redo
  onCellEdit?: (params: CellEditParams<TData>) => Promise<void | boolean> | void | boolean;
  externalOptimisticEdits?: Record<string, Record<string, any>>;
  highlightedCells?: Record<string, boolean>;
  // Keyboard Navigation & Copy
  keyboardNavigation?: boolean | KeyboardNavigationConfig;
  // Grouping & Tree Data
  renderItems?: TableRenderItem<TData>[];
  groupConfig?: GroupByConfig<TData> | null;
  onToggleGroup?: (groupKey: string) => void;
  treeIndentSize?: number;
  onToggleTreeNode?: (key: string | number, row?: TData) => void;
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

export function TableBody<TData = any>({
  rows,
  columns,
  actions,
  actionContext,
  rowKeyResolver,
  selectable,
  selectedKeys,
  onToggleSelectRow,
  onRowClick,
  striped = false,
  hoverable = true,
  rowClassName,
  isVirtualized = false,
  paddingTop = 0,
  paddingBottom = 0,
  startIndex = 0,
  pinnedStyles = {},
  columnWidths = {},
  dir = "ltr",
  actionsWidth,
  messages = enMessages,
  expandable,
  expandedKeys,
  isRowExpandable,
  onToggleExpandRow,
  onCellEdit,
  externalOptimisticEdits,
  highlightedCells = {},
  keyboardNavigation = false,
  renderItems,
  groupConfig,
  onToggleGroup,
  treeIndentSize = 24,
  onToggleTreeNode,
}: TableBodyProps<TData>) {
  const theme = useAnyTableTheme();
  const isRtl = dir === "rtl";
  const hasExpandable = Boolean(expandable && typeof expandable.render === "function");
  const hasActions = Boolean(actions && actions.length > 0);
  const totalCols =
    columns.length +
    (hasExpandable ? 1 : 0) +
    (selectable ? 1 : 0) +
    (hasActions ? 1 : 0);

  // Inline Editing State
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

  // Clear local optimistic edits when external rows array reference updates
  useEffect(() => {
    if (!externalOptimisticEdits) {
      setOptimisticEditsState({});
    }
  }, [rows, externalOptimisticEdits]);

  // Keyboard Navigation & Copy Cell State
  const navConfig: KeyboardNavigationConfig =
    typeof keyboardNavigation === "object" && keyboardNavigation !== null
      ? keyboardNavigation
      : {};
  const keyboardNavEnabled =
    typeof keyboardNavigation === "object" && keyboardNavigation !== null
      ? keyboardNavigation.enabled !== false
      : Boolean(keyboardNavigation);
  const enableCopy = navConfig.enableCopy !== false;
  const enableSpaceSelect = navConfig.enableSpaceSelect !== false;
  const enableEnterEdit = navConfig.enableEnterEdit !== false;

  const tbodyRef = useRef<HTMLTableSectionElement | null>(null);
  const [focusedCell, setFocusedCell] = useState<{
    rowIdx: number;
    colIdx: number;
  } | null>(null);
  const [copiedCellId, setCopiedCellId] = useState<string | null>(null);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    };
  }, []);

  const focusNavCell = useCallback((rowIdx: number, colIdx: number) => {
    setFocusedCell({ rowIdx, colIdx });
    const target = tbodyRef.current?.querySelector(
      `td[data-nav-cell="${rowIdx}-${colIdx}"]`
    ) as HTMLElement | null;
    if (target) target.focus();
  }, []);

  const cancelEdit = useCallback(() => {
    setEditingCell(null);
    setEditValue("");
    setEditError(null);
    setIsSavingEdit(false);
  }, []);

  const startEditing = useCallback(
    (
      rowKey: string | number,
      col: ColumnDef<TData>,
      currentValue: any
    ) => {
      if (!onCellEdit || isSavingEdit) return;
      setEditingCell({ rowKey, colKey: String(col.key) });
      setEditValue(currentValue ?? "");
      setEditError(null);
    },
    [onCellEdit, isSavingEdit]
  );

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
        if (nextValue !== "" && !isNaN(parsed)) {
          nextValue = parsed;
        }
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

  return (
    <tbody
      ref={tbodyRef}
      className={
        theme.classes?.tbody ||
        "divide-y divide-gray-100 dark:divide-gray-800/60 bg-white dark:bg-slate-900"
      }
    >
      {/* Top spacer row for DOM Virtualization */}
      {isVirtualized && paddingTop > 0 && (
        <tr
          style={{ height: `${paddingTop}px`, border: 0 }}
          aria-hidden="true"
          className="pointer-events-none"
        >
          <td
            colSpan={totalCols}
            style={{ height: `${paddingTop}px`, padding: 0, border: 0 }}
          />
        </tr>
      )}

      {(() => {
        const itemsToRender: TableRenderItem<TData>[] =
          renderItems ??
          rows.map((row, localIndex) => ({
            kind: "row" as const,
            row,
            dataIndex: startIndex + localIndex,
          }));

        const totalDataRows = itemsToRender.filter((it) => it.kind === "row").length;
        let runningDataRowIdx = -1;

        return itemsToRender.map((item) => {
          if (item.kind === "group") {
            const { groupKey, groupValue, rows: groupRows, count, isCollapsed } = item;
            const summaryCols =
              groupConfig?.showSubtotals !== false
                ? columns.filter((c) => Boolean(c.summary))
                : [];

            return (
              <tr
                key={`group-${groupKey}`}
                data-testid={`group-header-${groupKey}`}
                className="bg-gray-100/80 dark:bg-slate-800/80 border-y border-gray-200 dark:border-gray-700"
              >
                <td colSpan={totalCols} className="px-4 py-2.5">
                  {groupConfig?.renderGroupHeader ? (
                    groupConfig.renderGroupHeader({
                      groupKey,
                      groupValue,
                      rows: groupRows,
                      count,
                      isCollapsed,
                      toggleCollapse: () => onToggleGroup?.(groupKey),
                    })
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        aria-expanded={!isCollapsed}
                        aria-label={isCollapsed ? messages.expandGroup : messages.collapseGroup}
                        onClick={() => onToggleGroup?.(groupKey)}
                        className="inline-flex items-center gap-2 text-xs font-bold text-gray-900 dark:text-white hover:text-primary transition cursor-pointer"
                      >
                        <svg
                          className={`w-4 h-4 transition-transform duration-150 ${
                            !isCollapsed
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
                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                        </svg>
                        {groupConfig?.label && (
                          <span className="text-gray-500 dark:text-gray-400 font-semibold">
                            {groupConfig.label}:
                          </span>
                        )}
                        <span>{String(groupValue)}</span>
                        {groupConfig?.showCount !== false && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[11px] font-bold">
                            {count} {messages.groupCountItems}
                          </span>
                        )}
                      </button>

                      {summaryCols.length > 0 && (
                        <div className="flex flex-wrap items-center gap-3 text-[11px]">
                          {summaryCols.map((sc) => {
                            const computed = computeColumnSummaryValue(
                              sc,
                              groupRows,
                              messages
                            );
                            if (!computed) return null;
                            return (
                              <span
                                key={`sub-${groupKey}-${String(sc.key)}`}
                                className="inline-flex items-center gap-1 bg-white dark:bg-slate-900 px-2.5 py-1 rounded-lg border border-gray-200 dark:border-gray-700"
                              >
                                {computed.kind === "custom" ? (
                                  computed.node
                                ) : (
                                  <>
                                    <span className="text-gray-500 dark:text-gray-400">
                                      {typeof sc.title === "string" ? sc.title : String(sc.key)} ({computed.label}):
                                    </span>
                                    <span className="font-bold text-primary">
                                      {computed.formatted}
                                    </span>
                                  </>
                                )}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            );
          }

          const rawRow = item.row;
          const globalIndex = item.dataIndex;
          const navRowIdx = ++runningDataRowIdx;
          const treeDepth = item.depth;
          const treeHasChildren = Boolean(item.hasChildren);
          const treeExpanded = Boolean(item.isTreeExpanded);
          const treeLoading = Boolean(item.isTreeLoading);
          const rowKey = rowKeyResolver(rawRow, globalIndex);
          const row = applyOptimisticOverrides(
            rawRow,
            optimisticEdits[String(rowKey)]
          );
          const isSelected = selectedKeys?.has(rowKey);
          const canExpand = hasExpandable
            ? isRowExpandable
              ? isRowExpandable(row, globalIndex)
              : true
            : false;
          const isExpanded = Boolean(canExpand && expandedKeys?.has(rowKey));

          const customRowClass =
            typeof rowClassName === "function"
              ? rowClassName(row, globalIndex)
              : rowClassName || "";

          const handleRowClick = (e: React.MouseEvent<HTMLTableRowElement>) => {
            if (expandable?.expandRowByClick && canExpand) {
              onToggleExpandRow?.(rowKey);
            }
            onRowClick?.(row, globalIndex, e);
          };

          return (
            <React.Fragment key={String(rowKey)}>
              <tr
                data-tree-depth={treeDepth !== undefined ? treeDepth : undefined}
                onClick={handleRowClick}
                className={`${theme.classes?.tr || "transition-colors duration-150"} ${
                  striped && globalIndex % 2 === 1
                    ? "bg-gray-50/40 dark:bg-slate-800/20"
                    : ""
                } ${
                  hoverable
                    ? "hover:bg-gray-50/70 dark:hover:bg-slate-800/50"
                    : ""
                } ${
                  isSelected ? "bg-primary/5 dark:bg-primary/10" : ""
                } ${
                  onRowClick || (expandable?.expandRowByClick && canExpand)
                    ? "cursor-pointer"
                    : ""
                } ${customRowClass}`}
              >
              {/* Expand Row Toggle Cell */}
              {hasExpandable && (
                <td
                  style={{
                    width: 40,
                    minWidth: 40,
                    backgroundColor: isSelected
                      ? undefined
                      : theme.colors?.tableBg || undefined,
                  }}
                  className="w-10 px-2 py-3 text-center align-middle"
                  onClick={(e) => e.stopPropagation()}
                >
                  {canExpand && (
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      aria-label={isExpanded ? messages.collapseRow : messages.expandRow}
                      title={isExpanded ? messages.collapseRow : messages.expandRow}
                      onClick={() => onToggleExpandRow?.(rowKey)}
                      className="inline-flex items-center justify-center w-6 h-6 rounded-lg text-gray-500 hover:text-primary hover:bg-primary/10 transition cursor-pointer"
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
                </td>
              )}

              {/* Selection Checkbox */}
              {selectable && (
                <td
                  style={{
                    width: 44,
                    minWidth: 44,
                    backgroundColor: isSelected
                      ? undefined
                      : theme.colors?.tableBg || undefined,
                  }}
                  className="w-11 px-4 py-3 text-center align-middle"
                  onClick={(e) => e.stopPropagation()}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    title={messages.selectRow}
                    aria-label={messages.selectRow}
                    onChange={() => onToggleSelectRow?.(rowKey, row)}
                    className="w-4 h-4 rounded border-gray-300 dark:border-gray-600 text-primary focus:ring-primary/30 cursor-pointer"
                  />
                </td>
              )}

              {/* Data Cells */}
              {columns.map((col, colIdx) => {
                const colKey = String(col.key);
                const pinnedStyle = pinnedStyles[colKey];
                const isPinned = Boolean(pinnedStyle);
                const showTreeControl = treeDepth !== undefined && colIdx === 0;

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

                const customCellClass =
                  typeof col.className === "function"
                    ? col.className((row as any)?.[col.key], row, globalIndex)
                    : col.className || "";

                const cellStyle: React.CSSProperties = {
                  width: columnWidths[colKey] ?? col.width,
                  minWidth: col.minWidth,
                  maxWidth: col.maxWidth,
                  ...(isPinned ? pinnedStyle : {}),
                  backgroundColor: isPinned
                    ? isSelected
                      ? undefined
                      : theme.colors?.tableBg || "inherit"
                    : undefined,
                };

                const isCellEditable =
                  Boolean(onCellEdit) &&
                  (typeof col.editable === "function"
                    ? col.editable(row, globalIndex)
                    : Boolean(col.editable));

                const isEditing =
                  editingCell?.rowKey === rowKey && editingCell?.colKey === colKey;

                const currentVal = getNestedValue(row, colKey);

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

                const cellId = `${String(rowKey)}::${colKey}`;
                const isCellHighlighted = Boolean(highlightedCells[cellId]);
                const isCellCopied = copiedCellId === cellId;
                const isCellFocused =
                  keyboardNavEnabled &&
                  focusedCell?.rowIdx === navRowIdx &&
                  focusedCell?.colIdx === colIdx;
                const cellTabIndex = keyboardNavEnabled
                  ? isCellFocused || (!focusedCell && navRowIdx === 0 && colIdx === 0)
                    ? 0
                    : -1
                  : undefined;

                const handleCellKeyDown = (e: React.KeyboardEvent<HTMLTableCellElement>) => {
                  if (!keyboardNavEnabled || isEditing) return;
                  const targetTag = (e.target as HTMLElement)?.tagName;
                  if (
                    targetTag === "INPUT" ||
                    targetTag === "SELECT" ||
                    targetTag === "TEXTAREA"
                  ) {
                    return;
                  }

                  const maxRow = totalDataRows - 1;
                  const maxCol = columns.length - 1;

                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    focusNavCell(Math.min(maxRow, navRowIdx + 1), colIdx);
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    focusNavCell(Math.max(0, navRowIdx - 1), colIdx);
                  } else if (e.key === "ArrowRight") {
                    e.preventDefault();
                    const nextCol = isRtl
                      ? Math.max(0, colIdx - 1)
                      : Math.min(maxCol, colIdx + 1);
                    focusNavCell(navRowIdx, nextCol);
                  } else if (e.key === "ArrowLeft") {
                    e.preventDefault();
                    const nextCol = isRtl
                      ? Math.min(maxCol, colIdx + 1)
                      : Math.max(0, colIdx - 1);
                    focusNavCell(navRowIdx, nextCol);
                  } else if (e.key === "Home") {
                    e.preventDefault();
                    focusNavCell(navRowIdx, 0);
                  } else if (e.key === "End") {
                    e.preventDefault();
                    focusNavCell(navRowIdx, maxCol);
                  } else if (e.key === " " && enableSpaceSelect && selectable && onToggleSelectRow) {
                    e.preventDefault();
                    onToggleSelectRow(rowKey, row);
                  } else if (e.key === "Enter" && enableEnterEdit && isCellEditable) {
                    e.preventDefault();
                    startEditing(rowKey, col, currentVal);
                  } else if (
                    (e.ctrlKey || e.metaKey) &&
                    e.key.toLowerCase() === "c" &&
                    enableCopy
                  ) {
                    const text = String(formatExportCellValue(row, col, globalIndex));
                    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
                      navigator.clipboard.writeText(text).catch(() => {});
                    }
                    setCopiedCellId(cellId);
                    if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
                    copiedTimerRef.current = setTimeout(() => setCopiedCellId(null), 1200);
                    navConfig.onCopyCell?.({
                      value: currentVal,
                      text,
                      rowIndex: globalIndex,
                      columnKey: colKey,
                    });
                  }
                };

                return (
                  <td
                    key={colKey}
                    data-col-key={colKey}
                    data-nav-cell={keyboardNavEnabled ? `${navRowIdx}-${colIdx}` : undefined}
                    tabIndex={cellTabIndex}
                    style={cellStyle}
                    title={
                      isCellEditable && !isEditing ? messages.editCellHint : undefined
                    }
                    onFocus={
                      keyboardNavEnabled
                        ? () => setFocusedCell({ rowIdx: navRowIdx, colIdx })
                        : undefined
                    }
                    onClick={
                      keyboardNavEnabled
                        ? () => setFocusedCell({ rowIdx: navRowIdx, colIdx })
                        : undefined
                    }
                    onKeyDown={keyboardNavEnabled ? handleCellKeyDown : undefined}
                    onDoubleClick={(e) => {
                      if (isCellEditable && !isEditing) {
                        e.stopPropagation();
                        startEditing(rowKey, col, currentVal);
                      }
                    }}
                    className={`relative ${
                      theme.classes?.td || "py-3 px-4 text-sm align-middle"
                    } ${alignClass} ${customCellClass} ${
                      isCellEditable
                        ? "group/cell cursor-text hover:bg-primary/5 transition-colors"
                        : ""
                    } ${
                      isCellHighlighted
                        ? "bg-emerald-500/15 ring-1 ring-inset ring-emerald-500/40 transition-colors duration-300"
                        : ""
                    } ${
                      isCellFocused
                        ? "outline-none ring-2 ring-inset ring-primary/60"
                        : ""
                    } ${
                      isPinned
                        ? isRtl
                          ? "border-l border-gray-200/60 dark:border-gray-800/60 shadow-[-2px_0_4px_rgba(0,0,0,0.03)]"
                          : "border-r border-gray-200/60 dark:border-gray-800/60 shadow-[2px_0_4px_rgba(0,0,0,0.03)]"
                        : ""
                    }`}
                  >
                    {isEditing ? (
                      <div
                        className="flex flex-col gap-1 min-w-[110px]"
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
                              commitEdit(row, rowKey, col, globalIndex, nextVal);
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
                            className={`w-full px-2 py-1 rounded-lg border text-xs bg-white dark:bg-slate-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 ${
                              editError
                                ? "border-red-500 focus:ring-red-500/30"
                                : "border-primary focus:ring-primary/30"
                            }`}
                          >
                            {col.editType === "boolean" || col.type === "boolean" ? (
                              <>
                                <option value="true">{messages.filterTrue}</option>
                                <option value="false">{messages.filterFalse}</option>
                              </>
                            ) : (
                              editSelectOptions?.map((opt) => (
                                <option key={String(opt.value)} value={String(opt.value)}>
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
                                commitEdit(row, rowKey, col, globalIndex);
                              } else if (e.key === "Escape") {
                                e.preventDefault();
                                cancelEdit();
                              }
                            }}
                            onBlur={() => {
                              if (!isSavingEdit) {
                                commitEdit(row, rowKey, col, globalIndex);
                              }
                            }}
                            className={`w-full px-2 py-1 rounded-lg border text-xs bg-white dark:bg-slate-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 ${
                              editError
                                ? "border-red-500 focus:ring-red-500/30"
                                : "border-primary focus:ring-primary/30"
                            }`}
                          />
                        )}
                        {editError && (
                          <span className="text-[10px] font-semibold text-red-500">
                            {editError}
                          </span>
                        )}
                      </div>
                    ) : isCellEditable ? (
                      <div
                        style={
                          showTreeControl && treeDepth
                            ? { paddingInlineStart: `${treeDepth * treeIndentSize}px` }
                            : undefined
                        }
                        className="inline-flex items-center gap-1.5 max-w-full"
                      >
                        {showTreeControl &&
                          (treeHasChildren ? (
                            <button
                              type="button"
                              aria-expanded={treeExpanded}
                              aria-label={treeExpanded ? messages.collapseRow : messages.expandRow}
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleTreeNode?.(rowKey, row);
                              }}
                              className="inline-flex items-center justify-center w-5 h-5 rounded-md text-gray-500 hover:text-primary hover:bg-primary/10 transition cursor-pointer shrink-0"
                            >
                              {treeLoading ? (
                                <svg className="w-3.5 h-3.5 animate-spin text-primary" viewBox="0 0 24 24" fill="none">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                                </svg>
                              ) : (
                                <svg
                                  className={`w-3.5 h-3.5 transition-transform duration-150 ${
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
                          ) : (
                            <span className="inline-block w-5 shrink-0" aria-hidden="true" />
                          ))}
                        <CellRenderer row={row} column={col} rowIndex={globalIndex} />
                        <span
                          aria-hidden="true"
                          className="opacity-0 group-hover/cell:opacity-70 text-[10px] text-primary transition-opacity shrink-0"
                        >
                          ✎
                        </span>
                      </div>
                    ) : showTreeControl ? (
                      <div
                        style={
                          treeDepth
                            ? { paddingInlineStart: `${treeDepth * treeIndentSize}px` }
                            : undefined
                        }
                        className="inline-flex items-center gap-1.5 max-w-full"
                      >
                        {treeHasChildren ? (
                          <button
                            type="button"
                            aria-expanded={treeExpanded}
                            aria-label={treeExpanded ? messages.collapseRow : messages.expandRow}
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleTreeNode?.(rowKey, row);
                            }}
                            className="inline-flex items-center justify-center w-5 h-5 rounded-md text-gray-500 hover:text-primary hover:bg-primary/10 transition cursor-pointer shrink-0"
                          >
                            {treeLoading ? (
                              <svg className="w-3.5 h-3.5 animate-spin text-primary" viewBox="0 0 24 24" fill="none">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                              </svg>
                            ) : (
                              <svg
                                className={`w-3.5 h-3.5 transition-transform duration-150 ${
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
                        ) : (
                          <span className="inline-block w-5 shrink-0" aria-hidden="true" />
                        )}
                        <CellRenderer row={row} column={col} rowIndex={globalIndex} />
                      </div>
                    ) : (
                      <CellRenderer row={row} column={col} rowIndex={globalIndex} />
                    )}
                    {isCellCopied && (
                      <span
                        data-testid="copied-badge"
                        className="absolute top-1 end-1 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-bold leading-none shadow-sm any-table-fade-in"
                      >
                        ✓ {messages.copied}
                      </span>
                    )}
                  </td>
                );
              })}

              {/* Actions Cell */}
              {hasActions && (
                <td
                  style={{
                    width: actionsWidth || "auto",
                    minWidth: typeof actionsWidth === "number" ? actionsWidth : undefined,
                    backgroundColor: isSelected
                      ? undefined
                      : theme.colors?.tableBg || undefined,
                  }}
                  className={`${
                    theme.classes?.td || "py-3 px-4 text-sm align-middle"
                  } ${isRtl ? "text-left pl-6" : "text-right pr-6"} whitespace-nowrap`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <ActionRenderer
                    row={row}
                    actions={actions || []}
                    context={actionContext}
                  />
                </td>
              )}
            </tr>

            {/* Expanded Detail Panel Row */}
            {isExpanded && expandable && (
              <tr className="bg-gray-50/70 dark:bg-slate-800/40 any-table-fade-in">
                <td
                  colSpan={totalCols}
                  className="px-6 py-4 border-t border-gray-100 dark:border-gray-800"
                >
                  {expandable.render(row, globalIndex)}
                </td>
              </tr>
            )}
          </React.Fragment>
        );
      });
      })()}

      {/* Bottom spacer row for DOM Virtualization */}
      {isVirtualized && paddingBottom > 0 && (
        <tr
          style={{ height: `${paddingBottom}px`, border: 0 }}
          aria-hidden="true"
          className="pointer-events-none"
        >
          <td
            colSpan={totalCols}
            style={{ height: `${paddingBottom}px`, padding: 0, border: 0 }}
          />
        </tr>
      )}
    </tbody>
  );
}
