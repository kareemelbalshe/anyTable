import React, { useState, useMemo, useCallback, useRef, useEffect } from "react";
import {
  AnyTableProps,
  TableState,
  TableInstance,
  ExportScope,
  ExportFormat,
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
import { useAnyTableColumnOrder } from "../hooks/useAnyTableColumnOrder";
import { useAnyTableColumnResizing } from "../hooks/useAnyTableColumnResizing";
import { useAnyTableResponsive } from "../hooks/useAnyTableResponsive";
import { useAnyTableGrouping } from "../hooks/useAnyTableGrouping";
import { useAnyTableSavedViews } from "../hooks/useAnyTableSavedViews";
import { useAnyTableTree } from "../hooks/useAnyTableTree";
import { useAnyTableEditHistory } from "../hooks/useAnyTableEditHistory";
import { useAnyTableExpand } from "../hooks/useAnyTableExpand";
import { AnyTableThemeProvider, useAnyTableTheme } from "../theme/themeContext";
import { useAnyTableConfig } from "../config/configContext";
import { useResolvedTableFeatures } from "../config/featurePresets";
import { TableToolbar } from "./TableToolbar";
import { TableHeader } from "./TableHeader";
import { TableBody } from "./TableBody";
import { TablePagination } from "./TablePagination";
import { TableSkeleton } from "./TableSkeleton";
import { TableEmptyState } from "./TableEmptyState";
import { TableErrorState } from "./TableErrorState";
import { TableBulkBar } from "./TableBulkBar";
import { TableFooter } from "./TableFooter";
import { TableCardList } from "./TableCardList";
import { TableSavedViewsBar } from "./TableSavedViewsBar";
import { getNestedValue } from "../adapters/objectUtils";
import { resolveMessages } from "../i18n";
import {
  exportToCsv,
  exportToExcel,
  exportToJson,
  printTableData,
} from "../export/exportEngine";

export function AnyTableInner<TData = any>(props: AnyTableProps<TData>) {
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
    tableRef,

    // Internationalization & callbacks
    onCellEdit,
    bulkActions,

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

  // Resolved feature configuration (preset -> global features -> local preset -> local features -> direct props)
  const {
    showToolbar,
    showHeader,
    autoColumns,
    search,
    sorting,
    pagination,
    virtualized,
    selectable,
    actionsEnabled,
    exportable,
    resizableColumns,
    reorderableColumns,
    responsiveMode,
    columnVisibility,
    columnFilters,
    expandable,
    inlineEditingEnabled,
    bulkActionsEnabled,
    showSummary,
    groupBy,
    savedViews,
    infiniteScroll,
    treeData,
    keyboardNavigation,
    printable,
    undoRedo,
  } = resolvedFeatures;

  const effectiveOnCellEdit = inlineEditingEnabled ? onCellEdit : undefined;
  const effectiveBulkActions = selectable && bulkActionsEnabled ? bulkActions : undefined;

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

  const sharedStorageKey = useMemo(() => {
    if (typeof columnVisibility === "object" && columnVisibility !== null && columnVisibility.storageKey) {
      return columnVisibility.storageKey;
    }
    if (typeof reorderableColumns === "object" && reorderableColumns !== null && reorderableColumns.storageKey) {
      return reorderableColumns.storageKey;
    }
    if (typeof resizableColumns === "object" && resizableColumns !== null && resizableColumns.storageKey) {
      return resizableColumns.storageKey;
    }
    if (typeof savedViews === "object" && savedViews !== null && savedViews.storageKey) {
      return savedViews.storageKey;
    }
    return undefined;
  }, [columnVisibility, reorderableColumns, resizableColumns, savedViews]);

  // 2b. Column Order, Visibility & Filters Hooks
  const {
    enabled: isColumnReorderingEnabled,
    columnOrder,
    orderedColumns,
    moveColumn,
    setColumnOrder,
    resetColumnOrder,
    isModified: isColumnOrderModified,
  } = useAnyTableColumnOrder<TData>({
    columns: resolvedColumns,
    config: reorderableColumns,
    fallbackStorageKey: sharedStorageKey,
  });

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
    columns: orderedColumns,
    config: columnVisibility,
    fallbackStorageKey: sharedStorageKey,
  });

  const {
    enabled: isColumnFiltersEnabled,
    mode: columnFiltersMode,
    showClearAll: showClearFilters,
    filters: columnFilterValues,
    debouncedActiveFilters,
    activeFilterCount,
    isFilterRowOpen,
    toggleFilterRow,
    setColumnFilter,
    setAllColumnFilters,
    clearColumnFilters,
  } = useAnyTableColumnFilters({
    config: columnFilters,
  });

  const {
    isCardView,
    renderCard,
  } = useAnyTableResponsive<TData>({
    config: responsiveMode,
  });

  const tableElRef = useRef<HTMLTableElement | null>(null);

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

  // 6. Build Actions (Combining explicit actions and legacy Wasel actions)
  const resolvedActions = useMemo(() => {
    if (!actionsEnabled) return [];
    return resolveTableActions<TData>({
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
    });
  }, [
    actionsEnabled,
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
  ]);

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

  const isInfiniteScroll = useMemo(() => {
    if (typeof infiniteScroll === "object" && infiniteScroll !== null) {
      return infiniteScroll.enabled !== false;
    }
    if (infiniteScroll === true) return true;
    return typeof pagination === "object" && pagination !== null && pagination.mode === "infinite";
  }, [infiniteScroll, pagination]);

  const infiniteScrollConfig = useMemo(() => {
    if (typeof infiniteScroll === "object" && infiniteScroll !== null) return infiniteScroll;
    return {};
  }, [infiniteScroll]);

  const infiniteThreshold = infiniteScrollConfig.threshold ?? 150;
  const infiniteMaxHeight = infiniteScrollConfig.maxHeight ?? 560;
  const infinitePageSize = infiniteScrollConfig.pageSize;

  const isTreeDataEnabled =
    typeof treeData === "object" && treeData !== null
      ? treeData.enabled !== false
      : Boolean(treeData);

  const treeChildrenKey =
    typeof treeData === "object" && treeData !== null && treeData.childrenKey
      ? String(treeData.childrenKey)
      : "children";

  const resolvedPaginationConfig = useMemo(() => {
    if (isInfiniteScroll) {
      return false;
    }
    return pagination;
  }, [isInfiniteScroll, pagination]);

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
    isLoadingMore,
    hasMore,
    nextCursor,
    loadMore,
    error,
    refresh,
    isServerMode,
  } = useAnyTableData<TData>({
    data: resolvedData,
    api,
    columns: resolvedColumns,
    searchQuery: debouncedSearch,
    searchConfig,
    sortingConfig,
    columnFilters: debouncedActiveFilters,
    columnFiltersMode,
    sortBy,
    sortOrder,
    sorts,
    page: activePage,
    pageSize: activePageSize,
    paginationEnabled,
    paginationConfig:
      typeof resolvedPaginationConfig === "object" && resolvedPaginationConfig !== null
        ? resolvedPaginationConfig
        : undefined,
    manualLoading,
    infiniteScroll: isInfiniteScroll,
    infinitePageSize,
    rowKeyResolver,
    onLoadMoreSuccess: infiniteScrollConfig.onLoadMore,
    treeDataEnabled: isTreeDataEnabled,
    treeChildrenKey,
  });

  // 7a. Hierarchical Tree Data Hook
  const {
    enabled: hasTreeData,
    indentSize: treeIndentSize,
    expandedKeyList: treeExpandedKeys,
    renderItems: treeRenderItems,
    flatVisibleRows: treeFlatVisibleRows,
    toggleTreeNode,
    expandAllTreeRows,
    collapseAllTreeRows,
  } = useAnyTableTree<TData>({
    config: treeData,
    rows,
    rowKeyResolver,
  });

  // 7b. Row Grouping + Per-Group Subtotals Hook
  const {
    enabled: isGroupingEnabled,
    groupByKey,
    groupConfig,
    collapsedGroupKeys,
    renderItems: groupedRenderItems,
    setGroupBy,
    toggleGroup,
    expandAllGroups,
    collapseAllGroups,
  } = useAnyTableGrouping<TData>({
    groupBy,
    rows: hasTreeData ? treeFlatVisibleRows : rows,
    uncategorizedLabel: resolvedMessages.uncategorized,
  });

  // Unified items stream (GroupBy takes precedence when active, otherwise TreeData, otherwise flat rows)
  const unifiedRenderItems = isGroupingEnabled
    ? groupedRenderItems
    : hasTreeData
    ? treeRenderItems
    : null;

  // 3. Persistent Column Resizing & Auto-Fit Hook
  const {
    enabled: isColumnResizingEnabled,
    autoFitOnDoubleClick,
    columnWidths,
    setColumnWidth,
    autoFitColumn,
    resetColumnWidths,
    isModified: isColumnWidthsModified,
  } = useAnyTableColumnResizing<TData>({
    columns: orderedColumns,
    rows: hasTreeData ? treeFlatVisibleRows : rows,
    config: resizableColumns,
    fallbackStorageKey: sharedStorageKey,
  });

  // 3b. Saved Views / Presets Hook
  const {
    enabled: isSavedViewsEnabled,
    allowCreate: allowCreateViews,
    views: savedViewsList,
    activeViewId,
    resolveView,
    saveView,
    deleteView,
    defaultViewId,
  } = useAnyTableSavedViews({
    config: savedViews,
    fallbackStorageKey: sharedStorageKey,
  });

  const applyViewState = useCallback(
    (viewId: string | null) => {
      const target = resolveView(viewId);
      if (!target) {
        clearSearch();
        clearColumnFilters();
        resetSorting();
        resetColumnVisibility();
        resetColumnOrder();
        setGroupBy(null);
        return;
      }
      const st = target.state;
      setSearch(st.search ?? "");
      setAllColumnFilters(st.filters ?? {});
      if (st.sorts) {
        setMultiSorting(st.sorts);
      } else {
        resetSorting();
      }
      if (st.hiddenColumns) {
        setHiddenColumns(st.hiddenColumns);
      }
      if (st.columnOrder && st.columnOrder.length > 0) {
        setColumnOrder(st.columnOrder);
      }
      if (st.groupBy !== undefined) {
        setGroupBy(st.groupBy);
      }
    },
    [
      resolveView,
      clearSearch,
      clearColumnFilters,
      resetSorting,
      resetColumnVisibility,
      resetColumnOrder,
      setGroupBy,
      setSearch,
      setAllColumnFilters,
      setMultiSorting,
      setHiddenColumns,
      setColumnOrder,
    ]
  );

  const handleSaveCurrentView = useCallback(
    (name: string) => {
      return saveView(name, {
        search: searchQuery,
        filters: debouncedActiveFilters,
        sorts,
        hiddenColumns: hiddenColumnKeys,
        columnOrder,
        columnWidths,
        groupBy: groupByKey,
      });
    },
    [
      saveView,
      searchQuery,
      debouncedActiveFilters,
      sorts,
      hiddenColumnKeys,
      columnOrder,
      columnWidths,
      groupByKey,
    ]
  );

  const appliedDefaultViewRef = useRef(false);
  useEffect(() => {
    if (appliedDefaultViewRef.current) return;
    if (isSavedViewsEnabled && defaultViewId) {
      appliedDefaultViewRef.current = true;
      applyViewState(defaultViewId);
    }
  }, [isSavedViewsEnabled, defaultViewId, applyViewState]);

  const handleAutoFitColumn = useCallback(
    (key: string, tableEl?: HTMLTableElement | null) => {
      autoFitColumn(key, tableEl ?? tableElRef.current);
    },
    [autoFitColumn]
  );

  const isLayoutModified = isColumnOrderModified || isColumnWidthsModified;
  const handleResetLayout = useCallback(() => {
    resetColumnVisibility();
    resetColumnOrder();
    resetColumnWidths();
  }, [resetColumnVisibility, resetColumnOrder, resetColumnWidths]);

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

  // 8. Virtualization Hook (handles flat rows, grouped render items, tree items, & expanded rows!)
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const totalVirtualCount = unifiedRenderItems ? unifiedRenderItems.length : rows.length;
  const baseVirtualRowHeight =
    typeof virtualized === "object" && virtualized !== null ? virtualized.rowHeight ?? 48 : 48;
  const expandedExtraHeight =
    typeof virtualized === "object" && virtualized !== null
      ? virtualized.expandedRowHeight ?? 220
      : 220;
  const hasCustomEstimator =
    typeof virtualized === "object" &&
    virtualized !== null &&
    typeof virtualized.estimateRowHeight === "function";
  const expandedHeightVersion = hasExpandable ? expandedKeyList.join(",") : "";

  const dynamicEstimateRowHeight = useMemo(() => {
    if (hasCustomEstimator || !hasExpandable || expandedKeys.size === 0) {
      return undefined;
    }
    return (index: number) => {
      if (unifiedRenderItems) {
        const item = unifiedRenderItems[index];
        if (!item || item.kind !== "row") return baseVirtualRowHeight;
        const rk = rowKeyResolver(item.row, item.dataIndex);
        return expandedKeys.has(rk)
          ? baseVirtualRowHeight + expandedExtraHeight
          : baseVirtualRowHeight;
      }
      const row = rows[index];
      if (!row) return baseVirtualRowHeight;
      const rk = rowKeyResolver(row, index);
      return expandedKeys.has(rk)
        ? baseVirtualRowHeight + expandedExtraHeight
        : baseVirtualRowHeight;
    };
  }, [
    hasCustomEstimator,
    hasExpandable,
    expandedKeys,
    unifiedRenderItems,
    rows,
    rowKeyResolver,
    baseVirtualRowHeight,
    expandedExtraHeight,
  ]);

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
    totalCount: totalVirtualCount,
    scrollContainerRef,
    onReachEnd: isInfiniteScroll ? loadMore : undefined,
    reachEndThreshold: infiniteThreshold,
    estimateRowHeight: dynamicEstimateRowHeight,
    heightVersion: expandedHeightVersion,
  });

  // Non-virtualized Infinite Scroll listener
  const loadMoreRef = useRef(loadMore);
  loadMoreRef.current = loadMore;
  useEffect(() => {
    if (!isInfiniteScroll || isVirtualized) return;
    const el = scrollContainerRef.current;
    if (!el) return;

    const handleScroll = () => {
      if (
        el.scrollHeight > 0 &&
        el.scrollHeight - (el.scrollTop + el.clientHeight) <= infiniteThreshold
      ) {
        loadMoreRef.current();
      }
    };

    el.addEventListener("scroll", handleScroll, { passive: true });
    return () => el.removeEventListener("scroll", handleScroll);
  }, [isInfiniteScroll, isVirtualized, infiniteThreshold]);

  const displayItems = useMemo(() => {
    if (!unifiedRenderItems) return null;
    if (!isVirtualized) return unifiedRenderItems;
    return virtualSliceRows(unifiedRenderItems);
  }, [unifiedRenderItems, isVirtualized, virtualSliceRows]);

  const displayRows = useMemo(() => {
    if (unifiedRenderItems) {
      return hasTreeData ? treeFlatVisibleRows : rows;
    }
    if (!isVirtualized) return rows;
    return virtualSliceRows(rows);
  }, [unifiedRenderItems, hasTreeData, treeFlatVisibleRows, rows, isVirtualized, virtualSliceRows]);

  const activeSelectionRows = hasTreeData ? treeFlatVisibleRows : rows;

  // Stable derived references so virtual scroll frames do NOT defeat React.memo on Footer / BulkBar / Pagination
  const summaryRows = useMemo(
    () => (isServerMode ? rows : hasTreeData ? treeFlatVisibleRows : allFilteredRows),
    [isServerMode, rows, hasTreeData, treeFlatVisibleRows, allFilteredRows]
  );
  const pageWindow = useMemo(() => getPageWindow(5), [getPageWindow]);

  // 8b. Inline Edit History (Undo / Redo + Cell Flash Highlight)
  const {
    enabled: isUndoRedoEnabled,
    showToolbarButtons: showUndoRedoButtons,
    optimisticEdits: editOptimisticEdits,
    highlightedCells,
    canUndo,
    canRedo,
    editHistoryLength,
    commitEdit: handleCommitCellEdit,
    undoEdit,
    redoEdit,
    clearEditHistory,
  } = useAnyTableEditHistory<TData>({
    rows: activeSelectionRows,
    onCellEdit: effectiveOnCellEdit,
    config: undoRedo,
  });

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
    rows: activeSelectionRows,
    rowKeyResolver,
    onSelectionChange,
  });

  const selectedKeysArray = useMemo(() => Array.from(selectedKeys), [selectedKeys]);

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

  // 11. Native Export & Print Handler (shared Server fetchAllRows logic)
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const buildAllRowsFetchParams = useCallback((): ApiFetcherParams => {
    const paramNames = api?.paramNames || {};
    const pageKey = paramNames.pageParam || paginationConfig.pageParam || "page";
    const pageSizeKey = paramNames.pageSizeParam || paginationConfig.pageSizeParam || "limit";
    const searchKey = paramNames.searchParam || searchConfig.param || "q";
    const sortByKey = paramNames.sortByParam || sortingConfig.sortByParam || "sortBy";
    const sortOrderKey = paramNames.sortOrderParam || sortingConfig.sortOrderParam || "sortOrder";
    const sortsKey = paramNames.sortsParam || sortingConfig.sortsParam || "sorts";
    const filtersKey = paramNames.filtersParam || "filters";
    const hasFilters =
      columnFiltersMode !== "client" && Object.keys(debouncedActiveFilters).length > 0;
    const sendSearch = searchConfig.mode !== "client" && Boolean(searchQuery);
    const sendSort = sortingConfig.mode !== "client";

    return {
      [pageKey]: 1,
      [pageSizeKey]: totalRecords || 999999,
      page: 1,
      pageSize: totalRecords || 999999,
      ...(sendSearch ? { [searchKey]: searchQuery, search: searchQuery, q: searchQuery } : {}),
      ...(sendSort && sortBy ? { [sortByKey]: sortBy, sortBy } : {}),
      ...(sendSort && sortOrder ? { [sortOrderKey]: sortOrder, sortOrder } : {}),
      ...(sendSort && sorts.length > 0 ? { [sortsKey]: sorts, sorts } : {}),
      ...(hasFilters ? { [filtersKey]: debouncedActiveFilters, filters: debouncedActiveFilters } : {}),
      ...(api?.params || {}),
      all: true,
    };
  }, [
    api,
    totalRecords,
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
    columnFiltersMode,
    paginationConfig.pageParam,
    paginationConfig.pageSizeParam,
    debouncedActiveFilters,
  ]);

  const executeFormatExport = useCallback(
    (format: ExportFormat, targetRows: TData[], filename: string) => {
      if (format === "json") {
        exportToJson(targetRows, filename);
      } else if (format === "excel") {
        exportToExcel(targetRows, visibleColumns, filename, {
          sheetName: typeof title === "string" ? title : "Sheet1",
          dir: resolvedDir,
        });
      } else {
        exportToCsv(targetRows, visibleColumns, filename);
      }
    },
    [visibleColumns, title, resolvedDir]
  );

  const resolveExportRows = useCallback(
    async (effectiveScope: ExportScope): Promise<TData[]> => {
      const exportConfig = typeof exportable === "object" ? exportable : {};

      if (effectiveScope === "selected" && selectedRows.length > 0) {
        return selectedRows;
      }
      if (effectiveScope === "current-page") {
        return rows;
      }
      if (!isServerMode) {
        return allFilteredRows && allFilteredRows.length > 0 ? allFilteredRows : rows;
      }

      if (exportConfig.fetchAllRows) {
        setIsExporting(true);
        try {
          const fetchParams = buildAllRowsFetchParams();
          if (typeof exportConfig.fetchAllRows === "function") {
            return await exportConfig.fetchAllRows(fetchParams);
          }
          if (exportConfig.fetchAllRows === true && api?.fetcher) {
            const rawResult = await api.fetcher(fetchParams);
            const normalized = normalizeApiResponse<TData>(rawResult, api, fetchParams);
            return normalized.data;
          }
        } finally {
          setIsExporting(false);
        }
      }

      console.warn(
        "AnyTable: Exporting current page only. For server-side pagination, configure 'exportable.fetchAllRows' or 'exportable.onExport' to fetch all filtered records."
      );
      return rows;
    },
    [exportable, selectedRows, rows, isServerMode, allFilteredRows, buildAllRowsFetchParams, api]
  );

  const handleExport = useCallback(
    async (
      format: ExportFormat = "csv",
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

      let effectiveScope: ExportScope = scopeOverride || exportConfig.scope || "auto";
      if (effectiveScope === "auto") {
        if (!isServerMode) {
          effectiveScope = "all";
        } else {
          effectiveScope =
            exportConfig.fetchAllRows || exportConfig.onExport ? "all" : "current-page";
        }
      }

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
            filters: debouncedActiveFilters,
            params: api?.params,
            currentPageRows: rows,
            selectedRows,
            selectedKeys: Array.from(selectedKeys),
            totalRecords,
            columns: visibleColumns,
            defaultExport: (customRows, customName) => {
              executeFormatExport(format, customRows, customName || defaultName);
            },
          };
          await exportConfig.onExport(format, exportContext);
        } finally {
          setIsExporting(false);
        }
        return;
      }

      const targetRows = await resolveExportRows(effectiveScope);
      executeFormatExport(format, targetRows, defaultName);
    },
    [
      exportable,
      title,
      isServerMode,
      searchQuery,
      sortBy,
      sortOrder,
      sorts,
      debouncedActiveFilters,
      api,
      rows,
      selectedRows,
      selectedKeys,
      totalRecords,
      visibleColumns,
      executeFormatExport,
      resolveExportRows,
    ]
  );

  const handlePrint = useCallback(
    async (scopeOverride?: ExportScope): Promise<void> => {
      const exportConfig = typeof exportable === "object" ? exportable : {};
      let effectiveScope: ExportScope = scopeOverride || exportConfig.scope || "auto";
      if (effectiveScope === "auto") {
        effectiveScope = !isServerMode || exportConfig.fetchAllRows ? "all" : "current-page";
      }
      const targetRows = await resolveExportRows(effectiveScope);
      printTableData(targetRows, visibleColumns, {
        title: typeof title === "string" ? title : "AnyTable Report",
        subtitle: typeof subtitle === "string" ? subtitle : "",
        dir: resolvedDir,
        locale,
        messages: resolvedMessages,
      });
    },
    [exportable, isServerMode, resolveExportRows, visibleColumns, title, subtitle, resolvedDir, locale, resolvedMessages]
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
    printData: handlePrint,
    undoEdit,
    redoEdit,
    clearEditHistory,
    isExporting,
    setColumnFilter,
    clearColumnFilters,
    toggleColumnVisibility,
    setHiddenColumns,
    resetColumnVisibility,
    toggleExpandRow,
    expandAllRows,
    collapseAllRows,
    setMultiSorting,
    setColumnOrder,
    moveColumn,
    resetColumnOrder,
    setColumnWidth,
    autoFitColumn: handleAutoFitColumn,
    resetColumnWidths,
    setGroupBy,
    toggleGroup,
    expandAllGroups,
    collapseAllGroups,
    applyView: applyViewState,
    saveCurrentView: handleSaveCurrentView,
    deleteView,
    loadMore,
    toggleTreeNode,
    expandAllTreeRows,
    collapseAllTreeRows,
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
      sorts,
      filters: debouncedActiveFilters,
      hiddenColumns: hiddenColumnKeys,
      columnOrder,
      columnWidths,
      groupBy: groupByKey,
      collapsedGroups: collapsedGroupKeys,
      activeViewId,
      savedViews: savedViewsList,
      hasMore,
      isLoadingMore,
      nextCursor,
      treeExpandedKeys,
      canUndo,
      canRedo,
      editHistoryLength,
      expandedRowKeys: expandedKeyList,
      isCardView,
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
    if (isVirtualized || isInfiniteScroll) {
      const h = isVirtualized ? virtualMaxHeight : infiniteMaxHeight;
      s.maxHeight = typeof h === "number" ? `${h}px` : h;
      s.overflowY = "auto";
      s.position = "relative";
    }
    return s;
  }, [theme.borderRadius, isVirtualized, isInfiniteScroll, virtualMaxHeight, infiniteMaxHeight]);

  const handleWrapperKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (!isUndoRedoEnabled) return;
      const targetTag = (e.target as HTMLElement)?.tagName;
      if (
        targetTag === "INPUT" ||
        targetTag === "TEXTAREA" ||
        targetTag === "SELECT" ||
        (e.target as HTMLElement)?.isContentEditable
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        if (e.shiftKey) {
          e.preventDefault();
          redoEdit();
        } else {
          e.preventDefault();
          undoEdit();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redoEdit();
      }
    },
    [isUndoRedoEnabled, undoEdit, redoEdit]
  );

  const ToolbarComponent = slots?.toolbar || TableToolbar;
  const SavedViewsComponent = slots?.savedViews || TableSavedViewsBar;
  const BulkBarComponent = slots?.bulkBar || TableBulkBar;
  const HeaderComponent = slots?.header || TableHeader;
  const FooterComponent = slots?.footer || TableFooter;
  const PaginationComponent = slots?.pagination || TablePagination;
  const EmptyStateComponent = slots?.emptyState || TableEmptyState;
  const ErrorStateComponent = slots?.errorState || TableErrorState;
  const LoadingStateComponent = slots?.loadingState || TableSkeleton;

  return (
    <div
      dir={resolvedDir}
      lang={locale}
      style={themeStyle}
      onKeyDown={handleWrapperKeyDown}
      className={`any-table-wrapper ${
        theme.classes?.container ||
        "w-full flex flex-col gap-4 font-sans text-gray-900 dark:text-gray-100"
      } ${className}`}
    >
      {/* Top Section Toolbar */}
      {showToolbar && (
        <ToolbarComponent
          displayTitle={displayTitle}
          subtitle={subtitle}
          isSearchEnabled={isSearchEnabled}
          searchQuery={searchQuery}
          setSearch={setSearch}
          clearSearch={clearSearch}
          isDebouncing={isDebouncing}
          searchPlaceholder={searchConfig.placeholder}
          searchSlot={slots?.search}
          headerActions={headerActions}
          add={add}
          linkAdd={linkAdd}
          addHandler={addHandler}
          messages={resolvedMessages}
          exportable={exportable}
          onExport={handleExport}
          isExporting={isExporting}
          printable={printable}
          onPrint={handlePrint}
          showUndoRedo={showUndoRedoButtons}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={undoEdit}
          onRedo={redoEdit}
          hasSelectedRows={selectedRows.length > 0}
          dir={resolvedDir}
          columnVisibilityEnabled={isColumnVisibilityEnabled}
          allColumns={visibilityAllColumns}
          hiddenColumnKeys={hiddenColumnKeys}
          onToggleColumnVisibility={toggleColumnVisibility}
          onResetColumnVisibility={resetColumnVisibility}
          allowResetColumns={allowResetColumns}
          isVisibilityModified={isVisibilityModified}
          isLayoutModified={isLayoutModified}
          onResetLayout={handleResetLayout}
          columnFiltersEnabled={isColumnFiltersEnabled}
          isFilterRowOpen={isFilterRowOpen}
          onToggleFilterRow={toggleFilterRow}
          activeFilterCount={activeFilterCount}
          onClearColumnFilters={clearColumnFilters}
          showClearFilters={showClearFilters}
          totalRecords={totalRecords}
          refresh={refresh}
        />
      )}

      {/* Saved Views / Presets Bar */}
      {isSavedViewsEnabled && (
        <SavedViewsComponent
          views={savedViewsList}
          activeViewId={activeViewId}
          allowCreate={allowCreateViews}
          onSelectView={applyViewState}
          onSaveView={handleSaveCurrentView}
          onDeleteView={deleteView}
          messages={resolvedMessages}
          dir={resolvedDir}
        />
      )}

      {/* Contextual Bulk Actions Bar */}
      {effectiveBulkActions && effectiveBulkActions.length > 0 && (
        <BulkBarComponent
          selectedRows={selectedRows}
          selectedKeys={selectedKeysArray}
          bulkActions={effectiveBulkActions}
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
            <ErrorStateComponent
              error={error}
              onRetry={refresh}
              messages={resolvedMessages}
            />
          )
        ) : isCardView ? (
          <TableCardList
            rows={displayRows}
            summaryRows={summaryRows}
            columns={visibleColumns}
            actions={resolvedActions}
            actionContext={actionContext}
            rowKeyResolver={rowKeyResolver}
            loading={loading}
            loadingComponent={loadingComponent}
            emptyComponent={emptyComponent}
            emptyTitle={emptyTitle}
            emptyDescription={emptyDescription}
            selectable={selectable}
            selectedKeys={selectedKeys}
            allSelected={allSelected}
            isIndeterminate={isIndeterminate}
            onToggleSelectRow={onToggleSelectRow}
            onToggleSelectAll={handleToggleSelectAll}
            onRowClick={onRowClick}
            rowClassName={rowClassName}
            isSortingEnabled={isSortingEnabled}
            sorts={sorts}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSort={isSortingEnabled ? toggleSort : undefined}
            onSetSorting={isSortingEnabled ? setSorting : undefined}
            showColumnFilters={isColumnFiltersEnabled && isFilterRowOpen}
            columnFilters={columnFilterValues}
            onColumnFilterChange={setColumnFilter}
            autoFilterOptionsByCol={autoFilterOptionsByCol}
            expandable={expandable}
            expandedKeys={expandedKeys}
            isRowExpandable={isRowExpandable}
            onToggleExpandRow={toggleExpandRow}
            onCellEdit={effectiveOnCellEdit ? handleCommitCellEdit : undefined}
            externalOptimisticEdits={editOptimisticEdits}
            highlightedCells={highlightedCells}
            renderItems={displayItems ?? undefined}
            groupConfig={groupConfig}
            onToggleGroup={toggleGroup}
            treeIndentSize={treeIndentSize}
            onToggleTreeNode={toggleTreeNode}
            showSummary={showSummary}
            renderCard={renderCard}
            dir={resolvedDir}
            messages={resolvedMessages}
          />
        ) : (
          <table
            ref={tableElRef}
            className={`${theme.classes?.table || "w-full border-collapse text-left rtl:text-right text-sm"} ${
              compact || theme.density === "compact" ? "text-xs" : ""
            } ${
              stickyHeader || isVirtualized ? "relative" : ""
            } ${tableClassName}`}
          >
            {showHeader && (
              <HeaderComponent
                columns={visibleColumns}
                hasActions={hasActions}
                actionsTitle={actionsTitle}
                actionsWidth={actionsWidth}
                sortBy={sortBy}
                sortOrder={sortOrder}
                sorts={sorts}
                multiSortEnabled={isMultiSortEnabled}
                onSort={isSortingEnabled ? toggleSort : undefined}
                hasExpandable={hasExpandable}
                selectable={selectable}
                allSelected={allSelected}
                isIndeterminate={isIndeterminate}
                onToggleSelectAll={handleToggleSelectAll}
                headerClassName={headerClassName}
                sticky={stickyHeader || isVirtualized || isInfiniteScroll}
                messages={resolvedMessages}
                dir={resolvedDir}
                resizableColumns={isColumnResizingEnabled}
                autoFitOnDoubleClick={autoFitOnDoubleClick}
                columnWidths={columnWidths}
                onResizeColumn={setColumnWidth}
                onAutoFitColumn={handleAutoFitColumn}
                reorderableColumns={isColumnReorderingEnabled}
                onMoveColumn={moveColumn}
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
                <LoadingStateComponent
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
                <EmptyStateComponent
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
                  onCellEdit={effectiveOnCellEdit ? handleCommitCellEdit : undefined}
                  externalOptimisticEdits={editOptimisticEdits}
                  highlightedCells={highlightedCells}
                  keyboardNavigation={keyboardNavigation}
                  renderItems={displayItems ?? undefined}
                  groupConfig={groupConfig}
                  onToggleGroup={toggleGroup}
                  treeIndentSize={treeIndentSize}
                  onToggleTreeNode={toggleTreeNode}
                />
                {showSummary && (
                  <FooterComponent
                    columns={visibleColumns}
                    rows={summaryRows}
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

      {/* Infinite Scroll Status / Fallback Load More Footer */}
      {isInfiniteScroll && rows.length > 0 && (
        <div
          data-testid="infinite-scroll-footer"
          className="w-full py-2.5 px-4 flex items-center justify-center gap-3 text-xs text-gray-500 dark:text-gray-400"
        >
          {isLoadingMore ? (
            <span className="inline-flex items-center gap-2 font-semibold text-primary">
              <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
              <span>{resolvedMessages.loadingMore}</span>
            </span>
          ) : hasMore ? (
            <button
              type="button"
              onClick={() => loadMore()}
              className="px-4 py-1.5 rounded-xl border border-primary/30 bg-primary/10 text-primary font-bold hover:bg-primary hover:text-white transition cursor-pointer"
            >
              {resolvedMessages.loadMore}
            </button>
          ) : (
            <span className="font-medium opacity-75">
              {resolvedMessages.allRecordsLoaded} ({rows.length})
            </span>
          )}
        </div>
      )}

      {/* Pagination Controls */}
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
          pageWindow={pageWindow}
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
