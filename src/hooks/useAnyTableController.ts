import React, { useImperativeHandle } from "react";
import {
  TableInstance,
  TableState,
  ExportScope,
  ExportFormat,
  TableSavedView,
} from "../types/table.types";
import { SortDirection, SortItem } from "../types/column.types";

export interface UseAnyTableControllerParams<TData = any> {
  tableRef?: React.Ref<TableInstance<TData>>;
  refresh: () => Promise<void>;
  resetPagination: () => void;
  resetSearch: () => void;
  resetSorting: () => void;
  setPage: (page: number) => void;
  setPageSize: (pageSize: number) => void;
  setSearch: (search: string) => void;
  setSorting: (sortBy: string | null, sortOrder: SortDirection) => void;
  selectedRows: TData[];
  clearSelection: () => void;
  getState: () => TableState<TData>;
  scrollToIndex?: (index: number, align?: "start" | "center" | "end" | "auto") => void;
  exportData?: (
    format?: ExportFormat,
    filename?: string,
    scope?: ExportScope
  ) => Promise<void>;
  printData?: (scope?: ExportScope) => Promise<void>;
  undoEdit?: () => Promise<boolean>;
  redoEdit?: () => Promise<boolean>;
  clearEditHistory?: () => void;
  isExporting?: boolean;
  setColumnFilter?: (key: string, value: any) => void;
  clearColumnFilters?: () => void;
  toggleColumnVisibility?: (key: string) => void;
  setHiddenColumns?: (keys: string[]) => void;
  resetColumnVisibility?: () => void;
  toggleExpandRow?: (key: string | number) => void;
  expandAllRows?: () => void;
  collapseAllRows?: () => void;
  setMultiSorting?: (sorts: SortItem[]) => void;
  setColumnOrder?: (order: string[]) => void;
  moveColumn?: (fromKey: string, toKey: string) => void;
  resetColumnOrder?: () => void;
  setColumnWidth?: (key: string, width: number) => void;
  autoFitColumn?: (key: string) => void;
  resetColumnWidths?: () => void;
  setGroupBy?: (key: string | null) => void;
  toggleGroup?: (groupKey: string) => void;
  expandAllGroups?: () => void;
  collapseAllGroups?: () => void;
  applyView?: (viewId: string | null) => void;
  saveCurrentView?: (name: string) => TableSavedView | null;
  deleteView?: (viewId: string) => void;
  loadMore?: () => Promise<void>;
  toggleTreeNode?: (key: string | number) => void;
  expandAllTreeRows?: () => void;
  collapseAllTreeRows?: () => void;
}

export function useAnyTableController<TData = any>({
  tableRef,
  refresh,
  resetPagination,
  resetSearch,
  resetSorting,
  setPage,
  setPageSize,
  setSearch,
  setSorting,
  selectedRows,
  clearSelection,
  getState,
  scrollToIndex,
  exportData,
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
  autoFitColumn,
  resetColumnWidths,
  setGroupBy,
  toggleGroup,
  expandAllGroups,
  collapseAllGroups,
  applyView,
  saveCurrentView,
  deleteView,
  loadMore,
  toggleTreeNode,
  expandAllTreeRows,
  collapseAllTreeRows,
  printData,
  undoEdit,
  redoEdit,
  clearEditHistory,
}: UseAnyTableControllerParams<TData>) {
  useImperativeHandle(
    tableRef,
    (): TableInstance<TData> => ({
      refresh,
      reset: () => {
        resetPagination();
        resetSearch();
        resetSorting();
        clearSelection();
        clearColumnFilters?.();
        collapseAllRows?.();
      },
      resetSearch,
      resetSorting,
      resetPagination,
      setPage,
      setPageSize,
      setSearch,
      setSorting,
      getSelectedRows: () => selectedRows,
      clearSelection,
      getState,
      scrollToIndex,
      exportData,
      printData,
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
      autoFitColumn,
      resetColumnWidths,
      setGroupBy,
      toggleGroup,
      expandAllGroups,
      collapseAllGroups,
      applyView,
      saveCurrentView,
      deleteView,
      loadMore,
      toggleTreeNode,
      expandAllTreeRows,
      collapseAllTreeRows,
    }),
    [
      refresh,
      resetPagination,
      resetSearch,
      resetSorting,
      setPage,
      setPageSize,
      setSearch,
      setSorting,
      selectedRows,
      clearSelection,
      getState,
      scrollToIndex,
      exportData,
      printData,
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
      autoFitColumn,
      resetColumnWidths,
      setGroupBy,
      toggleGroup,
      expandAllGroups,
      collapseAllGroups,
      applyView,
      saveCurrentView,
      deleteView,
      loadMore,
      toggleTreeNode,
      expandAllTreeRows,
      collapseAllTreeRows,
    ]
  );
}
