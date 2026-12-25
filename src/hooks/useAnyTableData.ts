import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import {
  ApiConfig,
  ApiFetcherParams,
  NormalizedApiResponse,
} from "../types/api.types";
import {
  PaginationConfig,
  SearchConfig,
  SortingConfig,
} from "../types/table.types";
import { ColumnDef, SortDirection, SortItem } from "../types/column.types";
import { normalizeApiResponse } from "../adapters/apiAdapter";
import {
  createSearchRowMatcher,
  filterRowsBySearch,
} from "../adapters/searchAdapter";
import {
  createColumnFilterRowMatcher,
  filterRowsByColumns,
} from "../adapters/columnFilterAdapter";
import { sortRowsMulti } from "../adapters/sortAdapter";
import { filterTreeRows, sortTreeRows } from "../adapters/treeAdapter";

export interface UseAnyTableDataParams<TData = any> {
  data?: TData[];
  api?: ApiConfig<TData>;
  columns: ColumnDef<TData>[];
  searchQuery: string;
  searchConfig?: SearchConfig<TData>;
  sortingConfig?: SortingConfig<TData>;
  columnFilters?: Record<string, any>;
  columnFiltersMode?: "client" | "server" | "auto";
  sortBy: string | null;
  sortOrder: SortDirection;
  sorts?: SortItem[];
  page: number;
  pageSize: number;
  paginationEnabled?: boolean;
  paginationConfig?: PaginationConfig;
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
  searchConfig,
  sortingConfig,
  columnFilters,
  columnFiltersMode,
  sortBy,
  sortOrder,
  sorts,
  page,
  pageSize,
  paginationEnabled = true,
  paginationConfig,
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
  const loadMoreAbortControllerRef = useRef<AbortController | null>(null);
  const queryEpochRef = useRef<number>(0);
  const remoteDataRef = useRef<TData[]>([]);
  const isFetchingMoreRef = useRef<boolean>(false);
  const apiRef = useRef(api);
  apiRef.current = api;
  const rowKeyResolverRef = useRef(rowKeyResolver);
  rowKeyResolverRef.current = rowKeyResolver;
  const onLoadMoreSuccessRef = useRef(onLoadMoreSuccess);
  onLoadMoreSuccessRef.current = onLoadMoreSuccess;

  const searchConfigRef = useRef(searchConfig);
  searchConfigRef.current = searchConfig;

  const searchMode = searchConfig?.mode;
  const searchParam = searchConfig?.param;
  const searchFilterFn = searchConfig?.filter;
  const searchableColumnsJson = useMemo(
    () => JSON.stringify(searchConfig?.searchableColumns || []),
    [searchConfig?.searchableColumns]
  );

  const sortingMode = sortingConfig?.mode;
  const sortByParam = sortingConfig?.sortByParam;
  const sortOrderParam = sortingConfig?.sortOrderParam;
  const sortsParam = sortingConfig?.sortsParam;

  const paginationMode = paginationConfig?.mode;
  const pageParam = paginationConfig?.pageParam;
  const pageSizeParam = paginationConfig?.pageSizeParam;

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
      const pageKey = paramNames.pageParam || pageParam || "page";
      const pageSizeKey = paramNames.pageSizeParam || pageSizeParam || "limit";
      const cursorKey = paramNames.cursorParam || "cursor";
      const searchKey = paramNames.searchParam || searchParam || "q";
      const sortByKey = paramNames.sortByParam || sortByParam || "sortBy";
      const sortOrderKey = paramNames.sortOrderParam || sortOrderParam || "sortOrder";
      const sortsKey = paramNames.sortsParam || sortsParam || "sorts";
      const filtersKey = paramNames.filtersParam || "filters";
      const parsedFilters = JSON.parse(columnFiltersJson);
      const hasFilters =
        columnFiltersMode !== "client" && Object.keys(parsedFilters).length > 0;
      const parsedSorts: SortItem[] = JSON.parse(sortsJson);
      const primarySort = sortingMode !== "client" ? parsedSorts[0] : undefined;
      const sendSearch = searchMode !== "client" && Boolean(searchQuery);

