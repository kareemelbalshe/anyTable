import React, { useImperativeHandle } from "react";
import { TableInstance, TableState, ExportScope } from "../types/table.types";
import { SortDirection } from "../types/column.types";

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
    format?: "csv" | "json",
    filename?: string,
    scope?: ExportScope
  ) => Promise<void>;
  isExporting?: boolean;
  setColumnFilter?: (key: string, value: any) => void;
  clearColumnFilters?: () => void;
  toggleColumnVisibility?: (key: string) => void;
  setHiddenColumns?: (keys: string[]) => void;
  resetColumnVisibility?: () => void;
  toggleExpandRow?: (key: string | number) => void;
  expandAllRows?: () => void;
  collapseAllRows?: () => void;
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
      isExporting,
      setColumnFilter,
      clearColumnFilters,
      toggleColumnVisibility,
      setHiddenColumns,
      resetColumnVisibility,
      toggleExpandRow,
      expandAllRows,
      collapseAllRows,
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
      isExporting,
      setColumnFilter,
      clearColumnFilters,
      toggleColumnVisibility,
      setHiddenColumns,
      resetColumnVisibility,
      toggleExpandRow,
      expandAllRows,
      collapseAllRows,
    ]
  );
}
