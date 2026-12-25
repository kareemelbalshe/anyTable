import React, {
  useState,
  useMemo,
  useCallback,
  useRef,
  useEffect,
  useImperativeHandle,
} from "react";
import { AnyTableLiteProps, TableInstance, TableState } from "../types/table.types";
import { SortDirection, SortItem } from "../types/column.types";
import { resolveColumns } from "../columns/columnResolver";
import { resolveTableActions } from "../adapters/legacyActionsAdapter";
import { getNestedValue } from "../adapters/objectUtils";
import { useAnyTableSearch } from "../hooks/useAnyTableSearch";
import { useAnyTableSorting } from "../hooks/useAnyTableSorting";
import { useAnyTablePagination } from "../hooks/useAnyTablePagination";
import { useAnyTableData } from "../hooks/useAnyTableData";
import { AnyTableThemeProvider, useAnyTableTheme } from "../theme/themeContext";
import { useAnyTableConfig } from "../config/configContext";
import { useResolvedTableFeatures } from "../config/featurePresets";
import { TableSearch } from "./TableSearch";
import { TablePagination } from "./TablePagination";
import { TableSkeleton } from "./TableSkeleton";
import { TableEmptyState } from "./TableEmptyState";
import { TableErrorState } from "./TableErrorState";
import { CellRenderer } from "../renderers/CellRenderer";
import { ActionRenderer } from "../renderers/ActionRenderer";
import { resolveMessages } from "../i18n";

