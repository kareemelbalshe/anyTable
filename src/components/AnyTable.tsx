import React, { useState, useMemo, useCallback, useRef, useEffect } from "react";
import {
  AnyTableProps,
  TableState,
  TableInstance,
  ExportScope,
  ExportContext,
} from "../types/table.types";
import { ColumnFilterOption } from "../types/column.types";
import { ApiFetcherParams } from "../types/api.types";
import { normalizeApiResponse } from "../adapters/apiAdapter";
import { resolveColumns } from "../columns/columnResolver";
import { computePinnedStyles } from "../columns/pinningUtils";
import { resolveTableActions } from "../adapters/legacyActionsAdapter";
import { useAnyTableSearch } from "../hooks/useAnyTableSearch";
import { useAnyTableSorting } from "../hooks/useAnyTableSorting";
import { useAnyTablePagination } from "../hooks/useAnyTablePagination";
import { useAnyTableData } from "../hooks/useAnyTableData";
import { useAnyTableController } from "../hooks/useAnyTableController";
import { useAnyTableSelection } from "../hooks/useAnyTableSelection";
import { useAnyTableVirtualizer } from "../hooks/useAnyTableVirtualizer";
import { useAnyTableColumnVisibility } from "../hooks/useAnyTableColumnVisibility";
import { useAnyTableColumnFilters } from "../hooks/useAnyTableColumnFilters";
import { useAnyTableExpand } from "../hooks/useAnyTableExpand";
import { AnyTableThemeProvider, useAnyTableTheme } from "../theme/themeContext";
import { TableToolbar } from "./TableToolbar";
import { TableHeader } from "./TableHeader";
import { TableBody } from "./TableBody";
import { TablePagination } from "./TablePagination";
import { TableSkeleton } from "./TableSkeleton";
import { TableEmptyState } from "./TableEmptyState";
import { TableErrorState } from "./TableErrorState";
import { TableBulkBar } from "./TableBulkBar";
import { TableFooter } from "./TableFooter";
import { getNestedValue } from "../adapters/objectUtils";
import { resolveMessages } from "../i18n";
import { exportToCsv, exportToJson } from "../export/exportEngine";

