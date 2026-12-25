import React, { useState, useCallback, useRef, useEffect } from "react";
import { ColumnDef, ColumnFilterOption, SortDirection, SortItem } from "../types/column.types";
import { useAnyTableTheme } from "../theme/themeContext";
import { TableMessages, enMessages } from "../i18n";

export interface TableHeaderProps<TData = any> {
  columns: ColumnDef<TData>[];
  hasActions?: boolean;
  actionsTitle?: string;
  actionsWidth?: string | number;
  sortBy?: string | null;
  sortOrder?: SortDirection;
  sorts?: SortItem[];
  multiSortEnabled?: boolean;
  onSort?: (key: string, isMulti?: boolean) => void;
  hasExpandable?: boolean;
  selectable?: boolean;
  allSelected?: boolean;
  isIndeterminate?: boolean;
  onToggleSelectAll?: () => void;
  headerClassName?: string;
  sticky?: boolean;
  messages?: TableMessages;
  dir?: "ltr" | "rtl" | "auto";
  // Column Resizing & Auto-Fit
  resizableColumns?: boolean;
  autoFitOnDoubleClick?: boolean;
  columnWidths?: Record<string, number>;
  onResizeColumn?: (key: string, width: number) => void;
  onAutoFitColumn?: (key: string, tableEl?: HTMLTableElement | null) => void;
  // Column Reordering
  reorderableColumns?: boolean;
  onMoveColumn?: (fromKey: string, toKey: string) => void;
  pinnedStyles?: Record<string, React.CSSProperties>;
  // Per-Column Filters
  showColumnFilters?: boolean;
  columnFilters?: Record<string, any>;
  onColumnFilterChange?: (key: string, value: any) => void;
  autoFilterOptionsByCol?: Record<string, ColumnFilterOption[]>;
}

