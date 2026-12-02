import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { ApiConfig, ApiFetcherParams, NormalizedApiResponse } from "../types/api.types";
import { ColumnDef, SortDirection } from "../types/column.types";
import { normalizeApiResponse } from "../adapters/apiAdapter";
import { filterRowsBySearch } from "../adapters/searchAdapter";
import { filterRowsByColumns } from "../adapters/columnFilterAdapter";
import { sortRows } from "../adapters/sortAdapter";

export interface UseAnyTableDataParams<TData = any> {
  data?: TData[];
  api?: ApiConfig<TData>;
  columns: ColumnDef<TData>[];
  searchQuery: string;
  columnFilters?: Record<string, any>;
  sortBy: string | null;
  sortOrder: SortDirection;
  page: number;
  pageSize: number;
  paginationEnabled?: boolean;
  manualLoading?: boolean;
}

export function useAnyTableData<TData = any>({
  data: directData,
  api,
  columns,
  searchQuery,
  columnFilters,
  sortBy,
  sortOrder,
  page,
  pageSize,
  paginationEnabled = true,
  manualLoading,
}: UseAnyTableDataParams<TData>) {
  const isRemoteApi = Boolean(api && typeof api.fetcher === "function");
  const isServerMode = isRemoteApi && api?.mode !== "client";

  const [remoteData, setRemoteData] = useState<TData[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<any>(null);
  const [fetchCounter, setFetchCounter] = useState<number>(0);

  const abortControllerRef = useRef<AbortController | null>(null);
  const apiRef = useRef(api);
  apiRef.current = api;
  const columnFiltersJson = useMemo(
    () => JSON.stringify(columnFilters || {}),
    [columnFilters]
  );

  // Fetch Remote API
  const fetchData = useCallback(async () => {
    const currentApi = apiRef.current;
    if (!isRemoteApi || !currentApi?.fetcher) return;

    // Cancel any ongoing fetch request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    setLoading(true);
    setError(null);

    const paramNames = currentApi.paramNames || {};
    const pageKey = paramNames.pageParam || "page";
    const pageSizeKey = paramNames.pageSizeParam || "limit";
    const searchKey = paramNames.searchParam || "q";
    const sortByKey = paramNames.sortByParam || "sortBy";
    const sortOrderKey = paramNames.sortOrderParam || "sortOrder";
    const filtersKey = paramNames.filtersParam || "filters";
    const parsedFilters = JSON.parse(columnFiltersJson);
    const hasFilters = Object.keys(parsedFilters).length > 0;

    const params: ApiFetcherParams = {
      [pageKey]: page,
      [pageSizeKey]: pageSize,
      page,
      pageSize,
      ...(searchQuery ? { [searchKey]: searchQuery, search: searchQuery, q: searchQuery } : {}),
      ...(sortBy ? { [sortByKey]: sortBy, sortBy } : {}),
      ...(sortOrder ? { [sortOrderKey]: sortOrder, sortOrder } : {}),
      ...(hasFilters ? { [filtersKey]: parsedFilters, filters: parsedFilters } : {}),
      ...(currentApi.params || {}),
    };

    try {
      const rawResult = await currentApi.fetcher(params, abortController.signal);

      // Guard against aborted requests
      if (abortController.signal.aborted) return;

      const normalized: NormalizedApiResponse<TData> = normalizeApiResponse(
        rawResult,
        currentApi,
        params
      );

      setRemoteData(normalized.data);
      setTotalCount(normalized.meta.total);
      currentApi.onSuccess?.(normalized);
    } catch (err: any) {
      if (err?.name === "AbortError" || err?.name === "CanceledError") {
        return; // ignore expected aborts
      }
      setError(err);
      currentApi.onError?.(err);
    } finally {
      if (!abortController.signal.aborted) {
        setLoading(false);
      }
    }
  }, [isRemoteApi, page, pageSize, searchQuery, sortBy, sortOrder, columnFiltersJson]);

  // Trigger fetch when parameters or manual counter changes
  useEffect(() => {
    if (isRemoteApi) {
      fetchData();
    }
  }, [fetchData, fetchCounter]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  const refresh = useCallback(async () => {
    if (isRemoteApi) {
      setFetchCounter((c) => c + 1);
    }
  }, [isRemoteApi]);

  // Compute Active Display Rows
  const { displayRows, allFilteredRows, finalTotal } = useMemo(() => {
    // 1. If Remote Server Mode: Data is already paginated, filtered, and sorted by backend
    if (isServerMode) {
      return {
        displayRows: remoteData,
        allFilteredRows: remoteData,
        finalTotal: totalCount,
      };
    }

    // 2. If Client Mode (either directData or remote fetched in client mode)
    const baseData = isRemoteApi ? remoteData : directData || [];

    // Step A: Search Filter
    const searchableKeys = columns
      .filter((c) => c.searchable !== false)
      .map((c) => c.key);

    const searchFiltered = filterRowsBySearch(baseData, searchQuery, searchableKeys);

    // Step B: Per-Column Filters
    const parsedFilters = JSON.parse(columnFiltersJson);
    const filtered = filterRowsByColumns(searchFiltered, parsedFilters, columns);

    // Step C: Sorting
    const activeCol = columns.find((c) => c.key === sortBy);
    const customComparator = activeCol?.comparator;
    const sorted = sortRows(filtered, sortBy, sortOrder, customComparator);

    // Step D: Pagination Slicing (bypass when pagination is disabled, e.g. virtualization)
    let displayRows: TData[];
    if (paginationEnabled) {
      const startIndex = (page - 1) * pageSize;
      displayRows = sorted.slice(startIndex, startIndex + pageSize);
    } else {
      displayRows = sorted;
    }

    return {
      displayRows,
      allFilteredRows: sorted,
      finalTotal: filtered.length,
    };
  }, [
    isServerMode,
    isRemoteApi,
    remoteData,
    directData,
    totalCount,
    columns,
    searchQuery,
    columnFiltersJson,
    sortBy,
    sortOrder,
    page,
    pageSize,
    paginationEnabled,
  ]);

  return {
    rows: displayRows,
    allFilteredRows,
    totalRecords: finalTotal,
    loading: manualLoading !== undefined ? manualLoading : loading,
    error,
    refresh,
    isServerMode,
    rawRemoteData: remoteData,
  };
}