export function AnyTableInner<TData = any>(props: AnyTableProps<TData>) {
  const {
    data: directData,
    api,
    columns: rawColumns,
    autoColumns = true,
    rowKey,
    title,
    subtitle,
    actions: explicitActions,
    actionsTitle,
    actionsWidth,
    search = true,
    sorting = true,
    pagination,
    virtualized = false,
    selectable = false,
    onSelectionChange,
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
    showHeader = true,
    bordered = true,
    striped = false,
    hoverable = true,
    compact = false,
    stickyHeader = false,
    tableRef,

    // Internationalization & Features
    dir,
    locale = "en",
    messages: customMessages,
    exportable = false,
    resizableColumns = false,
    columnVisibility,
    columnFilters,
    expandable,
    onCellEdit,
    bulkActions,
    showSummary = true,

    // Legacy Wasel Props
    thead,
    headerData,
    tbodys,
    titleHeader,
    add,
    linkAdd,
    addHandler,
    view,
    linkView,
    viewHandler,
    edit,
    linkEdit,
    editHandler,
    del,
    handleDelete,
    block,
    handleBlock,
    buttons,
  } = props;

  const theme = useAnyTableTheme();

  // 0. Resolve Localization & Direction
  const resolvedMessages = useMemo(
    () => resolveMessages(locale, customMessages),
    [locale, customMessages]
  );

  const resolvedDir = useMemo<"ltr" | "rtl">(() => {
    if (dir === "ltr" || dir === "rtl") return dir;
    if (locale?.toLowerCase().startsWith("ar")) return "rtl";
    return "ltr";
  }, [dir, locale]);

  // 1. Data Source Resolution (support tbodys legacy prop)
  const resolvedData = useMemo(() => {
    return directData || tbodys || undefined;
  }, [directData, tbodys]);

  // 2. Resolve Columns
  const resolvedColumns = useMemo(() => {
    const cols = resolveColumns({
      data: resolvedData,
      columns: rawColumns,
      autoColumns,
      thead,
      headerData,
    });
    return cols.filter((col) => {
      if (typeof col.hidden === "function") {
        return !col.hidden({ data: resolvedData || [] });
      }
      return !col.hidden;
    });
  }, [resolvedData, rawColumns, autoColumns, thead, headerData]);

  // 2b. Column Visibility & Column Filters Hooks
  const {
    enabled: isColumnVisibilityEnabled,
    allowReset: allowResetColumns,
    hiddenColumnKeys,
    visibleColumns,
    allColumns: visibilityAllColumns,
    toggleColumnVisibility,
    setHiddenColumns,
    resetColumnVisibility,
    isModified: isVisibilityModified,
  } = useAnyTableColumnVisibility<TData>({
    columns: resolvedColumns,
    config: columnVisibility,
  });

  const {
    enabled: isColumnFiltersEnabled,
    showClearAll: showClearFilters,
    filters: columnFilterValues,
    debouncedActiveFilters,
    activeFilterCount,
    isFilterRowOpen,
    toggleFilterRow,
    setColumnFilter,
    clearColumnFilters,
  } = useAnyTableColumnFilters({
    config: columnFilters,
  });

  // 3. Column Width Resizing State
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({});
  const handleResizeColumn = useCallback((key: string, width: number) => {
    setColumnWidths((prev) => ({ ...prev, [key]: width }));
  }, []);

  // 4. Resolve Row Key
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

  // 5. Setup Hooks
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
    sortBy,
    sortOrder,
    toggleSort,
    setSorting,
    resetSorting,
  } = useAnyTableSorting({ config: sorting });

  // 6. Build Actions (Combining explicit actions and legacy Wasel actions)
  const resolvedActions = useMemo(
    () =>
      resolveTableActions<TData>({
        explicitActions,
        buttons,
        block,
        handleBlock,
        view,
        linkView,
        viewHandler,
        edit,
        linkEdit,
        editHandler,
        del,
        handleDelete,
      }),
    [
      explicitActions,
      buttons,
      block,
      handleBlock,
      view,
      linkView,
      viewHandler,
      edit,
      linkEdit,
      editHandler,
      del,
      handleDelete,
    ]
  );

  // Initial Pagination State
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

  const isVirtualRequested = useMemo(() => {
    if (typeof virtualized === "object" && virtualized !== null) {
      return virtualized.enabled !== false;
    }
    return Boolean(virtualized);
  }, [virtualized]);

  const resolvedPaginationConfig = useMemo(() => {
    if (pagination !== undefined) {
      return pagination;
    }
    if (isVirtualRequested) {
      return false;
    }
    return true;
  }, [isVirtualRequested, pagination]);

  const paginationEnabled = useMemo(() => {
    if (typeof resolvedPaginationConfig === "object" && resolvedPaginationConfig !== null) {
      return resolvedPaginationConfig.enabled !== false;
    }
    return Boolean(resolvedPaginationConfig);
  }, [resolvedPaginationConfig]);

  // 7. Data Orchestration Hook
  const {
    rows,
    allFilteredRows,
    totalRecords,
    loading,
    error,
    refresh,
    isServerMode,
  } = useAnyTableData<TData>({
    data: resolvedData,
    api,
    columns: resolvedColumns,
    searchQuery: debouncedSearch,
    columnFilters: debouncedActiveFilters,
    sortBy,
    sortOrder,
    page: activePage,
    pageSize: activePageSize,
    paginationEnabled,
    manualLoading,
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
    config: resolvedPaginationConfig,
    totalRecords,
    onPageChange: (newPage, newPageSize) => {
      setActivePage(newPage);
      setActivePageSize(newPageSize);
    },
  });

  // Reset pagination to page 1 when search or column filters change (skip initial mount)
  const setPageRef = useRef(setPage);
  setPageRef.current = setPage;
  const debouncedFiltersJson = useMemo(
    () => JSON.stringify(debouncedActiveFilters),
    [debouncedActiveFilters]
  );
  const isFirstFilterMountRef = useRef(true);
  useEffect(() => {
    if (isFirstFilterMountRef.current) {
      isFirstFilterMountRef.current = false;
      return;
    }
    setActivePage(1);
    setPageRef.current(1);
  }, [debouncedSearch, debouncedFiltersJson]);

  // 7b. Expandable Rows Hook
  const {
    enabled: hasExpandable,
    expandedKeys,
    expandedKeyList,
    isRowExpandable,
    toggleExpandRow,
    expandAllRows,
    collapseAllRows,
  } = useAnyTableExpand<TData>({
    config: expandable,
    rows,
    rowKeyResolver,
  });

  // Auto-derive select filter options from local data when column is select/status without explicit filterOptions
  const autoFilterOptionsByCol = useMemo(() => {
    const map: Record<string, ColumnFilterOption[]> = {};
    if (!isColumnFiltersEnabled || !resolvedData || resolvedData.length === 0) {
      return map;
    }
    for (const col of resolvedColumns) {
      if (
        (col.filterable === "select" || col.type === "status") &&
        !col.filterOptions &&
        !col.statusMap
      ) {
        const seen = new Set<string>();
        const opts: ColumnFilterOption[] = [];
        for (const r of resolvedData) {
          const val = getNestedValue(r, col.key);
          if (val !== undefined && val !== null && val !== "") {
            const strVal = String(val);
            if (!seen.has(strVal)) {
              seen.add(strVal);
              opts.push({ label: strVal, value: strVal });
            }
          }
          if (opts.length >= 50) break;
        }
        if (opts.length > 0) {
          map[String(col.key)] = opts;
        }
      }
    }
    return map;
  }, [isColumnFiltersEnabled, resolvedData, resolvedColumns]);

  // 8. Virtualization Hook
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const {
    isVirtualized,
    paddingTop,
    paddingBottom,
    startIndex,
    maxHeight: virtualMaxHeight,
    scrollToIndex,
    sliceRows: virtualSliceRows,
  } = useAnyTableVirtualizer({
    config: virtualized,
    totalCount: rows.length,
    scrollContainerRef,
  });

  const displayRows = useMemo(() => {
    if (!isVirtualized) return rows;
    return virtualSliceRows(rows);
  }, [isVirtualized, rows, virtualSliceRows]);

  // 9. Selection Hook
  const {
    selectedKeys,
    selectedRows,
    onToggleSelectRow,
    handleToggleSelectAll,
    clearSelection,
    allSelected,
    isIndeterminate,
  } = useAnyTableSelection<TData>({
    rows,
    rowKeyResolver,
    onSelectionChange,
  });

  const actionContext = useMemo(
    () => ({
      refresh,
      loading,
      page,
      selectedRows,
      setPage,
    }),
    [refresh, loading, page, selectedRows, setPage]
  );

  // 10. Column Pinning Offsets
  const hasActions = resolvedActions.length > 0;
  const pinnedStyles = useMemo(() => {
    return computePinnedStyles(visibleColumns, {
      hasExpandable,
      selectable,
      hasActions,
      actionsWidth,
      columnWidths,
      isRtl: resolvedDir === "rtl",
    });
  }, [
    visibleColumns,
    hasExpandable,
    selectable,
    hasActions,
    actionsWidth,
    columnWidths,
    resolvedDir,
  ]);

  // 11. Native Export Handler
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const handleExport = useCallback(
    async (
      format: "csv" | "json" = "csv",
      customFilename?: string,
      scopeOverride?: ExportScope
    ): Promise<void> => {
      const exportConfig = typeof exportable === "object" ? exportable : {};
      const defaultName =
        exportConfig.filename ||
        customFilename ||
        (typeof title === "string"
          ? title.toLowerCase().replace(/\s+/g, "-")
          : "table-export");

      // Determine effective scope
      let effectiveScope: ExportScope = scopeOverride || exportConfig.scope || "auto";
      if (effectiveScope === "auto") {
        if (!isServerMode) {
          effectiveScope = "all";
        } else {
          effectiveScope =
            exportConfig.fetchAllRows || exportConfig.onExport
              ? "all"
              : "current-page";
        }
      }

      // Check for custom onExport handler first
      if (typeof exportConfig.onExport === "function") {
        setIsExporting(true);
        try {
          const exportContext: ExportContext<TData> = {
            format,
            scope: effectiveScope,
            search: searchQuery,
            sortBy,
            sortOrder,
            filters: debouncedActiveFilters,
            params: api?.params,
            currentPageRows: rows,
            selectedRows,
            selectedKeys: Array.from(selectedKeys),
            totalRecords,
            columns: visibleColumns,
            defaultExport: (customRows, customName) => {
              const fname = customName || defaultName;
              if (format === "json") {
                exportToJson(customRows, fname);
              } else {
                exportToCsv(customRows, visibleColumns, fname);
              }
            },
          };
          await exportConfig.onExport(format, exportContext);
        } finally {
          setIsExporting(false);
        }
        return;
      }

      // Handle based on scope
      if (effectiveScope === "selected" && selectedRows.length > 0) {
        if (format === "json") {
          exportToJson(selectedRows, defaultName);
        } else {
          exportToCsv(selectedRows, visibleColumns, defaultName);
        }
        return;
      }

      if (effectiveScope === "current-page") {
        if (format === "json") {
          exportToJson(rows, defaultName);
        } else {
          exportToCsv(rows, visibleColumns, defaultName);
        }
        return;
      }

      // effectiveScope is "all"
      if (!isServerMode) {
        const targetRows =
          allFilteredRows && allFilteredRows.length > 0 ? allFilteredRows : rows;
        if (format === "json") {
          exportToJson(targetRows, defaultName);
        } else {
          exportToCsv(targetRows, visibleColumns, defaultName);
        }
        return;
      }

      // Server mode:
      if (exportConfig.fetchAllRows) {
        setIsExporting(true);
        try {
          let rowsToExport: TData[] = [];
          if (typeof exportConfig.fetchAllRows === "function") {
            const paramNames = api?.paramNames || {};
            const pageKey = paramNames.pageParam || "page";
            const pageSizeKey = paramNames.pageSizeParam || "limit";
            const searchKey = paramNames.searchParam || "q";
            const sortByKey = paramNames.sortByParam || "sortBy";
            const sortOrderKey = paramNames.sortOrderParam || "sortOrder";
            const filtersKey = paramNames.filtersParam || "filters";
            const hasFilters = Object.keys(debouncedActiveFilters).length > 0;

            const fetchParams: ApiFetcherParams = {
              [pageKey]: 1,
              [pageSizeKey]: totalRecords || 999999,
              page: 1,
              pageSize: totalRecords || 999999,
              ...(searchQuery ? { [searchKey]: searchQuery, search: searchQuery, q: searchQuery } : {}),
              ...(sortBy ? { [sortByKey]: sortBy, sortBy } : {}),
              ...(sortOrder ? { [sortOrderKey]: sortOrder, sortOrder } : {}),
              ...(hasFilters ? { [filtersKey]: debouncedActiveFilters, filters: debouncedActiveFilters } : {}),
              ...(api?.params || {}),
              all: true,
            };
            rowsToExport = await exportConfig.fetchAllRows(fetchParams);
          } else if (exportConfig.fetchAllRows === true && api?.fetcher) {
            const paramNames = api.paramNames || {};
            const pageKey = paramNames.pageParam || "page";
            const pageSizeKey = paramNames.pageSizeParam || "limit";
            const searchKey = paramNames.searchParam || "q";
            const sortByKey = paramNames.sortByParam || "sortBy";
            const sortOrderKey = paramNames.sortOrderParam || "sortOrder";
            const filtersKey = paramNames.filtersParam || "filters";
            const hasFilters = Object.keys(debouncedActiveFilters).length > 0;

            const fetchParams: ApiFetcherParams = {
              [pageKey]: 1,
              [pageSizeKey]: totalRecords || 999999,
              page: 1,
              pageSize: totalRecords || 999999,
              ...(searchQuery ? { [searchKey]: searchQuery, search: searchQuery, q: searchQuery } : {}),
              ...(sortBy ? { [sortByKey]: sortBy, sortBy } : {}),
              ...(sortOrder ? { [sortOrderKey]: sortOrder, sortOrder } : {}),
              ...(hasFilters ? { [filtersKey]: debouncedActiveFilters, filters: debouncedActiveFilters } : {}),
              ...(api.params || {}),
              all: true,
            };
            const rawResult = await api.fetcher(fetchParams);
            const normalized = normalizeApiResponse<TData>(rawResult, api, fetchParams);
            rowsToExport = normalized.data;
          }

          if (format === "json") {
            exportToJson(rowsToExport, defaultName);
          } else {
            exportToCsv(rowsToExport, visibleColumns, defaultName);
          }
        } finally {
          setIsExporting(false);
        }
        return;
      }

      // Server mode fallback if neither fetchAllRows nor onExport provided
      console.warn(
        "AnyTable: Exporting current page only. For server-side pagination, configure 'exportable.fetchAllRows' or 'exportable.onExport' to fetch all filtered records."
      );
      if (format === "json") {
        exportToJson(rows, defaultName);
      } else {
        exportToCsv(rows, visibleColumns, defaultName);
      }
    },
    [
      exportable,
      title,
      isServerMode,
      searchQuery,
      sortBy,
      sortOrder,
      debouncedActiveFilters,
      visibleColumns,
      api,
      rows,
      allFilteredRows,
      selectedRows,
      selectedKeys,
      totalRecords,
      resolvedColumns,
    ]
  );

  // 12. Controller Ref Exposure
  useAnyTableController({
    tableRef,
    refresh,
    resetPagination,
    resetSearch: clearSearch,
    resetSorting,
    setPage,
    setPageSize,
    setSearch,
    setSorting,
    selectedRows,
    clearSelection,
    scrollToIndex,
    exportData: handleExport,
    isExporting,
    setColumnFilter,
    clearColumnFilters,
    toggleColumnVisibility,
    setHiddenColumns,
    resetColumnVisibility,
    toggleExpandRow,
    expandAllRows,
    collapseAllRows,
    getState: (): TableState<TData> => ({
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
      filters: debouncedActiveFilters,
      hiddenColumns: hiddenColumnKeys,
      expandedRowKeys: expandedKeyList,
      selectedRowKeys: Array.from(selectedKeys),
      selectedRows,
      isServerMode,
      isExporting,
    }),
  });

  const displayTitle = title || titleHeader;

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

  const tableContainerStyle = useMemo<React.CSSProperties>(() => {
    const s: React.CSSProperties = {};
    if (theme.borderRadius) s.borderRadius = theme.borderRadius;
    if (isVirtualized) {
      s.maxHeight = typeof virtualMaxHeight === "number" ? `${virtualMaxHeight}px` : virtualMaxHeight;
      s.overflowY = "auto";
      s.position = "relative";
    }
    return s;
  }, [theme.borderRadius, isVirtualized, virtualMaxHeight]);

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
      {/* Top Section Toolbar */}
      <TableToolbar
        displayTitle={displayTitle}
        subtitle={subtitle}
        isSearchEnabled={isSearchEnabled}
        searchQuery={searchQuery}
        setSearch={setSearch}
        clearSearch={clearSearch}
        isDebouncing={isDebouncing}
        searchPlaceholder={searchConfig.placeholder}
        headerActions={headerActions}
        add={add}
        linkAdd={linkAdd}
        addHandler={addHandler}
        messages={resolvedMessages}
        exportable={exportable}
        onExport={handleExport}
        isExporting={isExporting}
        hasSelectedRows={selectedRows.length > 0}
        dir={resolvedDir}
        columnVisibilityEnabled={isColumnVisibilityEnabled}
        allColumns={visibilityAllColumns}
        hiddenColumnKeys={hiddenColumnKeys}
        onToggleColumnVisibility={toggleColumnVisibility}
        onResetColumnVisibility={resetColumnVisibility}
        allowResetColumns={allowResetColumns}
        isVisibilityModified={isVisibilityModified}
        columnFiltersEnabled={isColumnFiltersEnabled}
        isFilterRowOpen={isFilterRowOpen}
        onToggleFilterRow={toggleFilterRow}
        activeFilterCount={activeFilterCount}
        onClearColumnFilters={clearColumnFilters}
        showClearFilters={showClearFilters}
      />

      {/* Contextual Bulk Actions Bar */}
      {selectable && bulkActions && bulkActions.length > 0 && (
        <TableBulkBar
          selectedRows={selectedRows}
          selectedKeys={Array.from(selectedKeys)}
          bulkActions={bulkActions}
          onClearSelection={clearSelection}
          onRefresh={refresh}
          messages={resolvedMessages}
          dir={resolvedDir}
        />
      )}

      {/* Table Container Box */}
      <div
        ref={scrollContainerRef}
        style={tableContainerStyle}
        className={`${
          theme.classes?.tableWrapper ||
          "w-full overflow-x-auto rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-slate-900 shadow-sm transition-colors"
        } ${!bordered ? "border-0 shadow-none" : ""}`}
      >
        {/* Error State */}
        {error ? (
          typeof errorComponent === "function" ? (
            errorComponent(error, refresh)
          ) : errorComponent ? (
            errorComponent
          ) : (
            <TableErrorState
              error={error}
              onRetry={refresh}
              messages={resolvedMessages}
            />
          )
        ) : (
          <table
            className={`${theme.classes?.table || "w-full border-collapse text-left rtl:text-right text-sm"} ${
              compact || theme.density === "compact" ? "text-xs" : ""
            } ${
              stickyHeader || isVirtualized ? "relative" : ""
            } ${tableClassName}`}
          >
            {showHeader && (
              <TableHeader
                columns={visibleColumns}
                hasActions={hasActions}
                actionsTitle={actionsTitle}
                actionsWidth={actionsWidth}
                sortBy={sortBy}
                sortOrder={sortOrder}
                onSort={isSortingEnabled ? toggleSort : undefined}
                hasExpandable={hasExpandable}
                selectable={selectable}
                allSelected={allSelected}
                isIndeterminate={isIndeterminate}
                onToggleSelectAll={handleToggleSelectAll}
                headerClassName={headerClassName}
                sticky={stickyHeader || isVirtualized}
                messages={resolvedMessages}
                dir={resolvedDir}
                resizableColumns={resizableColumns}
                columnWidths={columnWidths}
                onResizeColumn={handleResizeColumn}
                pinnedStyles={pinnedStyles}
                showColumnFilters={isColumnFiltersEnabled && isFilterRowOpen}
                columnFilters={columnFilterValues}
                onColumnFilterChange={setColumnFilter}
                autoFilterOptionsByCol={autoFilterOptionsByCol}
              />
            )}

            {/* Loading Skeleton */}
            {loading && rows.length === 0 ? (
              loadingComponent ? (
                loadingComponent
              ) : (
                <TableSkeleton
                  columnsCount={
                    visibleColumns.length +
                    (hasExpandable ? 1 : 0) +
                    (selectable ? 1 : 0) +
                    (hasActions ? 1 : 0)
                  }
                  rowsCount={pageSize || 5}
                />
              )
            ) : rows.length === 0 ? (
              // Empty State
              emptyComponent ? (
                emptyComponent
              ) : (
                <TableEmptyState
                  title={emptyTitle}
                  description={emptyDescription}
                  colSpan={
                    visibleColumns.length +
                    (hasExpandable ? 1 : 0) +
                    (selectable ? 1 : 0) +
                    (hasActions ? 1 : 0)
                  }
                  messages={resolvedMessages}
                />
              )
            ) : (
              // Table Body
              <>
                <TableBody
                  rows={displayRows}
                  columns={visibleColumns}
                  actions={resolvedActions}
                  actionContext={actionContext}
                  rowKeyResolver={rowKeyResolver}
                  selectable={selectable}
                  selectedKeys={selectedKeys}
                  onToggleSelectRow={onToggleSelectRow}
                  onRowClick={onRowClick}
                  striped={striped}
                  hoverable={hoverable}
                  rowClassName={rowClassName}
                  isVirtualized={isVirtualized}
                  paddingTop={paddingTop}
                  paddingBottom={paddingBottom}
                  startIndex={startIndex}
                  pinnedStyles={pinnedStyles}
                  columnWidths={columnWidths}
                  dir={resolvedDir}
                  actionsWidth={actionsWidth}
                  messages={resolvedMessages}
                  expandable={expandable}
                  expandedKeys={expandedKeys}
                  isRowExpandable={isRowExpandable}
                  onToggleExpandRow={toggleExpandRow}
                  onCellEdit={onCellEdit}
                />
                {showSummary !== false && (
                  <TableFooter
                    columns={visibleColumns}
                    rows={isServerMode ? rows : allFilteredRows}
                    hasExpandable={hasExpandable}
                    selectable={selectable}
                    hasActions={hasActions}
                    pinnedStyles={pinnedStyles}
                    columnWidths={columnWidths}
                    dir={resolvedDir}
                    messages={resolvedMessages}
                  />
                )}
              </>
            )}
          </table>
        )}
      </div>

      {/* Pagination Controls */}
      {isPaginationEnabled && (
        <TablePagination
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
 * AnyTable — The developer-facing, smart data table library for React.
 * Supports both standard ref={tableRef} and tableRef={tableRef} seamlessly across React 16.8, 17, 18, and 19.
 */
export const AnyTable = React.forwardRef(function AnyTable<TData = any>(
  props: AnyTableProps<TData>,
  ref: React.Ref<TableInstance<TData>>
) {
  const mergedRef = ref || props.tableRef;
  if (!props.theme && !props.preset) {
    return <AnyTableInner {...props} tableRef={mergedRef} />;
  }
  return (
    <AnyTableThemeProvider theme={props.theme} preset={props.preset}>
      <AnyTableInner {...props} tableRef={mergedRef} />
    </AnyTableThemeProvider>
  );
}) as <TData = any>(
  props: AnyTableProps<TData> & { ref?: React.Ref<TableInstance<TData>> }
) => React.ReactElement | null;

export default AnyTable;
