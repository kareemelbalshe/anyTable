import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { ApiConfig, ApiFetcherParams, NormalizedApiResponse } from "../types/api.types";
import { ColumnDef, SortDirection, SortItem } from "../types/column.types";
import { normalizeApiResponse } from "../adapters/apiAdapter";
import { filterRowsBySearch } from "../adapters/searchAdapter";
import { filterRowsByColumns } from "../adapters/columnFilterAdapter";
import { sortRowsMulti } from "../adapters/sortAdapter";
import { filterTreeRows, sortTreeRows } from "../adapters/treeAdapter";

export interface UseAnyTableDataParams<TData = any> {
  data?: TData[];
  api?: ApiConfig<TData>;
  columns: ColumnDef<TData>[];
  searchQuery: string;
  columnFilters?: Record<string, any>;
  sortBy: string | null;
  sortOrder: SortDirection;
  sorts?: SortItem[];
  page: number;
  pageSize: number;
  paginationEnabled?: boolean;
  manualLoading?: boolean;
  // Infinite Scroll & Cursor Pagination
  infiniteScroll?: boolean;
  infinitePageSize?: number;
  rowKeyResolver?: (row: TData, index: number) => string | number;
  onLoadMoreSuccess?: (meta: {
    loadedCount: number;
    page: number;
    nextCursor?: string | number | null;
  }) => void;
  // Tree Data
  treeDataEnabled?: boolean;
  treeChildrenKey?: string;
}

