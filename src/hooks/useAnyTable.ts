import { useState, useMemo, useCallback } from "react";
import {
  RowKeyResolver,
  SearchConfig,
  SortingConfig,
  PaginationConfig,
  ExportConfig,
  ExportScope,
  ExportFormat,
  ExportContext,
  ColumnVisibilityConfig,
  ColumnFiltersConfig,
  ColumnReorderingConfig,
  ColumnResizingConfig,
  GroupByConfig,
  SavedViewsConfig,
  InfiniteScrollConfig,
  TreeDataConfig,
  ExpandableConfig,
} from "../types/table.types";
import { ColumnDef } from "../types/column.types";
import { ApiConfig, ApiFetcherParams } from "../types/api.types";
import { normalizeApiResponse } from "../adapters/apiAdapter";
import { resolveColumns } from "../columns/columnResolver";
import { useAnyTableSearch } from "./useAnyTableSearch";
import { useAnyTableSorting } from "./useAnyTableSorting";
import { useAnyTablePagination } from "./useAnyTablePagination";
import { useAnyTableData } from "./useAnyTableData";
import { useAnyTableSelection } from "./useAnyTableSelection";
import { useAnyTableColumnVisibility } from "./useAnyTableColumnVisibility";
import { useAnyTableColumnFilters } from "./useAnyTableColumnFilters";
import { useAnyTableColumnOrder } from "./useAnyTableColumnOrder";
import { useAnyTableColumnResizing } from "./useAnyTableColumnResizing";
import { useAnyTableGrouping } from "./useAnyTableGrouping";
import { useAnyTableSavedViews } from "./useAnyTableSavedViews";
import { useAnyTableTree } from "./useAnyTableTree";
import { useAnyTableExpand } from "./useAnyTableExpand";
import { exportToCsv, exportToExcel, exportToJson, printTableData } from "../export/exportEngine";
import { getNestedValue } from "../adapters/objectUtils";

export interface UseAnyTableOptions<TData = any> {
  data?: TData[];
  api?: ApiConfig<TData>;
  columns?: (ColumnDef<TData> | (keyof TData & string))[];
  autoColumns?: boolean;
  rowKey?: RowKeyResolver<TData>;
  search?: boolean | SearchConfig<TData>;
  sorting?: boolean | SortingConfig<TData>;
  pagination?: boolean | PaginationConfig;
  manualLoading?: boolean;
  onSelectionChange?: (selectedRows: TData[], selectedKeys: (string | number)[]) => void;
  exportable?: boolean | ExportConfig<TData>;
  columnVisibility?: boolean | ColumnVisibilityConfig;
  columnFilters?: boolean | ColumnFiltersConfig;
  reorderableColumns?: boolean | ColumnReorderingConfig;
  resizableColumns?: boolean | ColumnResizingConfig;
  groupBy?: ((keyof TData & string) | string) | GroupByConfig<TData> | null;
  savedViews?: boolean | SavedViewsConfig;
  infiniteScroll?: boolean | InfiniteScrollConfig;
  treeData?: boolean | TreeDataConfig<TData>;
  expandable?: ExpandableConfig<TData>;
}

