import { useState, useMemo, useCallback, useRef, useEffect } from "react";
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
  CellEditParams,
  UndoRedoConfig,
  ResponsiveMode,
  ResponsiveConfig,
  TableFeaturePreset,
  TableFeaturesConfig,
} from "../types/table.types";
import { ColumnDef } from "../types/column.types";
import { ApiConfig, ApiFetcherParams } from "../types/api.types";
import { normalizeApiResponse } from "../adapters/apiAdapter";
import { resolveColumns } from "../columns/columnResolver";
import { useAnyTableConfig } from "../config/configContext";
import { useResolvedTableFeatures } from "../config/featurePresets";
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
import { useAnyTableEditHistory } from "./useAnyTableEditHistory";
import { useAnyTableResponsive } from "./useAnyTableResponsive";
import { exportToCsv, exportToExcel, exportToJson, printTableData } from "../export/exportEngine";
import { getNestedValue } from "../adapters/objectUtils";

export interface UseAnyTableOptions<TData = any> {
  data?: TData[];
  api?: ApiConfig<TData>;
  columns?: (ColumnDef<TData> | (keyof TData & string))[];
  autoColumns?: boolean;
  rowKey?: RowKeyResolver<TData>;
  featurePreset?: TableFeaturePreset;
  features?: boolean | TableFeaturesConfig<TData>;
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
  onCellEdit?: (params: CellEditParams<TData>) => Promise<void | boolean> | void | boolean;
  undoRedo?: boolean | UndoRedoConfig;
  responsiveMode?: ResponsiveMode | ResponsiveConfig<TData>;
}