      return {
        [pageKey]: reqPage,
        [pageSizeKey]: reqPageSize,
        page: reqPage,
        pageSize: reqPageSize,
        ...(reqCursor !== undefined && reqCursor !== null
          ? { [cursorKey]: reqCursor, cursor: reqCursor }
          : {}),
        ...(sendSearch ? { [searchKey]: searchQuery, search: searchQuery, q: searchQuery } : {}),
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
    [
      searchQuery,
      searchMode,
      searchParam,
      sortsJson,
      sortingMode,
      sortByParam,
      sortOrderParam,
      sortsParam,
      columnFiltersJson,
      columnFiltersMode,
      pageParam,
      pageSizeParam,
    ]
  );

  // Initial / Query-changed Remote Fetch
  const fetchData = useCallback(async () => {
    const currentApi = apiRef.current;
    if (!isRemoteApi || !currentApi?.fetcher) return;

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    if (loadMoreAbortControllerRef.current) {
      loadMoreAbortControllerRef.current.abort();
      loadMoreAbortControllerRef.current = null;
    }
    queryEpochRef.current += 1;
    const myEpoch = queryEpochRef.current;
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
      if (abortController.signal.aborted || myEpoch !== queryEpochRef.current) return;

      const normalized: NormalizedApiResponse<TData> = normalizeApiResponse(
        rawResult,
        currentApi,
        params
      );

      remoteDataRef.current = normalized.data;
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
      if (
        err?.name === "AbortError" ||
        err?.name === "CanceledError" ||
        myEpoch !== queryEpochRef.current
      ) {
        return;
      }
      setError(err);
      currentApi.onError?.(err);
    } finally {
      if (!abortController.signal.aborted && myEpoch === queryEpochRef.current) {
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
      if (loadMoreAbortControllerRef.current) {
        loadMoreAbortControllerRef.current.abort();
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

  // Compute Active Display Rows via 3 chained useMemo stages:
  //   Stage 1: filteredRows (search + column filters; tree matchers compiled once)
  //   Stage 2: sortedRows (multi-sort; NEVER re-runs on page changes!)
  //   Stage 3: displayRows / finalTotal / hasMoreClient (O(1) slice!)
  const clientSearch = !isServerMode || searchMode === "client";
  const clientFilters = !isServerMode || columnFiltersMode === "client";
  const clientSort = !isServerMode || sortingMode === "client";
  const clientPaginate =
    (!isServerMode || paginationMode === "client") && paginationEnabled;
  const isPureServerMode =
    isServerMode && !clientSearch && !clientFilters && !clientSort && !clientPaginate;

  // Stage 1: Filtering (search + column filters)
  const filteredRows = useMemo<TData[]>(() => {
    if (isPureServerMode) return remoteData;

    const baseData = isRemoteApi ? remoteData : directData || [];
    const customSearchableCols: (string | keyof TData)[] = JSON.parse(
      searchableColumnsJson
    );
    const searchableKeys =
      customSearchableCols.length > 0
        ? customSearchableCols
        : columns.filter((c) => c.searchable !== false).map((c) => c.key);
    const activeSearchFilter = searchFilterFn ?? searchConfigRef.current?.filter;
    const parsedFilters = JSON.parse(columnFiltersJson);

    if (treeDataEnabled) {
      const searchMatcher = clientSearch
        ? createSearchRowMatcher(searchQuery, searchableKeys, activeSearchFilter)
        : null;
      const colFilterMatcher = clientFilters
        ? createColumnFilterRowMatcher(parsedFilters, columns)
        : null;
      if (!searchMatcher && !colFilterMatcher) return baseData;
      return filterTreeRows(
        baseData,
        (node) =>
          (!searchMatcher || searchMatcher(node)) &&
          (!colFilterMatcher || colFilterMatcher(node)),
        treeChildrenKey
      );
    }

    const searchFiltered = clientSearch
      ? filterRowsBySearch(baseData, searchQuery, searchableKeys, activeSearchFilter)
      : baseData;
    return clientFilters
      ? filterRowsByColumns(searchFiltered, parsedFilters, columns)
      : searchFiltered;
  }, [
    isPureServerMode,
    isRemoteApi,
    remoteData,
    directData,
    columns,
    searchQuery,
    searchMode,
    searchFilterFn,
    searchableColumnsJson,
    columnFiltersJson,
    columnFiltersMode,
    clientSearch,
    clientFilters,
    treeDataEnabled,
    treeChildrenKey,
  ]);

  // Stage 2: Sorting (independent of pagination & scroll position!)
  const sortedRows = useMemo<TData[]>(() => {
    if (isPureServerMode || !clientSort) return filteredRows;

    const parsedSorts: SortItem[] = JSON.parse(sortsJson);
    if (parsedSorts.length === 0) return filteredRows;

    const comparators: Record<string, ((a: TData, b: TData) => number) | undefined> = {};
    for (let i = 0; i < columns.length; i++) {
      const col = columns[i];
      if (col.comparator) {
        comparators[String(col.key)] = col.comparator;
      }
    }

    return treeDataEnabled
      ? sortTreeRows(filteredRows, parsedSorts, treeChildrenKey, comparators)
      : sortRowsMulti(filteredRows, parsedSorts, comparators);
  }, [
    isPureServerMode,
    clientSort,
    filteredRows,
    sortsJson,
    columns,
    treeDataEnabled,
    treeChildrenKey,
  ]);

  // Stage 3: Slicing / Pagination (O(1) on page change!)
  const { displayRows, allFilteredRows, finalTotal, hasMoreClient } = useMemo(() => {
    if (isPureServerMode) {
      return {
        displayRows: remoteData,
        allFilteredRows: remoteData,
        finalTotal: totalCount,
        hasMoreClient: false,
      };
    }

    let nextDisplayRows: TData[];
    let hasMoreLocal = false;
    if (infiniteScroll && !isServerMode) {
      const visibleLimit = clientBatchCount * effectiveBatchSize;
      nextDisplayRows = sortedRows.slice(0, visibleLimit);
      hasMoreLocal = visibleLimit < sortedRows.length;
    } else if (clientPaginate) {
      const startIndex = (page - 1) * pageSize;
      nextDisplayRows = sortedRows.slice(startIndex, startIndex + pageSize);
    } else {
      nextDisplayRows = sortedRows;
    }

    const computedTotal =
      isServerMode && !clientSearch && !clientFilters ? totalCount : sortedRows.length;

    return {
      displayRows: nextDisplayRows,
      allFilteredRows: sortedRows,
      finalTotal: computedTotal,
      hasMoreClient: hasMoreLocal,
    };
  }, [
    isPureServerMode,
    isServerMode,
    remoteData,
    totalCount,
    sortedRows,
    infiniteScroll,
    clientBatchCount,
    effectiveBatchSize,
    clientPaginate,
    page,
    pageSize,
    clientSearch,
    clientFilters,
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

    const myEpoch = queryEpochRef.current;
    const loadMoreAbort = new AbortController();
    if (loadMoreAbortControllerRef.current) {
      loadMoreAbortControllerRef.current.abort();
    }
    loadMoreAbortControllerRef.current = loadMoreAbort;

    const nextPage = batchPage + 1;
    const params = buildRequestParams(nextPage, effectiveBatchSize, nextCursor);

    try {
      const rawResult = await currentApi.fetcher(params, loadMoreAbort.signal);
      if (loadMoreAbort.signal.aborted || myEpoch !== queryEpochRef.current) {
        return;
      }

      const normalized: NormalizedApiResponse<TData> = normalizeApiResponse(
        rawResult,
        currentApi,
        params
      );

      const prev = remoteDataRef.current;
      const resolver = rowKeyResolverRef.current;
      let merged: TData[];
      if (!resolver) {
        merged = [...prev, ...normalized.data];
      } else {
        const seen = new Set<string | number>(
          prev.map((row, idx) => resolver(row, idx))
        );
        const uniqueNew = normalized.data.filter((row, idx) => {
          const k = resolver(row, prev.length + idx);
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
        merged = [...prev, ...uniqueNew];
      }

      const nextTotalLoaded = merged.length;
      remoteDataRef.current = merged;
      setRemoteData(merged);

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
      if (
        err?.name !== "AbortError" &&
        err?.name !== "CanceledError" &&
        myEpoch === queryEpochRef.current
      ) {
        currentApi.onError?.(err);
      }
    } finally {
      if (loadMoreAbortControllerRef.current === loadMoreAbort) {
        loadMoreAbortControllerRef.current = null;
      }
      if (myEpoch === queryEpochRef.current) {
        isFetchingMoreRef.current = false;
        setIsLoadingMore(false);
      }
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
