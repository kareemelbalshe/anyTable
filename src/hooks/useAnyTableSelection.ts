import { useState, useCallback, useMemo, useRef, useEffect } from "react";

export interface UseAnyTableSelectionOptions<TData = any> {
  rows: TData[];
  rowKeyResolver: (row: TData, index: number) => string | number;
  onSelectionChange?: (selectedRows: TData[], selectedKeys: (string | number)[]) => void;
}

export function useAnyTableSelection<TData = any>({
  rows,
  rowKeyResolver,
  onSelectionChange,
}: UseAnyTableSelectionOptions<TData>) {
  const [selectedKeys, setSelectedKeys] = useState<Set<string | number>>(() => new Set());
  const selectedKeysRef = useRef<Set<string | number>>(selectedKeys);
  selectedKeysRef.current = selectedKeys;

  const selectedRowMapRef = useRef<Map<string | number, TData>>(new Map());
  const onSelectionChangeRef = useRef(onSelectionChange);
  onSelectionChangeRef.current = onSelectionChange;

  // O(N) lookup structures for the currently visible rows
  const { currentRowKeys, currentRowMap } = useMemo(() => {
    const keys: (string | number)[] = [];
    const map = new Map<string | number, TData>();
    if (rows && rows.length > 0) {
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const key = rowKeyResolver(row, i);
        keys.push(key);
        map.set(key, row);
      }
    }
    return { currentRowKeys: keys, currentRowMap: map };
  }, [rows, rowKeyResolver]);

  // Keep cached row objects fresh when navigating pages
  useEffect(() => {
    if (currentRowKeys.length === 0) return;
    currentRowKeys.forEach((key) => {
      if (selectedKeysRef.current.has(key)) {
        const fresh = currentRowMap.get(key);
        if (fresh !== undefined) {
          selectedRowMapRef.current.set(key, fresh);
        }
      }
    });
  }, [currentRowKeys, currentRowMap]);

  const resolveSelectedRows = useCallback(
    (keysSet: Set<string | number>): TData[] => {
      const result: TData[] = [];
      keysSet.forEach((k) => {
        const item = selectedRowMapRef.current.get(k) ?? currentRowMap.get(k);
        if (item !== undefined) {
          result.push(item);
        }
      });
      return result;
    },
    [currentRowMap]
  );

  const selectedOnPageCount = useMemo(() => {
    let count = 0;
    for (let i = 0; i < currentRowKeys.length; i++) {
      if (selectedKeys.has(currentRowKeys[i])) count++;
    }
    return count;
  }, [currentRowKeys, selectedKeys]);

  const allSelected =
    currentRowKeys.length > 0 && selectedOnPageCount === currentRowKeys.length;
  const isIndeterminate =
    selectedOnPageCount > 0 && selectedOnPageCount < currentRowKeys.length;

  const onToggleSelectRow = useCallback(
    (key: string | number, row: TData) => {
      const next = new Set(selectedKeysRef.current);
      if (next.has(key)) {
        next.delete(key);
        selectedRowMapRef.current.delete(key);
      } else {
        next.add(key);
        selectedRowMapRef.current.set(key, row);
      }
      selectedKeysRef.current = next;
      setSelectedKeys(next);
      onSelectionChangeRef.current?.(resolveSelectedRows(next), Array.from(next));
    },
    [resolveSelectedRows]
  );

  const handleToggleSelectAll = useCallback(() => {
    const next = new Set(selectedKeysRef.current);
    let currentPageAllSelected = currentRowKeys.length > 0;
    for (let i = 0; i < currentRowKeys.length; i++) {
      if (!next.has(currentRowKeys[i])) {
        currentPageAllSelected = false;
        break;
      }
    }

    if (currentPageAllSelected) {
      // Deselect only rows on the current page (keep other pages intact)
      for (let i = 0; i < currentRowKeys.length; i++) {
        const k = currentRowKeys[i];
        next.delete(k);
        selectedRowMapRef.current.delete(k);
      }
    } else {
      // Select all rows on the current page (keep other pages intact)
      for (let i = 0; i < currentRowKeys.length; i++) {
        const k = currentRowKeys[i];
        const row = currentRowMap.get(k);
        next.add(k);
        if (row !== undefined) {
          selectedRowMapRef.current.set(k, row);
        }
      }
    }

    selectedKeysRef.current = next;
    setSelectedKeys(next);
    onSelectionChangeRef.current?.(resolveSelectedRows(next), Array.from(next));
  }, [currentRowKeys, currentRowMap, resolveSelectedRows]);

  const clearSelection = useCallback(() => {
    const empty = new Set<string | number>();
    selectedRowMapRef.current.clear();
    selectedKeysRef.current = empty;
    setSelectedKeys(empty);
    onSelectionChangeRef.current?.([], []);
  }, []);

  const selectedRows = useMemo(
    () => resolveSelectedRows(selectedKeys),
    [selectedKeys, resolveSelectedRows]
  );

  return {
    selectedKeys,
    setSelectedKeys,
    selectedRows,
    onToggleSelectRow,
    handleToggleSelectAll,
    clearSelection,
    allSelected,
    isIndeterminate,
  };
}