function TableHeaderInner<TData = any>({
  columns,
  hasActions,
  actionsTitle,
  actionsWidth,
  sortBy,
  sortOrder,
  sorts,
  multiSortEnabled = false,
  onSort,
  hasExpandable = false,
  selectable,
  allSelected,
  isIndeterminate,
  onToggleSelectAll,
  headerClassName = "",
  sticky = false,
  messages = enMessages,
  dir = "ltr",
  resizableColumns = false,
  autoFitOnDoubleClick = true,
  columnWidths = {},
  onResizeColumn,
  onAutoFitColumn,
  reorderableColumns = false,
  onMoveColumn,
  pinnedStyles = {},
  showColumnFilters = false,
  columnFilters = {},
  onColumnFilterChange,
  autoFilterOptionsByCol = {},
}: TableHeaderProps<TData>) {
  const theme = useAnyTableTheme();
  const isRtl = dir === "rtl";
  const resizingRef = useRef<{
    key: string;
    startX: number;
    startWidth: number;
  } | null>(null);
  const justResizedRef = useRef<boolean>(false);
  const justResizedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resizeCleanupRef = useRef<(() => void) | null>(null);

  const [activeResizingKey, setActiveResizingKey] = useState<string | null>(null);

  // Clean up any active resize document listeners if unmounted mid-drag
  useEffect(() => {
    return () => {
      resizeCleanupRef.current?.();
      if (justResizedTimerRef.current) {
        clearTimeout(justResizedTimerRef.current);
      }
    };
  }, []);

  // Drag & Drop Column Reordering State
  const draggedColKeyRef = useRef<string | null>(null);
  const [draggedColKey, setDraggedColKey] = useState<string | null>(null);
  const [dragOverColKey, setDragOverColKey] = useState<string | null>(null);

  const effectiveSorts: SortItem[] =
    sorts && sorts.length > 0
      ? sorts
      : sortBy && sortOrder
      ? [{ key: sortBy, order: sortOrder }]
      : [];

  const startResize = useCallback(
    (e: React.MouseEvent, key: string, currentWidth: number) => {
      e.preventDefault();
      e.stopPropagation();

      // Ensure any prior drag listeners are removed before attaching new ones
      resizeCleanupRef.current?.();

      resizingRef.current = {
        key,
        startX: e.clientX,
        startWidth: currentWidth,
      };
      setActiveResizingKey(key);

      const onMouseMove = (moveEvent: MouseEvent) => {
        if (!resizingRef.current) return;
        const delta =
          (moveEvent.clientX - resizingRef.current.startX) * (isRtl ? -1 : 1);
        const nextWidth = Math.max(50, resizingRef.current.startWidth + delta);
        onResizeColumn?.(resizingRef.current.key, nextWidth);
      };

      const cleanup = () => {
        document.removeEventListener("mousemove", onMouseMove);
        document.removeEventListener("mouseup", onMouseUp);
        resizeCleanupRef.current = null;
      };

      const onMouseUp = () => {
        cleanup();
        resizingRef.current = null;
        setActiveResizingKey(null);
        justResizedRef.current = true;
        if (justResizedTimerRef.current) {
          clearTimeout(justResizedTimerRef.current);
        }
        justResizedTimerRef.current = setTimeout(() => {
          justResizedRef.current = false;
        }, 0);
      };

      resizeCleanupRef.current = cleanup;
      document.addEventListener("mousemove", onMouseMove);
      document.addEventListener("mouseup", onMouseUp);
    },
    [isRtl, onResizeColumn]
  );

  const handleDragStart = useCallback(
    (e: React.DragEvent<HTMLTableCellElement>, colKey: string) => {
      if (activeResizingKey) {
        e.preventDefault();
        return;
      }
      draggedColKeyRef.current = colKey;
      setDraggedColKey(colKey);
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = "move";
        try {
          e.dataTransfer.setData("text/plain", colKey);
        } catch {
          // Ignore environments where setData is restricted
        }
      }
    },
    [activeResizingKey]
  );

  const handleDragOver = useCallback(
    (
      e: React.DragEvent<HTMLTableCellElement>,
      colKey: string,
      canDrop: boolean
    ) => {
      if (!canDrop) return;
      const source = draggedColKeyRef.current;
      if (source && source === colKey) return;
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = "move";
      }
      if (dragOverColKey !== colKey) {
        setDragOverColKey(colKey);
      }
    },
    [dragOverColKey]
  );

  const handleDrop = useCallback(
    (
      e: React.DragEvent<HTMLTableCellElement>,
      targetColKey: string,
      canDrop: boolean
    ) => {
      if (!canDrop) return;
      e.preventDefault();
      const sourceColKey =
        draggedColKeyRef.current || e.dataTransfer?.getData("text/plain") || null;

      draggedColKeyRef.current = null;
      setDraggedColKey(null);
      setDragOverColKey(null);

      if (sourceColKey && sourceColKey !== targetColKey) {
        onMoveColumn?.(sourceColKey, targetColKey);
      }
    },
    [onMoveColumn]
  );

  const handleDragEnd = useCallback(() => {
    draggedColKeyRef.current = null;
    setDraggedColKey(null);
    setDragOverColKey(null);
  }, []);

  const theadStyle: React.CSSProperties = {};
  if (sticky) {
    theadStyle.position = "sticky";
    theadStyle.top = 0;
    theadStyle.zIndex = 10;
  }
  if (theme.colors?.theadBg) theadStyle.backgroundColor = theme.colors.theadBg;
  if (theme.colors?.theadText) theadStyle.color = theme.colors.theadText;

  const displayActionsTitle = actionsTitle || messages.actions;

  return (
    <thead
      style={theadStyle}
      className={`${
        theme.classes?.thead ||
        "bg-gray-50/80 dark:bg-slate-800/80 border-b border-gray-200 dark:border-gray-800"
      } ${headerClassName}`}
    >
      <tr>
        {/* Expand Toggle Column Spacer */}
        {hasExpandable && (
          <th
            style={{
              width: 40,
              minWidth: 40,
              backgroundColor: theme.colors?.theadBg || undefined,
            }}
            className="w-10 px-2 py-3.5 text-center align-middle"
          />
        )}

        {/* Checkbox Select All Column */}
        {selectable && (
          <th
            style={{
              width: 44,
              minWidth: 44,
              backgroundColor: theme.colors?.theadBg || undefined,
            }}
            className="w-11 px-4 py-3.5 text-center align-middle"
          >
            <input
              type="checkbox"
              checked={allSelected}
              title={messages.selectAll}
              aria-label={messages.selectAll}
              ref={(el) => {
                if (el) el.indeterminate = Boolean(isIndeterminate);
              }}
              onChange={onToggleSelectAll}
              className="w-4 h-4 rounded border-gray-300 dark:border-gray-600 text-primary focus:ring-primary/30 cursor-pointer"
            />
          </th>
        )}

        {/* Data Columns */}
        {columns.map((col) => {
          const colKey = String(col.key);
          const sortIndex = effectiveSorts.findIndex((item) => item.key === colKey);
          const activeSort = sortIndex !== -1 ? effectiveSorts[sortIndex] : null;
          const isSorted = Boolean(activeSort);
          const isSortable = col.sortable !== false && Boolean(onSort);
          const pinnedStyle = pinnedStyles[colKey];
          const isPinned = Boolean(pinnedStyle);

          const currentWidth =
            columnWidths[colKey] ??
            (typeof col.width === "number"
              ? col.width
              : typeof col.width === "string"
              ? parseInt(col.width, 10) || 150
              : 150);

          const cellStyle: React.CSSProperties = {
            width: columnWidths[colKey] ?? col.width,
            minWidth: col.minWidth,
            maxWidth: col.maxWidth,
            ...(isPinned ? pinnedStyle : {}),
            zIndex: isPinned ? (sticky ? 15 : 8) : sticky ? 10 : undefined,
            backgroundColor: isPinned
              ? theme.colors?.theadBg || (theme.colors?.tableBg ?? undefined)
              : undefined,
          };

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

          const isColResizable = resizableColumns && col.resizable !== false;
          const isColReorderable =
            reorderableColumns && col.reorderable !== false && Boolean(onMoveColumn);
          const isDragging = draggedColKey === colKey;
          const isDragOver = dragOverColKey === colKey && draggedColKey !== colKey;

          const ariaSort: React.AriaAttributes["aria-sort"] = !isSortable
            ? undefined
            : activeSort
            ? activeSort.order === "asc"
              ? "ascending"
              : "descending"
            : "none";

          const headerHint = isSortable && multiSortEnabled
            ? messages.multiSortHint
            : isColReorderable
            ? messages.dragToReorder
            : undefined;

          return (
            <th
              key={colKey}
              data-col-key={colKey}
              aria-sort={ariaSort}
              title={headerHint}
              style={cellStyle}
              draggable={isColReorderable && !activeResizingKey}
              onDragStart={
                isColReorderable ? (e) => handleDragStart(e, colKey) : undefined
              }
              onDragOver={
                isColReorderable
                  ? (e) => handleDragOver(e, colKey, true)
                  : undefined
              }
              onDragLeave={
                isColReorderable
                  ? () => {
                      if (dragOverColKey === colKey) setDragOverColKey(null);
                    }
                  : undefined
              }
              onDrop={
                isColReorderable
                  ? (e) => handleDrop(e, colKey, true)
                  : undefined
              }
              onDragEnd={isColReorderable ? handleDragEnd : undefined}
              onClick={(e) => {
                if (justResizedRef.current) return;
                if (isSortable) {
                  onSort?.(colKey, Boolean(e.shiftKey));
                }
              }}
              className={`relative ${
                theme.classes?.th ||
                "py-3.5 px-4 font-bold select-none whitespace-nowrap text-xs uppercase tracking-wider"
              } ${alignClass} ${col.headerClassName || ""} ${
                isSortable
                  ? "cursor-pointer hover:text-primary transition-colors group"
                  : isColReorderable
                  ? "cursor-grab active:cursor-grabbing group"
                  : ""
              } ${isDragging ? "opacity-40" : ""} ${
                isDragOver
                  ? isRtl
                    ? "border-r-2 border-r-primary bg-primary/10"
                    : "border-l-2 border-l-primary bg-primary/10"
                  : ""
              } ${
                isPinned
                  ? isRtl
                    ? "border-l border-gray-200/80 dark:border-gray-700/80 shadow-[-2px_0_4px_rgba(0,0,0,0.03)]"
                    : "border-r border-gray-200/80 dark:border-gray-700/80 shadow-[2px_0_4px_rgba(0,0,0,0.03)]"
                  : ""
              }`}
            >
              <div
                className={`inline-flex items-center gap-1.5 ${
                  col.align === "center"
                    ? "justify-center"
                    : col.align === "right"
                    ? "justify-end"
                    : "justify-start"
                }`}
              >
                {/* Drag Handle Grip Indicator */}
                {isColReorderable && (
                  <span
                    aria-hidden="true"
                    title={messages.dragToReorder}
                    className="text-[11px] leading-none text-gray-400 opacity-35 group-hover:opacity-90 cursor-grab active:cursor-grabbing select-none shrink-0"
                  >
                    ⋮⋮
                  </span>
                )}

                <span>{col.title}</span>

                {/* Sort Arrow Indicators + Multi-Sort Priority Badge */}
                {isSortable && (
                  <span
                    className={`inline-flex items-center gap-0.5 text-[10px] transition-transform ${
                      isSorted
                        ? "text-primary scale-105"
                        : "text-gray-400 opacity-40 group-hover:opacity-100"
                    }`}
                  >
                    {activeSort ? (
                      <>
                        <span>{activeSort.order === "asc" ? "▲" : "▼"}</span>
                        {effectiveSorts.length > 1 && (
                          <span
                            data-testid={`sort-priority-${colKey}`}
                            className="inline-flex items-center justify-center min-w-[14px] h-[14px] px-0.5 rounded-full bg-primary text-white text-[9px] font-black leading-none"
                          >
                            {sortIndex + 1}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-[9px] leading-none opacity-50">▲▼</span>
                    )}
                  </span>
                )}
              </div>

              {/* Column Resize & Double-Click Auto-Fit Handle */}
              {isColResizable && (
                <div
                  role="separator"
                  aria-orientation="vertical"
                  aria-label={messages.doubleClickToAutoFit}
                  draggable={false}
                  onDragStart={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onMouseDown={(e) => startResize(e, colKey, currentWidth)}
                  onDoubleClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (autoFitOnDoubleClick) {
                      onAutoFitColumn?.(colKey, e.currentTarget.closest("table"));
                    }
                  }}
                  onClick={(e) => e.stopPropagation()}
                  className={`absolute top-0 bottom-0 w-2 cursor-col-resize select-none z-20 group/handle ${
                    isRtl ? "left-0" : "right-0"
                  }`}
                  title={messages.doubleClickToAutoFit}
                >
                  <div
                    className={`w-0.5 h-full mx-auto transition-colors ${
                      activeResizingKey === colKey
                        ? "bg-primary w-1"
                        : "bg-transparent group-hover/handle:bg-primary/60"
                    }`}
                  />
                </div>
              )}
            </th>
          );
        })}

        {/* Actions Column Header */}
        {hasActions && (
          <th
            style={{
              width: actionsWidth || "auto",
              minWidth: typeof actionsWidth === "number" ? actionsWidth : undefined,
              backgroundColor: theme.colors?.theadBg || undefined,
            }}
            className={`${
              theme.classes?.th ||
              "py-3.5 px-4 font-bold select-none whitespace-nowrap text-xs uppercase tracking-wider"
            } ${isRtl ? "text-left pl-6" : "text-right pr-6"}`}
          >
            {displayActionsTitle}
          </th>
        )}
      </tr>

      {/* Secondary Per-Column Filter Row */}
      {showColumnFilters && (
        <tr className="bg-gray-50/60 dark:bg-slate-800/50 border-t border-gray-200/70 dark:border-gray-700/70">
          {hasExpandable && <th className="w-10 px-2 py-2" />}
          {selectable && <th className="w-11 px-4 py-2" />}

          {columns.map((col) => {
            const colKey = String(col.key);
            const isFilterable = col.filterable !== false;
            const pinnedStyle = pinnedStyles[colKey];
            const isPinned = Boolean(pinnedStyle);
            const activeValue = columnFilters[colKey] ?? "";

            const cellStyle: React.CSSProperties = {
              width: columnWidths[colKey] ?? col.width,
              minWidth: col.minWidth,
              maxWidth: col.maxWidth,
              ...(isPinned ? pinnedStyle : {}),
              zIndex: isPinned ? (sticky ? 15 : 8) : undefined,
              backgroundColor: isPinned
                ? theme.colors?.theadBg || (theme.colors?.tableBg ?? undefined)
                : undefined,
            };

            if (!isFilterable) {
              return (
                <th
                  key={`filter-${colKey}`}
                  style={cellStyle}
                  className="px-3 py-2"
                />
              );
            }

            const isBooleanCol =
              col.filterable === "boolean" || col.type === "boolean";
            const explicitSelectOptions = col.filterOptions;
            const statusOptions: ColumnFilterOption[] | undefined = col.statusMap
              ? Object.entries(col.statusMap).map(([val, cfg]) => ({
                  value: val,
                  label: cfg.label || val,
                }))
              : undefined;
            const autoOptions = autoFilterOptionsByCol[colKey];

            const selectOptions: ColumnFilterOption[] | undefined = isBooleanCol
              ? [
                  { label: messages.filterTrue, value: "true" },
                  { label: messages.filterFalse, value: "false" },
                ]
              : explicitSelectOptions ||
                (col.filterable === "select" || col.type === "status"
                  ? statusOptions || autoOptions
                  : undefined);

            const isDateCol = col.filterable === "date" || col.type === "date";

            return (
              <th
                key={`filter-${colKey}`}
                style={cellStyle}
                className={`px-3 py-2 font-normal ${
                  isPinned
                    ? isRtl
                      ? "border-l border-gray-200/80 dark:border-gray-700/80"
                      : "border-r border-gray-200/80 dark:border-gray-700/80"
                    : ""
                }`}
              >
                {selectOptions && selectOptions.length > 0 ? (
                  <select
                    aria-label={`${messages.filters} ${typeof col.title === "string" ? col.title : colKey}`}
                    value={String(activeValue)}
                    onChange={(e) =>
                      onColumnFilterChange?.(colKey, e.target.value)
                    }
                    className="w-full min-w-[90px] px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-slate-900 text-xs text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer"
                  >
                    <option value="">{messages.filterAll}</option>
                    {selectOptions.map((opt) => (
                      <option key={String(opt.value)} value={String(opt.value)}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="relative flex items-center">
                    <input
                      type={isDateCol ? "date" : "text"}
                      aria-label={`${messages.filters} ${typeof col.title === "string" ? col.title : colKey}`}
                      value={String(activeValue)}
                      placeholder={col.filterPlaceholder || messages.filterPlaceholder}
                      onChange={(e) =>
                        onColumnFilterChange?.(colKey, e.target.value)
                      }
                      className="w-full min-w-[90px] px-2.5 py-1.5 pe-6 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-slate-900 text-xs text-gray-800 dark:text-gray-200 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                    {activeValue !== "" && (
                      <button
                        type="button"
                        onClick={() => onColumnFilterChange?.(colKey, "")}
                        className="absolute end-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 text-xs leading-none p-0.5 cursor-pointer"
                        title={messages.clearFilters}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                )}
              </th>
            );
          })}

          {hasActions && <th className="px-4 py-2" />}
        </tr>
      )}
    </thead>
  );
}

export const TableHeader = React.memo(TableHeaderInner) as typeof TableHeaderInner;
