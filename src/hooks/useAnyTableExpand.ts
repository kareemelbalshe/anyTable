import { useState, useCallback, useMemo, useRef } from "react";
import { ExpandableConfig } from "../types/table.types";

export interface UseAnyTableExpandParams<TData = any> {
  config?: ExpandableConfig<TData>;
  rows: TData[];
  rowKeyResolver: (row: TData, index: number) => string | number;
}

export function useAnyTableExpand<TData = any>({
  config,
  rows,
  rowKeyResolver,
}: UseAnyTableExpandParams<TData>) {
  const enabled = Boolean(config && typeof config.render === "function");

  const [expandedKeys, setExpandedKeys] = useState<Set<string | number>>(
    () => new Set(config?.defaultExpandedKeys || [])
  );
  const expandedKeysRef = useRef<Set<string | number>>(expandedKeys);
  expandedKeysRef.current = expandedKeys;

  const configRef = useRef(config);
  configRef.current = config;

  const isRowExpandable = useCallback(
    (row: TData, index: number): boolean => {
      if (!enabled) return false;
      if (typeof configRef.current?.rowExpandable === "function") {
        return configRef.current.rowExpandable(row, index);
      }
      return true;
    },
    [enabled]
  );

  const toggleExpandRow = useCallback(
    (key: string | number) => {
      if (!enabled) return;
      const next = new Set(expandedKeysRef.current);
      if (next.has(key)) {
        next.delete(key);
      } else {
        if (configRef.current?.accordion) {
          next.clear();
        }
        next.add(key);
      }
      expandedKeysRef.current = next;
      setExpandedKeys(next);
      configRef.current?.onExpandChange?.(Array.from(next));
    },
    [enabled]
  );

  const expandAllRows = useCallback(() => {
    if (!enabled) return;
    const allKeys: (string | number)[] = [];
    rows.forEach((row, idx) => {
      if (isRowExpandable(row, idx)) {
        allKeys.push(rowKeyResolver(row, idx));
      }
    });
    const next = new Set(configRef.current?.accordion ? allKeys.slice(0, 1) : allKeys);
    setExpandedKeys(next);
    configRef.current?.onExpandChange?.(Array.from(next));
  }, [enabled, rows, isRowExpandable, rowKeyResolver]);

  const collapseAllRows = useCallback(() => {
    const empty = new Set<string | number>();
    setExpandedKeys(empty);
    configRef.current?.onExpandChange?.([]);
  }, []);

  const expandedKeyList = useMemo(() => Array.from(expandedKeys), [expandedKeys]);

  return {
    enabled,
    expandedKeys,
    expandedKeyList,
    isRowExpandable,
    toggleExpandRow,
    expandAllRows,
    collapseAllRows,
  };
}