export function useAnyTable<TData = any>(options: UseAnyTableOptions<TData> = {}) {
  const globalConfig = useAnyTableConfig();
  const resolvedFeatures = useResolvedTableFeatures<TData>(
    {
      featurePreset: options.featurePreset,
      features: options.features,
      autoColumns: options.autoColumns,
      search: options.search,
      sorting: options.sorting,
      pagination: options.pagination,
      exportable: options.exportable,
      columnVisibility: options.columnVisibility,
      columnFilters: options.columnFilters,
      reorderableColumns: options.reorderableColumns,
      resizableColumns: options.resizableColumns,
      responsiveMode: options.responsiveMode,
      groupBy: options.groupBy,
      savedViews: options.savedViews,
      infiniteScroll: options.infiniteScroll,
      treeData: options.treeData,
      expandable: options.expandable,
      onCellEdit: options.onCellEdit,
      undoRedo: options.undoRedo,
    },
    globalConfig
  );

  const {
    data: directData,
    api,
    columns: rawColumns,
    rowKey,
    manualLoading,
    onSelectionChange,
    onCellEdit,
  } = options;

  const {
    autoColumns,
    search,
    sorting,
    pagination,
    exportable,
    columnVisibility: columnVisibilityConfig,
    columnFilters: columnFiltersConfig,
    reorderableColumns: reorderableColumnsConfig,
    resizableColumns: resizableColumnsConfig,
    responsiveMode: responsiveModeConfig,
    groupBy: groupByConfig,
    savedViews: savedViewsConfig,
    infiniteScroll: infiniteScrollConfig,
    treeData: treeDataConfig,
    expandable: expandableConfig,
    inlineEditingEnabled,
    undoRedo: undoRedoConfig,
  } = resolvedFeatures;

  const effectiveOnCellEdit = inlineEditingEnabled ? onCellEdit : undefined;

  // 1. Resolve Columns
  const resolvedColumns = useMemo(() => {
    return resolveColumns({
      data: directData,
      columns: rawColumns,
      autoColumns,
    });
  }, [directData, rawColumns, autoColumns]);

  const sharedStorageKey = useMemo(() => {
    if (typeof columnVisibilityConfig === "object" && columnVisibilityConfig !== null && columnVisibilityConfig.storageKey) {
      return columnVisibilityConfig.storageKey;
    }
    if (typeof reorderableColumnsConfig === "object" && reorderableColumnsConfig !== null && reorderableColumnsConfig.storageKey) {
      return reorderableColumnsConfig.storageKey;
    }
    if (typeof resizableColumnsConfig === "object" && resizableColumnsConfig !== null && resizableColumnsConfig.storageKey) {
      return resizableColumnsConfig.storageKey;
    }
    if (typeof savedViewsConfig === "object" && savedViewsConfig !== null && savedViewsConfig.storageKey) {
      return savedViewsConfig.storageKey;
    }
    return undefined;
  }, [columnVisibilityConfig, reorderableColumnsConfig, resizableColumnsConfig, savedViewsConfig]);

  const columnOrder = useAnyTableColumnOrder<TData>({
    columns: resolvedColumns,
    config: reorderableColumnsConfig,
    fallbackStorageKey: sharedStorageKey,
  });

  const columnVisibility = useAnyTableColumnVisibility<TData>({
    columns: columnOrder.orderedColumns,
    config: columnVisibilityConfig,
    fallbackStorageKey: sharedStorageKey,
  });

  const columnFilters = useAnyTableColumnFilters({
    config: columnFiltersConfig,
  });

  const responsive = useAnyTableResponsive<TData>({
    config: responsiveModeConfig,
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
    sortingConfig,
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

  const resolvedPaginationConfig = useMemo(() => {
    if (isInfiniteScroll) return false;
    return pagination;
  }, [isInfiniteScroll, pagination]);

  const paginationObjConfig =
    typeof resolvedPaginationConfig === "object" && resolvedPaginationConfig !== null
      ? resolvedPaginationConfig
      : undefined;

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
    searchConfig,
    sortingConfig,
    columnFilters: columnFilters.debouncedActiveFilters,
    columnFiltersMode: columnFilters.mode,
    sortBy,
    sortOrder,
    sorts,
    page: activePage,
    pageSize: activePageSize,
    paginationEnabled: isInfiniteScroll ? false : paginationEnabled,
    paginationConfig: paginationObjConfig,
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

  const activeRows = tree.enabled ? tree.flatVisibleRows : rows;

  const grouping = useAnyTableGrouping<TData>({
    groupBy: groupByConfig,
    rows: activeRows,
  });

  const savedViews = useAnyTableSavedViews({
    config: savedViewsConfig,
    fallbackStorageKey: sharedStorageKey,
  });

  const columnResizing = useAnyTableColumnResizing<TData>({
    columns: columnOrder.orderedColumns,
    rows: activeRows,
    config: resizableColumnsConfig,
    fallbackStorageKey: sharedStorageKey,
  });

  const expandable = useAnyTableExpand<TData>({
    config: expandableConfig,
    rows,
    rowKeyResolver,
  });

  const editHistory = useAnyTableEditHistory<TData>({
    rows: activeRows,
    onCellEdit: effectiveOnCellEdit,
    config: undoRedoConfig,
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
    () => JSON.stringify(columnFilters.debouncedActiveFilters),
    [columnFilters.debouncedActiveFilters]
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

  // Saved views apply & snapshot helpers (matching AnyTable.tsx)
  const applyView = useCallback(
    (viewId: string | null) => {
      const target = savedViews.resolveView(viewId);
      if (!target) {
        clearSearch();
        columnFilters.clearColumnFilters();
        resetSorting();
        columnVisibility.resetColumnVisibility();
        columnOrder.resetColumnOrder();
        grouping.setGroupBy(null);
        return;
      }
      const st = target.state;
      setSearch(st.search ?? "");
      columnFilters.setAllColumnFilters(st.filters ?? {});
      if (st.sorts) {
        setMultiSorting(st.sorts);
      } else {
        resetSorting();
      }
      if (st.hiddenColumns) {
        columnVisibility.setHiddenColumns(st.hiddenColumns);
      }
      if (st.columnOrder && st.columnOrder.length > 0) {
        columnOrder.setColumnOrder(st.columnOrder);
      }
      if (st.groupBy !== undefined) {
        grouping.setGroupBy(st.groupBy);
      }
    },
    [savedViews, clearSearch, columnFilters, resetSorting, columnVisibility, columnOrder, grouping, setSearch, setMultiSorting]
  );

  const saveCurrentView = useCallback(
    (name: string) => {
      return savedViews.saveView(name, {
        search: searchQuery,
        filters: columnFilters.debouncedActiveFilters,
        sorts,
        hiddenColumns: columnVisibility.hiddenColumnKeys,
        columnOrder: columnOrder.columnOrder,
        columnWidths: columnResizing.columnWidths,
        groupBy: grouping.groupByKey,
      });
    },
    [
      savedViews,
      searchQuery,
      columnFilters.debouncedActiveFilters,
      sorts,
      columnVisibility.hiddenColumnKeys,
      columnOrder.columnOrder,
      columnResizing.columnWidths,
      grouping.groupByKey,
    ]
  );

  const appliedDefaultViewRef = useRef(false);
  useEffect(() => {
    if (appliedDefaultViewRef.current) return;
    if (savedViews.enabled && savedViews.defaultViewId) {
      appliedDefaultViewRef.current = true;
      applyView(savedViews.defaultViewId);
    }
  }, [savedViews.enabled, savedViews.defaultViewId, applyView]);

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
    rows: activeRows,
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
          const paramNames = api?.paramNames || {};
          const pageKey = paramNames.pageParam || paginationObjConfig?.pageParam || "page";
          const pageSizeKey = paramNames.pageSizeParam || paginationObjConfig?.pageSizeParam || "limit";
          const searchKey = paramNames.searchParam || searchConfig.param || "q";
          const sortByKey = paramNames.sortByParam || sortingConfig.sortByParam || "sortBy";
          const sortOrderKey = paramNames.sortOrderParam || sortingConfig.sortOrderParam || "sortOrder";
          const sortsKey = paramNames.sortsParam || sortingConfig.sortsParam || "sorts";
          const filtersKey = paramNames.filtersParam || "filters";
          const hasFilters =
            columnFilters.mode !== "client" &&
            Object.keys(columnFilters.debouncedActiveFilters).length > 0;
          const sendSearch = searchConfig.mode !== "client" && Boolean(searchQuery);
          const sendSort = sortingConfig.mode !== "client";

          const fetchParams: ApiFetcherParams = {
            [pageKey]: 1,
            [pageSizeKey]: totalRecords || 999999,
            page: 1,
            pageSize: totalRecords || 999999,
            ...(sendSearch ? { [searchKey]: searchQuery, search: searchQuery, q: searchQuery } : {}),
            ...(sendSort && sortBy ? { [sortByKey]: sortBy, sortBy } : {}),
            ...(sendSort && sortOrder ? { [sortOrderKey]: sortOrder, sortOrder } : {}),
            ...(sendSort && sorts.length > 0 ? { [sortsKey]: sorts, sorts } : {}),
            ...(hasFilters ? { [filtersKey]: columnFilters.debouncedActiveFilters, filters: columnFilters.debouncedActiveFilters } : {}),
            ...(api?.params || {}),
            all: true,
          };

          let rowsToExport: TData[] = [];
          if (typeof exportConfig.fetchAllRows === "function") {
            rowsToExport = await exportConfig.fetchAllRows(fetchParams);
          } else if (exportConfig.fetchAllRows === true && api?.fetcher) {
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
      searchConfig.param,
      searchConfig.mode,
      sortBy,
      sortOrder,
      sorts,
      sortingConfig.sortByParam,
      sortingConfig.sortOrderParam,
      sortingConfig.sortsParam,
      sortingConfig.mode,
      columnFilters.debouncedActiveFilters,
      columnFilters.mode,
      paginationObjConfig?.pageParam,
      paginationObjConfig?.pageSizeParam,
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
    savedViews: {
      ...savedViews,
      applyView,
      saveCurrentView,
    },
    tree,
    editHistory,
    responsive,
    infiniteScroll: {
      enabled: isInfiniteScroll,
      hasMore,
      isLoadingMore,
      nextCursor,
      loadMore,
    },
    expandable,
    features: resolvedFeatures,
    exportData,
    printData: (title?: string) =>
      printTableData(
        isServerMode ? rows : allFilteredRows,
        columnVisibility.visibleColumns,
        { title }
      ),
  };
}