export function AnyTableLiteInner<TData = any>(props: AnyTableLiteProps<TData>) {
  const globalConfig = useAnyTableConfig();
  const resolvedFeatures = useResolvedTableFeatures<TData>(props, globalConfig);

  const {
    data: directData,
    api,
    columns: rawColumns,
    rowKey,
    title,
    subtitle,
    actions: explicitActions,
    onRowClick,
    loading: manualLoading,
    loadingComponent,
    emptyComponent,
    emptyTitle,
    emptyDescription,
    errorComponent,
    className = "",
    tableClassName = "",
    headerClassName = "",
    rowClassName,
    headerActions,
    tableRef,
  } = props;

  // Merge visual, i18n, and slot defaults from AnyTableConfigProvider
  const actionsTitle = props.actionsTitle ?? globalConfig.actionsTitle;
  const actionsWidth = props.actionsWidth ?? globalConfig.actionsWidth;
  const bordered = props.bordered ?? globalConfig.bordered ?? true;
  const striped = props.striped ?? globalConfig.striped ?? false;
  const hoverable = props.hoverable ?? globalConfig.hoverable ?? true;
  const compact = props.compact ?? globalConfig.compact ?? false;
  const stickyHeader = props.stickyHeader ?? globalConfig.stickyHeader ?? false;
  const dir = props.dir ?? globalConfig.dir;
  const locale = props.locale ?? globalConfig.locale ?? "en";

  const customMessages = useMemo(
    () =>
      globalConfig.messages || props.messages
        ? { ...(globalConfig.messages || {}), ...(props.messages || {}) }
        : undefined,
    [globalConfig.messages, props.messages]
  );

  const slots = useMemo(
    () =>
      globalConfig.slots || props.slots
        ? { ...(globalConfig.slots || {}), ...(props.slots || {}) }
        : undefined,
    [globalConfig.slots, props.slots]
  );

  const {
    showToolbar,
    showHeader,
    autoColumns,
    search,
    sorting,
    pagination,
    actionsEnabled,
  } = resolvedFeatures;

  const theme = useAnyTableTheme();

  const resolvedMessages = useMemo(
    () => resolveMessages(locale, customMessages),
    [locale, customMessages]
  );

  const resolvedDir = useMemo<"ltr" | "rtl">(() => {
    if (dir === "ltr" || dir === "rtl") return dir;
    if (locale?.toLowerCase().startsWith("ar")) return "rtl";
    return "ltr";
  }, [dir, locale]);
  const isRtl = resolvedDir === "rtl";

  // 1. Resolve Columns
  const resolvedColumns = useMemo(() => {
    const cols = resolveColumns({
      data: directData,
      columns: rawColumns,
      autoColumns,
    });
    return cols.filter((col) => {
      if (typeof col.hidden === "function") {
        return !col.hidden({ data: directData || [] });
      }
      return !col.hidden;
    });
  }, [directData, rawColumns, autoColumns]);

  // 2. Row Key Resolver
  const rowKeyResolver = useCallback(
    (row: TData, index: number): string | number => {
      if (typeof rowKey === "function") {
        return rowKey(row, index);
      }
      if (typeof rowKey === "string") {
        const val = getNestedValue(row, rowKey);
        if (val !== undefined && val !== null) return val;
      }
      const defaultId = (row as any)?._id ?? (row as any)?.id ?? (row as any)?.key;
      return defaultId !== undefined && defaultId !== null ? defaultId : index;
    },
    [rowKey]
  );

  // 3. Search & Sorting
  const {
    enabled: isSearchEnabled,
    search: searchQuery,
    debouncedSearch,
    isDebouncing,
    setSearch,
    clearSearch,
    searchConfig,
  } = useAnyTableSearch({ config: search });

  const {
    enabled: isSortingEnabled,
    multiEnabled: isMultiSortEnabled,
    sortBy,
    sortOrder,
    sorts,
    toggleSort,
    setSorting,
    setMultiSorting,
    resetSorting,
    sortingConfig,
  } = useAnyTableSorting({ config: sorting });

  // 4. Actions (gated by features.actions)
  const resolvedActions = useMemo(() => {
    if (!actionsEnabled) return [];
    return resolveTableActions<TData>({ explicitActions });
  }, [actionsEnabled, explicitActions]);

  // 5. Pagination state
  const initialPageSize =
    typeof pagination === "object" && pagination !== null && pagination.defaultPageSize
      ? pagination.defaultPageSize
      : 10;
  const initialPage =
    typeof pagination === "object" && pagination !== null && pagination.defaultPage
      ? pagination.defaultPage
      : 1;

  const [activePage, setActivePage] = useState(initialPage);
  const [activePageSize, setActivePageSize] = useState(initialPageSize);

  const paginationEnabled = useMemo(() => {
    if (typeof pagination === "object" && pagination !== null) {
      return pagination.enabled !== false;
    }
    return Boolean(pagination);
  }, [pagination]);

  // 6. Data Orchestration
  const {
    rows,
    totalRecords,
    loading,
    error,
    refresh,
    isServerMode,
  } = useAnyTableData<TData>({
    data: directData,
    api,
    columns: resolvedColumns,
    searchQuery: debouncedSearch,
    searchConfig,
    sortingConfig,
    sortBy,
    sortOrder,
    sorts,
    page: activePage,
    pageSize: activePageSize,
    paginationEnabled,
    paginationConfig:
      typeof pagination === "object" && pagination !== null ? pagination : undefined,
    manualLoading,
    rowKeyResolver,
  });

  const {
    enabled: isPaginationEnabled,
    page,
    pageSize,
    totalPages,
    pageSizeOptions,
    setPage,
    setPageSize,
    resetPagination,
    getPageWindow,
    paginationConfig,
  } = useAnyTablePagination({
    config: pagination,
    totalRecords,
    onPageChange: (newPage, newPageSize) => {
      setActivePage(newPage);
      setActivePageSize(newPageSize);
    },
  });

  // Reset pagination to page 1 when search changes (skip initial mount)
  const setPageRef = useRef(setPage);
  setPageRef.current = setPage;
  const isFirstSearchMountRef = useRef(true);
  useEffect(() => {
    if (isFirstSearchMountRef.current) {
      isFirstSearchMountRef.current = false;
      return;
    }
    setActivePage(1);
    setPageRef.current(1);
  }, [debouncedSearch]);

  const actionContext = useMemo(
    () => ({
      refresh,
      loading,
      page,
      selectedRows: [] as TData[],
      setPage,
    }),
    [refresh, loading, page, setPage]
  );

  const hasActions = resolvedActions.length > 0;

  // 7. Imperative Ref API (core methods)
  const getState = useCallback(
    (): TableState<TData> => ({
      data: rows,
      loading,
      error,
      page,
      pageSize,
      total: totalRecords,
      totalPages,
      search: searchQuery,
      sortBy,
      sortOrder,
      sorts,
      selectedRowKeys: [],
      selectedRows: [],
      isServerMode,
    }),
    [
      rows,
      loading,
      error,
      page,
      pageSize,
      totalRecords,
      totalPages,
      searchQuery,
      sortBy,
      sortOrder,
      sorts,
      isServerMode,
    ]
  );

  useImperativeHandle(
    tableRef,
    () => ({
      refresh,
      reset: () => {
        resetPagination();
        clearSearch();
        resetSorting();
      },
      resetSearch: clearSearch,
      resetSorting,
      resetPagination,
      setPage,
      setPageSize,
      setSearch,
      setSorting: (nextKey: string | null, nextOrder: SortDirection) =>
        setSorting(nextKey, nextOrder),
      setMultiSorting: (nextSorts: SortItem[]) => setMultiSorting(nextSorts),
      getSelectedRows: () => [],
      clearSelection: () => {},
      getState,
    }),
    [
      refresh,
      resetPagination,
      clearSearch,
      resetSorting,
      setPage,
      setPageSize,
      setSearch,
      setSorting,
      setMultiSorting,
      getState,
    ]
  );

  const themeStyle = useMemo<React.CSSProperties>(() => {
    const s: Record<string, any> = {};
    if (theme.borderRadius) s["--any-table-radius"] = theme.borderRadius;
    if (theme.fontFamily) {
      s["--any-table-font"] = theme.fontFamily;
      s.fontFamily = theme.fontFamily;
    }
    if (theme.colors?.primary) s["--any-table-primary"] = theme.colors.primary;
    if (theme.colors?.primaryHover) s["--any-table-primary-hover"] = theme.colors.primaryHover;
    if (theme.colors?.border) s["--any-table-border"] = theme.colors.border;
    return s;
  }, [theme]);

  const SearchComponent = slots?.search || TableSearch;
  const PaginationComponent = slots?.pagination || TablePagination;
  const EmptyStateComponent = slots?.emptyState || TableEmptyState;
  const ErrorStateComponent = slots?.errorState || TableErrorState;
  const LoadingStateComponent = slots?.loadingState || TableSkeleton;

  const shouldRenderToolbar =
    showToolbar && Boolean(title || subtitle || isSearchEnabled || headerActions);

  const effectiveSorts: SortItem[] =
    sorts && sorts.length > 0
      ? sorts
      : sortBy && sortOrder
      ? [{ key: sortBy, order: sortOrder }]
      : [];

  return (
    <div
      dir={resolvedDir}
      lang={locale}
      style={themeStyle}
      className={`any-table-wrapper ${
        theme.classes?.container ||
        "w-full flex flex-col gap-4 font-sans text-gray-900 dark:text-gray-100"
      } ${className}`}
    >
      {/* Lightweight Toolbar */}
      {shouldRenderToolbar && (
        <div
          dir={resolvedDir}
          className={`w-full flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-1 ${
            isRtl ? "text-right" : "text-left"
          }`}
        >
          {(title || subtitle) && (
            <div className="flex flex-col">
              {title && (
                <h3 className="text-lg font-bold tracking-tight text-gray-900 dark:text-white flex items-center gap-2">
                  {title}
                </h3>
              )}
              {subtitle && (
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>
          )}

          <div
            className={`flex flex-wrap items-center gap-3 w-full sm:w-auto ${
              isRtl
                ? "justify-start sm:justify-start mr-auto"
                : "justify-start sm:justify-end ml-auto"
            }`}
          >
            {isSearchEnabled && (
              <SearchComponent
                value={searchQuery}
                onChange={setSearch}
                onClear={clearSearch}
                isDebouncing={isDebouncing}
                placeholder={searchConfig.placeholder || resolvedMessages.searchPlaceholder}
              />
            )}
            {headerActions}
          </div>
        </div>
      )}

      {/* Table Container */}
      <div
        style={theme.borderRadius ? { borderRadius: theme.borderRadius } : undefined}
        className={`${
          theme.classes?.tableWrapper ||
          "w-full overflow-x-auto rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-slate-900 shadow-sm transition-colors"
        } ${!bordered ? "border-0 shadow-none" : ""}`}
      >
        {error ? (
          typeof errorComponent === "function" ? (
            errorComponent(error, refresh)
          ) : errorComponent ? (
            errorComponent
          ) : (
            <ErrorStateComponent
              error={error}
              onRetry={refresh}
              messages={resolvedMessages}
            />
          )
        ) : (
          <table
            className={`${theme.classes?.table || "w-full border-collapse text-left rtl:text-right text-sm"} ${
              compact || theme.density === "compact" ? "text-xs" : ""
            } ${stickyHeader ? "relative" : ""} ${tableClassName}`}
          >
            {showHeader && (
              <thead
                style={{
                  ...(stickyHeader ? { position: "sticky", top: 0, zIndex: 10 } : {}),
                  ...(theme.colors?.theadBg ? { backgroundColor: theme.colors.theadBg } : {}),
                  ...(theme.colors?.theadText ? { color: theme.colors.theadText } : {}),
                }}
                className={`${
                  theme.classes?.thead ||
                  "bg-gray-50/80 dark:bg-slate-800/80 border-b border-gray-200 dark:border-gray-800"
                } ${headerClassName}`}
              >
                <tr>
                  {resolvedColumns.map((col) => {
                    const colKey = String(col.key);
                    const sortIndex = effectiveSorts.findIndex((item) => item.key === colKey);
                    const activeSort = sortIndex !== -1 ? effectiveSorts[sortIndex] : null;
                    const isSortable = col.sortable !== false && isSortingEnabled;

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

                    return (
                      <th
                        key={colKey}
                        data-col-key={colKey}
                        aria-sort={
                          !isSortable
                            ? undefined
                            : activeSort
                            ? activeSort.order === "asc"
                              ? "ascending"
                              : "descending"
                            : "none"
                        }
                        title={isSortable && isMultiSortEnabled ? resolvedMessages.multiSortHint : undefined}
                        style={{
                          width: col.width,
                          minWidth: col.minWidth,
                          maxWidth: col.maxWidth,
                        }}
                        onClick={
                          isSortable ? (e) => toggleSort(colKey, Boolean(e.shiftKey)) : undefined
                        }
                        className={`relative ${
                          theme.classes?.th ||
                          "py-3.5 px-4 font-bold select-none whitespace-nowrap text-xs uppercase tracking-wider"
                        } ${alignClass} ${col.headerClassName || ""} ${
                          isSortable ? "cursor-pointer hover:text-primary transition-colors group" : ""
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
                          <span>{col.title}</span>
                          {isSortable && (
                            <span
                              className={`inline-flex items-center gap-0.5 text-[10px] transition-transform ${
                                activeSort
                                  ? "text-primary scale-105"
                                  : "text-gray-400 opacity-40 group-hover:opacity-100"
                              }`}
                            >
                              {activeSort ? (
                                <>
                                  <span>{activeSort.order === "asc" ? "▲" : "▼"}</span>
                                  {effectiveSorts.length > 1 && (
                                    <span className="inline-flex items-center justify-center min-w-[14px] h-[14px] px-0.5 rounded-full bg-primary text-white text-[9px] font-black leading-none">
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
                      </th>
                    );
                  })}

                  {hasActions && (
                    <th
                      style={{
                        width: actionsWidth || "auto",
                        minWidth: typeof actionsWidth === "number" ? actionsWidth : undefined,
                      }}
                      className={`${
                        theme.classes?.th ||
                        "py-3.5 px-4 font-bold select-none whitespace-nowrap text-xs uppercase tracking-wider"
                      } ${isRtl ? "text-left pl-6" : "text-right pr-6"}`}
                    >
                      {actionsTitle || resolvedMessages.actions}
                    </th>
                  )}
                </tr>
              </thead>
            )}

            {loading && rows.length === 0 ? (
              loadingComponent ? (
                loadingComponent
              ) : (
                <LoadingStateComponent
                  columnsCount={resolvedColumns.length + (hasActions ? 1 : 0)}
                  rowsCount={pageSize || 5}
                />
              )
            ) : rows.length === 0 ? (
              emptyComponent ? (
                emptyComponent
              ) : (
                <EmptyStateComponent
                  title={emptyTitle}
                  description={emptyDescription}
                  colSpan={resolvedColumns.length + (hasActions ? 1 : 0)}
                  messages={resolvedMessages}
                />
              )
            ) : (
              <tbody
                className={
                  theme.classes?.tbody ||
                  "divide-y divide-gray-100 dark:divide-gray-800/60 bg-white dark:bg-slate-900"
                }
              >
                {rows.map((row, index) => {
                  const key = rowKeyResolver(row, index);
                  const customRowClass =
                    typeof rowClassName === "function"
                      ? rowClassName(row, index)
                      : rowClassName || "";

                  return (
                    <tr
                      key={String(key)}
                      onClick={onRowClick ? (e) => onRowClick(row, index, e) : undefined}
                      className={`${theme.classes?.tr || "transition-colors duration-150"} ${
                        striped && index % 2 === 1 ? "bg-gray-50/40 dark:bg-slate-800/20" : ""
                      } ${hoverable ? "hover:bg-gray-50/70 dark:hover:bg-slate-800/50" : ""} ${
                        onRowClick ? "cursor-pointer" : ""
                      } ${customRowClass}`}
                    >
                      {resolvedColumns.map((col) => {
                        const colKey = String(col.key);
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
                            ? col.className((row as any)?.[col.key], row, index)
                            : col.className || "";

                        return (
                          <td
                            key={colKey}
                            data-col-key={colKey}
                            style={{
                              width: col.width,
                              minWidth: col.minWidth,
                              maxWidth: col.maxWidth,
                            }}
                            className={`relative ${
                              theme.classes?.td || "py-3 px-4 text-sm align-middle"
                            } ${alignClass} ${customCellClass}`}
                          >
                            <CellRenderer row={row} column={col} rowIndex={index} />
                          </td>
                        );
                      })}

                      {hasActions && (
                        <td
                          style={{ width: actionsWidth || "auto" }}
                          className={`py-3 px-4 text-sm align-middle whitespace-nowrap ${
                            isRtl ? "text-left pl-6" : "text-right pr-6"
                          }`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <ActionRenderer
                            row={row}
                            actions={resolvedActions}
                            context={actionContext}
                          />
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            )}
          </table>
        )}
      </div>

      {/* Pagination */}
      {isPaginationEnabled && (
        <PaginationComponent
          page={page}
          pageSize={pageSize}
          totalRecords={totalRecords}
          totalPages={totalPages}
          pageSizeOptions={pageSizeOptions}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          showPageSizeSelector={paginationConfig.showPageSizeSelector}
          showTotalCount={paginationConfig.showTotalCount}
          pageWindow={getPageWindow(5)}
          messages={resolvedMessages}
          dir={resolvedDir}
        />
      )}
    </div>
  );
}

/**
 * AnyTableLite — Ultra-lightweight, tree-shakeable data table (`@kareemelbalshe/any-table/lite`).
 * Includes core data display, auto-columns, 3-tier API auto-detection, search, sorting,
 * pagination, row actions, theming, and RTL/Arabic — without bundling heavy enterprise panels.
 */
export const AnyTableLite = React.forwardRef(function AnyTableLite<TData = any>(
  props: AnyTableLiteProps<TData>,
  ref: React.Ref<TableInstance<TData>>
) {
  const mergedRef = ref || props.tableRef;
  if (!props.theme && !props.preset) {
    return <AnyTableLiteInner {...props} tableRef={mergedRef} />;
  }
  return (
    <AnyTableThemeProvider theme={props.theme} preset={props.preset}>
      <AnyTableLiteInner {...props} tableRef={mergedRef} />
    </AnyTableThemeProvider>
  );
}) as <TData = any>(
  props: AnyTableLiteProps<TData> & { ref?: React.Ref<TableInstance<TData>> }
) => React.ReactElement | null;

export default AnyTableLite;