export function useAnyTable<TData = any>(options: UseAnyTableOptions<TData> = {}) {
  const {
    data: directData,
    api,
    columns: rawColumns,
    autoColumns = true,
    rowKey,
    search = true,
    sorting = true,
    pagination = true,
    manualLoading,
    onSelectionChange,
    exportable,
    columnVisibility: columnVisibilityConfig,
    columnFilters: columnFiltersConfig,
    reorderableColumns: reorderableColumnsConfig,
    resizableColumns: resizableColumnsConfig,
    groupBy: groupByConfig,
    savedViews: savedViewsConfig,
    infiniteScroll: infiniteScrollConfig,
    treeData: treeDataConfig,
    expandable: expandableConfig,
  } = options;

  // 1. Resolve Columns
  const resolvedColumns = useMemo(() => {
    return resolveColumns({
      data: directData,
      columns: rawColumns,
      autoColumns,
    });
  }, [directData, rawColumns, autoColumns]);

  const sharedStorageKey =
    typeof columnVisibilityConfig === "object" && columnVisibilityConfig !== null
      ? columnVisibilityConfig.storageKey
      : undefined;

  const columnOrder = useAnyTableColumnOrder<TData>({
    columns: resolvedColumns,
    config: reorderableColumnsConfig,
    fallbackStorageKey: sharedStorageKey,
  });

  const columnVisibility = useAnyTableColumnVisibility<TData>({
    columns: columnOrder.orderedColumns,
    config: columnVisibilityConfig,
  });

  const columnFilters = useAnyTableColumnFilters({
    config: columnFiltersConfig,
  });

  // 2. Resolve Row Key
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

  // 3. Search Hook
  const {
    enabled: isSearchEnabled,
    search: searchQuery,
    debouncedSearch,
    isDebouncing,
    setSearch,
    clearSearch,
    searchConfig,
  } = useAnyTableSearch({ config: search });

  // 4. Sorting Hook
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
  } = useAnyTableSorting({ config: sorting });

  // 5. Pagination State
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

  const isInfiniteScroll = useMemo(() => {
    if (typeof infiniteScrollConfig === "object" && infiniteScrollConfig !== null) {
      return infiniteScrollConfig.enabled !== false;
    }
    if (infiniteScrollConfig === true) return true;
    return typeof pagination === "object" && pagination !== null && pagination.mode === "infinite";
  }, [infiniteScrollConfig, pagination]);

  const infinitePageSize =
    typeof infiniteScrollConfig === "object" && infiniteScrollConfig !== null
      ? infiniteScrollConfig.pageSize
      : undefined;

  const isTreeDataEnabled =
    typeof treeDataConfig === "object" && treeDataConfig !== null
      ? treeDataConfig.enabled !== false
      : Boolean(treeDataConfig);

  const treeChildrenKey =
    typeof treeDataConfig === "object" && treeDataConfig !== null && treeDataConfig.childrenKey
      ? String(treeDataConfig.childrenKey)
      : "children";

  // 6. Data Orchestration
  const {
    rows,
    allFilteredRows,
    totalRecords,
    loading,
    isLoadingMore,
    hasMore,
    nextCursor,
    loadMore,
    error,
    refresh,
    isServerMode,
  } = useAnyTableData<TData>({
    data: directData,
    api,
    columns: resolvedColumns,
    searchQuery: debouncedSearch,
    columnFilters: columnFilters.debouncedActiveFilters,
    sortBy,
    sortOrder,
    sorts,
    page: activePage,
    pageSize: activePageSize,
    paginationEnabled: isInfiniteScroll ? false : paginationEnabled,
    manualLoading,
    infiniteScroll: isInfiniteScroll,
    infinitePageSize,
    rowKeyResolver,
    onLoadMoreSuccess:
      typeof infiniteScrollConfig === "object" && infiniteScrollConfig !== null
        ? infiniteScrollConfig.onLoadMore
        : undefined,
    treeDataEnabled: isTreeDataEnabled,
    treeChildrenKey,
  });

  const tree = useAnyTableTree<TData>({
    config: treeDataConfig,
    rows,
    rowKeyResolver,
  });

  const grouping = useAnyTableGrouping<TData>({
    groupBy: groupByConfig,
    rows: tree.enabled ? tree.flatVisibleRows : rows,
  });

  const savedViews = useAnyTableSavedViews({
    config: savedViewsConfig,
    fallbackStorageKey: sharedStorageKey,
  });

  const columnResizing = useAnyTableColumnResizing<TData>({
    columns: columnOrder.orderedColumns,
    rows,
    config: resizableColumnsConfig,
    fallbackStorageKey: sharedStorageKey,
  });

  const expandable = useAnyTableExpand<TData>({
    config: expandableConfig,
    rows,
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
  } = useAnyTablePagination({
    config: pagination,
    totalRecords,
    onPageChange: (newPage, newPageSize) => {
      setActivePage(newPage);
      setActivePageSize(newPageSize);
    },
  });

  // 7. Selection Hook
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

  // 8. Export Function
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const exportData = useCallback(
    async (
      format: ExportFormat = "csv",
      filename?: string,
      scopeOverride?: ExportScope
    ): Promise<void> => {
      const exportConfig = typeof exportable === "object" ? exportable : {};
      const defaultFilename =
        exportConfig.filename || filename || "table-export";

      const runExport = (targetRows: TData[], fname: string) => {
        if (format === "json") {
          exportToJson(targetRows, fname);
        } else if (format === "excel") {
          exportToExcel(targetRows, columnVisibility.visibleColumns, fname);
        } else {
          exportToCsv(targetRows, columnVisibility.visibleColumns, fname);
        }
      };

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
            sorts,
            filters: columnFilters.debouncedActiveFilters,
            params: api?.params,
            currentPageRows: rows,
            selectedRows,
            selectedKeys: Array.from(selectedKeys),
            totalRecords,
            columns: columnVisibility.visibleColumns,
            defaultExport: (customRows, customName) => {
              const fname = customName || defaultFilename;
              runExport(customRows, fname);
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
        runExport(selectedRows, defaultFilename);
        return;
      }

      if (effectiveScope === "current-page") {
        runExport(rows, defaultFilename);
        return;
      }

      // effectiveScope is "all"
      if (!isServerMode) {
        const targetRows =
          allFilteredRows && allFilteredRows.length > 0 ? allFilteredRows : rows;
        runExport(targetRows, defaultFilename);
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
            const sortsKey = paramNames.sortsParam || "sorts";
            const filtersKey = paramNames.filtersParam || "filters";
            const hasFilters = Object.keys(columnFilters.debouncedActiveFilters).length > 0;

            const fetchParams: ApiFetcherParams = {
              [pageKey]: 1,
              [pageSizeKey]: totalRecords || 999999,
              page: 1,
              pageSize: totalRecords || 999999,
              ...(searchQuery ? { [searchKey]: searchQuery, search: searchQuery, q: searchQuery } : {}),
              ...(sortBy ? { [sortByKey]: sortBy, sortBy } : {}),
              ...(sortOrder ? { [sortOrderKey]: sortOrder, sortOrder } : {}),
              ...(sorts.length > 0 ? { [sortsKey]: sorts, sorts } : {}),
              ...(hasFilters ? { [filtersKey]: columnFilters.debouncedActiveFilters, filters: columnFilters.debouncedActiveFilters } : {}),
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
            const sortsKey = paramNames.sortsParam || "sorts";
            const filtersKey = paramNames.filtersParam || "filters";
            const hasFilters = Object.keys(columnFilters.debouncedActiveFilters).length > 0;

            const fetchParams: ApiFetcherParams = {
              [pageKey]: 1,
              [pageSizeKey]: totalRecords || 999999,
              page: 1,
              pageSize: totalRecords || 999999,
              ...(searchQuery ? { [searchKey]: searchQuery, search: searchQuery, q: searchQuery } : {}),
              ...(sortBy ? { [sortByKey]: sortBy, sortBy } : {}),
              ...(sortOrder ? { [sortOrderKey]: sortOrder, sortOrder } : {}),
              ...(sorts.length > 0 ? { [sortsKey]: sorts, sorts } : {}),
              ...(hasFilters ? { [filtersKey]: columnFilters.debouncedActiveFilters, filters: columnFilters.debouncedActiveFilters } : {}),
              ...(api.params || {}),
              all: true,
            };
            const rawResult = await api.fetcher(fetchParams);
            const normalized = normalizeApiResponse<TData>(rawResult, api, fetchParams);
            rowsToExport = normalized.data;
          }

          runExport(rowsToExport, defaultFilename);
        } finally {
          setIsExporting(false);
        }
        return;
      }

      // Server mode fallback if neither fetchAllRows nor onExport provided
      console.warn(
        "AnyTable: Exporting current page only. For server-side pagination, configure 'exportable.fetchAllRows' or 'exportable.onExport' to fetch all filtered records."
      );
      runExport(rows, defaultFilename);
    },
    [
      exportable,
      isServerMode,
      searchQuery,
      sortBy,
      sortOrder,
      sorts,
      columnFilters.debouncedActiveFilters,
      columnVisibility.visibleColumns,
      api,
      rows,
      allFilteredRows,
      selectedRows,
      selectedKeys,
      totalRecords,
      resolvedColumns,
    ]
  );

  const resetAll = useCallback(() => {
    resetPagination();
    clearSearch();
    resetSorting();
    clearSelection();
    columnFilters.clearColumnFilters();
    expandable.collapseAllRows();
  }, [resetPagination, clearSearch, resetSorting, clearSelection, columnFilters, expandable]);

  return {
    rows,
    columns: columnVisibility.visibleColumns,
    allColumns: resolvedColumns,
    totalRecords,
    loading,
    error,
    isServerMode,
    isExporting,
    refresh,
    reset: resetAll,
    search: {
      enabled: isSearchEnabled,
      query: searchQuery,
      isDebouncing,
      setSearch,
      clearSearch,
      placeholder: searchConfig.placeholder,
    },
    sorting: {
      enabled: isSortingEnabled,
      multiEnabled: isMultiSortEnabled,
      sortBy,
      sortOrder,
      sorts,
      toggleSort,
      setSorting,
      setMultiSorting,
      resetSorting,
    },
    pagination: {
      enabled: isPaginationEnabled,
      page,
      pageSize,
      totalPages,
      pageSizeOptions,
      setPage,
      setPageSize,
      resetPagination,
      getPageWindow,
    },
    selection: {
      selectedKeys,
      selectedRows,
      toggleSelectRow: onToggleSelectRow,
      toggleSelectAll: handleToggleSelectAll,
      clearSelection,
      allSelected,
      isIndeterminate,
    },
    columnVisibility,
    columnFilters,
    columnOrder,
    columnResizing,
    grouping,
    savedViews,
    tree,
    infiniteScroll: {
      enabled: isInfiniteScroll,
      hasMore,
      isLoadingMore,
      nextCursor,
      loadMore,
    },
    expandable,
    exportData,
    printData: (title?: string) =>
      printTableData(
        isServerMode ? rows : allFilteredRows,
        columnVisibility.visibleColumns,
        { title }
      ),
  };
}
