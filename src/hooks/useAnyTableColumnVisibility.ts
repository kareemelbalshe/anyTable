import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { ColumnDef } from "../types/column.types";
import { ColumnVisibilityConfig } from "../types/table.types";

export interface UseAnyTableColumnVisibilityParams<TData = any> {
  columns: ColumnDef<TData>[];
  config?: boolean | ColumnVisibilityConfig;
  fallbackStorageKey?: string;
}

const STORAGE_PREFIX = "anytable_cols_";

function readStoredHiddenColumns(storageKey?: string): string[] | null {
  if (!storageKey || typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${storageKey}`);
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

function writeStoredHiddenColumns(storageKey?: string, keys?: string[]): void {
  if (!storageKey || typeof window === "undefined") return;
  try {
    if (!keys) {
      window.localStorage.removeItem(`${STORAGE_PREFIX}${storageKey}`);
    } else {
      window.localStorage.setItem(
        `${STORAGE_PREFIX}${storageKey}`,
        JSON.stringify(keys)
      );
    }
  } catch {
    // Ignore storage write errors
  }
}

export function useAnyTableColumnVisibility<TData = any>({
  columns,
  config,
  fallbackStorageKey,
}: UseAnyTableColumnVisibilityParams<TData>) {
  const visibilityConfig = useMemo<ColumnVisibilityConfig>(() => {
    if (typeof config === "object" && config !== null) return config;
    return {};
  }, [config]);

  const enabled = useMemo(() => {
    if (typeof config === "object" && config !== null) {
      return config.enabled !== false;
    }
    return Boolean(config);
  }, [config]);

  const storageKey = visibilityConfig.storageKey ?? fallbackStorageKey;

  const defaultHiddenKeys = useMemo(() => {
    const set = new Set<string>(visibilityConfig.defaultHiddenColumns || []);
    for (const col of columns) {
      if (col.defaultHidden && col.hideable !== false) {
        set.add(String(col.key));
      }
    }
    return Array.from(set);
  }, [columns, visibilityConfig.defaultHiddenColumns]);

  const [hiddenColumnKeys, setHiddenColumnKeysState] = useState<string[]>(() => {
    if (!enabled) return defaultHiddenKeys;
    const stored = readStoredHiddenColumns(storageKey);
    return stored ?? defaultHiddenKeys;
  });
  const hiddenColumnKeysRef = useRef<string[]>(hiddenColumnKeys);
  hiddenColumnKeysRef.current = hiddenColumnKeys;

  // Sync if storageKey changes (only when enabled)
  useEffect(() => {
    if (!enabled) return;
    const stored = readStoredHiddenColumns(storageKey);
    if (stored) {
      setHiddenColumnKeysState(stored);
    }
  }, [enabled, storageKey]);

  const hiddenSet = useMemo(() => {
    if (!enabled) return new Set<string>();
    return new Set(hiddenColumnKeys);
  }, [enabled, hiddenColumnKeys]);

  const visibleColumns = useMemo(() => {
    if (!enabled) return columns;
    return columns.filter((col) => {
      if (col.hideable === false) return true;
      return !hiddenSet.has(String(col.key));
    });
  }, [enabled, columns, hiddenSet]);

  const notifyChange = useCallback(
    (nextHidden: string[]) => {
      writeStoredHiddenColumns(storageKey, nextHidden);
      const nextHiddenSet = new Set(nextHidden);
      const nextVisible = columns
        .filter((c) => c.hideable === false || !nextHiddenSet.has(String(c.key)))
        .map((c) => String(c.key));
      visibilityConfig.onVisibilityChange?.(nextHidden, nextVisible);
    },
    [storageKey, columns, visibilityConfig]
  );

  const toggleColumnVisibility = useCallback(
    (key: string) => {
      const targetCol = columns.find((c) => String(c.key) === key);
      if (targetCol?.hideable === false) return;

      const prevSet = new Set(hiddenColumnKeysRef.current);
      if (prevSet.has(key)) {
        prevSet.delete(key);
      } else {
        // Prevent hiding the last remaining visible column
        const remainingVisible = columns.filter(
          (c) =>
            String(c.key) !== key &&
            (c.hideable === false || !prevSet.has(String(c.key)))
        );
        if (remainingVisible.length === 0) {
          return;
        }
        prevSet.add(key);
      }
      const next = Array.from(prevSet);
      hiddenColumnKeysRef.current = next;
      setHiddenColumnKeysState(next);
      notifyChange(next);
    },
    [columns, notifyChange]
  );

  const setHiddenColumns = useCallback(
    (keys: string[]) => {
      const sanitized = keys.filter((k) => {
        const col = columns.find((c) => String(c.key) === k);
        return col ? col.hideable !== false : true;
      });
      setHiddenColumnKeysState(sanitized);
      notifyChange(sanitized);
    },
    [columns, notifyChange]
  );

  const resetColumnVisibility = useCallback(() => {
    writeStoredHiddenColumns(storageKey, undefined);
    setHiddenColumnKeysState(defaultHiddenKeys);
    const defaultSet = new Set(defaultHiddenKeys);
    const nextVisible = columns
      .filter((c) => c.hideable === false || !defaultSet.has(String(c.key)))
      .map((c) => String(c.key));
    visibilityConfig.onVisibilityChange?.(defaultHiddenKeys, nextVisible);
  }, [storageKey, defaultHiddenKeys, columns, visibilityConfig]);

  const isModified = useMemo(() => {
    if (!enabled) return false;
    if (hiddenColumnKeys.length !== defaultHiddenKeys.length) return true;
    const defaultSet = new Set(defaultHiddenKeys);
    return hiddenColumnKeys.some((k) => !defaultSet.has(k));
  }, [enabled, hiddenColumnKeys, defaultHiddenKeys]);

  return {
    enabled,
    allowReset: visibilityConfig.allowReset !== false,
    hiddenColumnKeys,
    visibleColumns,
    allColumns: columns,
    toggleColumnVisibility,
    setHiddenColumns,
    resetColumnVisibility,
    isModified,
  };
}
