import { useState, useMemo, useCallback, useEffect } from "react";
import { ColumnDef } from "../types/column.types";
import { ColumnReorderingConfig } from "../types/table.types";

export interface UseAnyTableColumnOrderParams<TData = any> {
  columns: ColumnDef<TData>[];
  config?: boolean | ColumnReorderingConfig;
  fallbackStorageKey?: string;
}

const ORDER_STORAGE_PREFIX = "anytable_col_order_";

function readStoredColumnOrder(storageKey?: string): string[] | null {
  if (!storageKey || typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${ORDER_STORAGE_PREFIX}${storageKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === "string");
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function writeStoredColumnOrder(storageKey?: string, order?: string[]): void {
  if (!storageKey || typeof window === "undefined") return;
  try {
    if (!order) {
      window.localStorage.removeItem(`${ORDER_STORAGE_PREFIX}${storageKey}`);
    } else {
      window.localStorage.setItem(
        `${ORDER_STORAGE_PREFIX}${storageKey}`,
        JSON.stringify(order)
      );
    }
  } catch {
    // Ignore storage write errors
  }
}

/**
 * Reconciles a saved/requested column key order against the current columns list.
 * Drops keys no longer present and appends newly added columns in their natural order.
 */
function reconcileOrder<TData>(
  columns: ColumnDef<TData>[],
  desiredOrder: string[]
): string[] {
  const availableKeys = columns.map((c) => String(c.key));
  const availableSet = new Set(availableKeys);
  const seen = new Set<string>();
  const result: string[] = [];

  for (const key of desiredOrder) {
    if (availableSet.has(key) && !seen.has(key)) {
      result.push(key);
      seen.add(key);
    }
  }
  for (const key of availableKeys) {
    if (!seen.has(key)) {
      result.push(key);
      seen.add(key);
    }
  }
  return result;
}

export function useAnyTableColumnOrder<TData = any>({
  columns,
  config,
  fallbackStorageKey,
}: UseAnyTableColumnOrderParams<TData>) {
  const orderConfig = useMemo<ColumnReorderingConfig>(() => {
    if (typeof config === "object" && config !== null) return config;
    return {};
  }, [config]);

  const enabled = useMemo(() => {
    if (typeof config === "object" && config !== null) {
      return config.enabled !== false;
    }
    return Boolean(config);
  }, [config]);

  const storageKey = orderConfig.storageKey ?? fallbackStorageKey;

  const defaultOrder = useMemo(() => {
    if (orderConfig.defaultOrder && orderConfig.defaultOrder.length > 0) {
      return reconcileOrder(columns, orderConfig.defaultOrder);
    }
    return columns.map((c) => String(c.key));
  }, [columns, orderConfig.defaultOrder]);

  const [storedOrder, setStoredOrderState] = useState<string[] | null>(() => {
    if (!enabled) return null;
    const saved = readStoredColumnOrder(storageKey);
    if (saved) return saved;
    if (orderConfig.defaultOrder && orderConfig.defaultOrder.length > 0) {
      return orderConfig.defaultOrder;
    }
    return null;
  });

  // Sync if storageKey changes (only when enabled)
  useEffect(() => {
    if (!enabled || !storageKey) return;
    const saved = readStoredColumnOrder(storageKey);
    if (saved) {
      setStoredOrderState(saved);
    }
  }, [enabled, storageKey]);

  const columnOrder = useMemo(() => {
    if (!enabled) return columns.map((c) => String(c.key));
    if (!storedOrder || storedOrder.length === 0) return defaultOrder;
    return reconcileOrder(columns, storedOrder);
  }, [enabled, columns, storedOrder, defaultOrder]);

  const orderedColumns = useMemo(() => {
    if (!enabled) return columns;
    const colMap = new Map<string, ColumnDef<TData>>();
    for (const col of columns) {
      colMap.set(String(col.key), col);
    }
    return columnOrder
      .map((key) => colMap.get(key))
      .filter((col): col is ColumnDef<TData> => Boolean(col));
  }, [enabled, columns, columnOrder]);

  const commitOrder = useCallback(
    (nextOrder: string[]) => {
      setStoredOrderState(nextOrder);
      writeStoredColumnOrder(storageKey, nextOrder);
      orderConfig.onOrderChange?.(nextOrder);
    },
    [storageKey, orderConfig]
  );

  const moveColumn = useCallback(
    (fromKey: string, toKey: string) => {
      if (!enabled || fromKey === toKey) return;

      const fromCol = columns.find((c) => String(c.key) === fromKey);
      const toCol = columns.find((c) => String(c.key) === toKey);
      if (fromCol?.reorderable === false || toCol?.reorderable === false) {
        return;
      }

      const currentOrder = reconcileOrder(
        columns,
        storedOrder && storedOrder.length > 0 ? storedOrder : defaultOrder
      );
      const fromIdx = currentOrder.indexOf(fromKey);
      const toIdx = currentOrder.indexOf(toKey);
      if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return;

      const next = [...currentOrder];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      commitOrder(next);
    },
    [enabled, columns, storedOrder, defaultOrder, commitOrder]
  );

  const setColumnOrder = useCallback(
    (keys: string[]) => {
      const reconciled = reconcileOrder(columns, keys);
      commitOrder(reconciled);
    },
    [columns, commitOrder]
  );

  const resetColumnOrder = useCallback(() => {
    writeStoredColumnOrder(storageKey, undefined);
    setStoredOrderState(null);
    const natural = defaultOrder;
    orderConfig.onOrderChange?.(natural);
  }, [storageKey, defaultOrder, orderConfig]);

  const isModified = useMemo(() => {
    if (!enabled) return false;
    if (columnOrder.length !== defaultOrder.length) return true;
    return columnOrder.some((k, idx) => k !== defaultOrder[idx]);
  }, [enabled, columnOrder, defaultOrder]);

  return {
    enabled,
    columnOrder,
    orderedColumns,
    moveColumn,
    setColumnOrder,
    resetColumnOrder,
    isModified,
  };
}