export function useAnyTableData<TData = any>({
  data: directData,
  api,
  columns,
  searchQuery,
  columnFilters,
  sortBy,
  sortOrder,
  sorts,
  page,
  pageSize,
  paginationEnabled = true,
  manualLoading,
  infiniteScroll = false,
  infinitePageSize,
  rowKeyResolver,
  onLoadMoreSuccess,
  treeDataEnabled = false,
  treeChildrenKey = "children",
}: UseAnyTableDataParams<TData>) {
  const isRemoteApi = Boolean(api && typeof api.fetcher === "function");
  const isServerMode = isRemoteApi && api?.mode !== "client";
  const effectiveBatchSize = infinitePageSize || pageSize || 20;

  const [remoteData, setRemoteData] = useState<TData[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [hasMoreRemote, setHasMoreRemote] = useState<boolean>(false);
  const [nextCursor, setNextCursor] = useState<string | number | null>(null);
  const [batchPage, setBatchPage] = useState<number>(1);
  const [clientBatchCount, setClientBatchCount] = useState<number>(1);
  const [error, setError] = useState<any>(null);
  const [fetchCounter, setFetchCounter] = useState<number>(0);

  const abortControllerRef = useRef<AbortController | null>(null);
  const isFetchingMoreRef = useRef<boolean>(false);
  const apiRef = useRef(api);
  apiRef.current = api;
  const rowKeyResolverRef = useRef(rowKeyResolver);
  rowKeyResolverRef.current = rowKeyResolver;
  const onLoadMoreSuccessRef = useRef(onLoadMoreSuccess);
  onLoadMoreSuccessRef.current = onLoadMoreSuccess;

  const columnFiltersJson = useMemo(
    () => JSON.stringify(columnFilters || {}),
    [columnFilters]
  );

  const effectiveSorts = useMemo<SortItem[]>(() => {
    if (sorts && sorts.length > 0) return sorts;
    if (sortBy && sortOrder) return [{ key: sortBy, order: sortOrder }];
    return [];
  }, [sorts, sortBy, sortOrder]);

  const sortsJson = useMemo(
    () => JSON.stringify(effectiveSorts),
    [effectiveSorts]
  );

  const buildRequestParams = useCallback(
    (reqPage: number, reqPageSize: number, reqCursor?: string | number | null): ApiFetcherParams => {
      const currentApi = apiRef.current;
      const paramNames = currentApi?.paramNames || {};
      const pageKey = paramNames.pageParam || "page";
      const pageSizeKey = paramNames.pageSizeParam || "limit";
      const cursorKey = paramNames.cursorParam || "cursor";
      const searchKey = paramNames.searchParam || "q";
      const sortByKey = paramNames.sortByParam || "sortBy";
      const sortOrderKey = paramNames.sortOrderParam || "sortOrder";
      const sortsKey = paramNames.sortsParam || "sorts";
      const filtersKey = paramNames.filtersParam || "filters";
      const parsedFilters = JSON.parse(columnFiltersJson);
      const hasFilters = Object.keys(parsedFilters).length > 0;
      const parsedSorts: SortItem[] = JSON.parse(sortsJson);
      const primarySort = parsedSorts[0];

      return {
        [pageKey]: reqPage,
        [pageSizeKey]: reqPageSize,
        page: reqPage,
        pageSize: reqPageSize,
        ...(reqCursor !== undefined && reqCursor !== null
          ? { [cursorKey]: reqCursor, cursor: reqCursor }
          : {}),
        ...(searchQuery ? { [searchKey]: searchQuery, search: searchQuery, q: searchQuery } : {}),
        ...(primarySort
          ? {
              [sortByKey]: primarySort.key,
              sortBy: primarySort.key,
              [sortOrderKey]: primarySort.order,
              sortOrder: primarySort.order,
              [sortsKey]: parsedSorts,
              sorts: parsedSorts,
            }
          : {}),
        ...(hasFilters ? { [filtersKey]: parsedFilters, filters: parsedFilters } : {}),
        ...(currentApi?.params || {}),
      };
    },
    [searchQuery, sortsJson, columnFiltersJson]
  );

  // Initial / Query-changed Remote Fetch
  const fetchData = useCallback(async () => {
    const currentApi = apiRef.current;
    if (!isRemoteApi || !currentApi?.fetcher) return;

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const abortController = new AbortController();
    abortControllerRef.current = abortController;
    isFetchingMoreRef.current = false;

    setLoading(true);
    setIsLoadingMore(false);
    setError(null);

    const reqPage = infiniteScroll ? 1 : page;
    const reqPageSize = infiniteScroll ? effectiveBatchSize : pageSize;
    const params = buildRequestParams(reqPage, reqPageSize, undefined);

    try {
      const rawResult = await currentApi.fetcher(params, abortController.signal);
      if (abortController.signal.aborted) return;

      const normalized: NormalizedApiResponse<TData> = normalizeApiResponse(
        rawResult,
        currentApi,
        params
      );

      setRemoteData(normalized.data);
      setTotalCount(normalized.meta.total);
      setBatchPage(1);
      setNextCursor(normalized.meta.nextCursor ?? null);

      const computedHasMore =
        normalized.meta.hasNextPage !== undefined
          ? normalized.meta.hasNextPage
          : normalized.meta.nextCursor !== undefined
          ? normalized.meta.nextCursor !== null && normalized.meta.nextCursor !== ""
          : normalized.data.length < normalized.meta.total;
      setHasMoreRemote(Boolean(computedHasMore));

      currentApi.onSuccess?.(normalized);
    } catch (err: any) {
      if (err?.name === "AbortError" || err?.name === "CanceledError") {
        return;
      }
      setError(err);
      currentApi.onError?.(err);
    } finally {
      if (!abortController.signal.aborted) {
        setLoading(false);
      }
    }
  }, [isRemoteApi, infiniteScroll, page, pageSize, effectiveBatchSize, buildRequestParams]);

  // Trigger fetch when parameters or manual counter changes
  const isFirstFetchMountRef = useRef(true);
  useEffect(() => {
    if (!isRemoteApi) return;
    if (isFirstFetchMountRef.current) {
      isFirstFetchMountRef.current = false;
      if (apiRef.current?.immediate === false && fetchCounter === 0) {
        return;
      }
    }
    fetchData();
  }, [fetchData, fetchCounter, isRemoteApi]);

  // Reset client infinite scroll batch counter when query changes
  useEffect(() => {
    if (infiniteScroll && !isServerMode) {
      setClientBatchCount(1);
    }
  }, [infiniteScroll, isServerMode, searchQuery, sortsJson, columnFiltersJson, directData]);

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
    } else if (infiniteScroll) {
      setClientBatchCount(1);
    }
  }, [isRemoteApi, infiniteScroll]);

  // Compute Active Display Rows
  const { displayRows, allFilteredRows, finalTotal, hasMoreClient } = useMemo(() => {
    // 1. Remote Server Mode
    if (isServerMode) {
      return {
        displayRows: remoteData,
        allFilteredRows: remoteData,
        finalTotal: totalCount,
        hasMoreClient: false,
      };
    }

    // 2. Client Mode (directData or remote fetched in client mode)
    const baseData = isRemoteApi ? remoteData : directData || [];
    const searchableKeys = columns
      .filter((c) => c.searchable !== false)
      .map((c) => c.key);
    const parsedFilters = JSON.parse(columnFiltersJson);
    const parsedSorts: SortItem[] = JSON.parse(sortsJson);
    const comparators: Record<string, ((a: TData, b: TData) => number) | undefined> = {};
    for (const col of columns) {
      if (col.comparator) {
        comparators[String(col.key)] = col.comparator;
      }
    }

    let sorted: TData[];
    if (treeDataEnabled) {
      const hasSearch = Boolean(searchQuery && searchQuery.trim());
      const hasFilters = Object.keys(parsedFilters).length > 0;
      let treeFiltered = baseData;
      if (hasSearch || hasFilters) {
        treeFiltered = filterTreeRows(
          baseData,
          (node) => {
            const matchesSearch = hasSearch
              ? filterRowsBySearch([node], searchQuery, searchableKeys).length > 0
              : true;
            const matchesCols = hasFilters
              ? filterRowsByColumns([node], parsedFilters, columns).length > 0
              : true;
            return matchesSearch && matchesCols;
          },
          treeChildrenKey
        );
      }
      sorted = sortTreeRows(treeFiltered, parsedSorts, treeChildrenKey, comparators);
    } else {
      const searchFiltered = filterRowsBySearch(baseData, searchQuery, searchableKeys);
      const filtered = filterRowsByColumns(searchFiltered, parsedFilters, columns);
      sorted = sortRowsMulti(filtered, parsedSorts, comparators);
    }

    let displayRows: TData[];
    let hasMoreLocal = false;
    if (infiniteScroll) {
      const visibleLimit = clientBatchCount * effectiveBatchSize;
      displayRows = sorted.slice(0, visibleLimit);
      hasMoreLocal = visibleLimit < sorted.length;
    } else if (paginationEnabled) {
      const startIndex = (page - 1) * pageSize;
      displayRows = sorted.slice(startIndex, startIndex + pageSize);
    } else {
      displayRows = sorted;
    }

    return {
      displayRows,
      allFilteredRows: sorted,
      finalTotal: sorted.length,
      hasMoreClient: hasMoreLocal,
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
    sortsJson,
    page,
    pageSize,
    paginationEnabled,
    infiniteScroll,
    clientBatchCount,
    effectiveBatchSize,
    treeDataEnabled,
    treeChildrenKey,
  ]);

  // Load Next Batch (Server cursor/page OR Client slice expansion)
  const loadMore = useCallback(async () => {
    if (!infiniteScroll) return;

    if (!isServerMode) {
      if (hasMoreClient) {
        setClientBatchCount((prev) => {
          const nextBatch = prev + 1;
          onLoadMoreSuccessRef.current?.({
            loadedCount: Math.min(nextBatch * effectiveBatchSize, allFilteredRows.length),
            page: nextBatch,
            nextCursor: null,
          });
          return nextBatch;
        });
      }
      return;
    }

    const currentApi = apiRef.current;
    if (!currentApi?.fetcher || !hasMoreRemote || loading || isFetchingMoreRef.current) {
      return;
    }

    isFetchingMoreRef.current = true;
    setIsLoadingMore(true);

    const nextPage = batchPage + 1;
    const params = buildRequestParams(nextPage, effectiveBatchSize, nextCursor);

    try {
      const rawResult = await currentApi.fetcher(params);
      const normalized: NormalizedApiResponse<TData> = normalizeApiResponse(
        rawResult,
        currentApi,
        params
      );

      let nextTotalLoaded = 0;
      setRemoteData((prev) => {
        const resolver = rowKeyResolverRef.current;
        if (!resolver) {
          const merged = [...prev, ...normalized.data];
          nextTotalLoaded = merged.length;
          return merged;
        }
        const seen = new Set<string | number>(
          prev.map((row, idx) => resolver(row, idx))
        );
        const uniqueNew = normalized.data.filter((row, idx) => {
          const k = resolver(row, prev.length + idx);
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
        const merged = [...prev, ...uniqueNew];
        nextTotalLoaded = merged.length;
        return merged;
      });

      setTotalCount(normalized.meta.total);
      setBatchPage(nextPage);
      const nextCur = normalized.meta.nextCursor ?? null;
      setNextCursor(nextCur);

      const computedHasMore =
        normalized.data.length === 0
          ? false
          : normalized.meta.hasNextPage !== undefined
          ? normalized.meta.hasNextPage
          : normalized.meta.nextCursor !== undefined
          ? nextCur !== null && nextCur !== ""
          : nextTotalLoaded < normalized.meta.total;
      setHasMoreRemote(Boolean(computedHasMore));

      onLoadMoreSuccessRef.current?.({
        loadedCount: nextTotalLoaded,
        page: nextPage,
        nextCursor: nextCur,
      });
    } catch (err: any) {
      if (err?.name !== "AbortError" && err?.name !== "CanceledError") {
        currentApi.onError?.(err);
      }
    } finally {
      isFetchingMoreRef.current = false;
      setIsLoadingMore(false);
    }
  }, [
    infiniteScroll,
    isServerMode,
    hasMoreClient,
    hasMoreRemote,
    loading,
    batchPage,
    effectiveBatchSize,
    nextCursor,
    allFilteredRows.length,
    buildRequestParams,
  ]);

  const hasMore = infiniteScroll
    ? isServerMode
      ? hasMoreRemote
      : hasMoreClient
    : false;

  return {
    rows: displayRows,
    allFilteredRows,
    totalRecords: finalTotal,
    loading: manualLoading !== undefined ? manualLoading : loading,
    isLoadingMore,
    hasMore,
    nextCursor,
    loadMore,
    error,
    refresh,
    isServerMode,
    rawRemoteData: remoteData,
  };
}
