import { useState, useCallback, useMemo, useRef } from "react";
import { SortingConfig } from "../types/table.types";
import { SortDirection, SortItem } from "../types/column.types";

export interface UseAnyTableSortingParams<TData = any> {
  config?: boolean | SortingConfig<TData>;
  onSortChange?: (sortBy: string | null, sortOrder: SortDirection) => void;
  onSortsChange?: (sorts: SortItem[]) => void;
}

export function useAnyTableSorting<TData = any>({
  config,
  onSortChange,
  onSortsChange,
}: UseAnyTableSortingParams<TData>) {
  const sortingConfig = useMemo<SortingConfig<TData>>(() => {
    if (typeof config === "object" && config !== null) {
      return config;
    }
    return { enabled: Boolean(config) };
  }, [config]);

  const enabled = sortingConfig.enabled !== false && Boolean(config);
  const allowUnsort = sortingConfig.allowUnsort ?? true;
  const multiEnabled = enabled && sortingConfig.multi !== false;
  const maxMultiSortCount = sortingConfig.maxMultiSortCount;

  const [sorts, setSortsState] = useState<SortItem[]>(() => {
    if (sortingConfig.defaultSorts && sortingConfig.defaultSorts.length > 0) {
      return sortingConfig.defaultSorts.map((item) => ({
        key: String(item.key),
        order: item.order,
      }));
    }
    if (sortingConfig.defaultSortBy && sortingConfig.defaultSortOrder) {
      return [
        {
          key: String(sortingConfig.defaultSortBy),
          order: sortingConfig.defaultSortOrder,
        },
      ];
    }
    return [];
  });

  const sortsRef = useRef<SortItem[]>(sorts);
  sortsRef.current = sorts;

  const sortBy = sorts[0]?.key ?? null;
  const sortOrder: SortDirection = sorts[0]?.order ?? null;

  const emitChange = useCallback(
    (nextSorts: SortItem[]) => {
      onSortsChange?.(nextSorts);
      onSortChange?.(nextSorts[0]?.key ?? null, nextSorts[0]?.order ?? null);
    },
    [onSortChange, onSortsChange]
  );

  const toggleSort = useCallback(
    (columnKey: string, isMultiEvent = false) => {
      if (!enabled) return;

      const prev = sortsRef.current;
      let next: SortItem[];

      if (isMultiEvent && multiEnabled) {
        const existingIdx = prev.findIndex((item) => item.key === columnKey);
        if (existingIdx === -1) {
          const candidate = [...prev, { key: columnKey, order: "asc" as const }];
          if (maxMultiSortCount && maxMultiSortCount > 0 && candidate.length > maxMultiSortCount) {
            next = candidate.slice(candidate.length - maxMultiSortCount);
          } else {
            next = candidate;
          }
        } else {
          const current = prev[existingIdx];
          if (current.order === "asc") {
            next = prev.map((item, idx) =>
              idx === existingIdx ? { ...item, order: "desc" } : item
            );
          } else if (allowUnsort) {
            next = prev.filter((_, idx) => idx !== existingIdx);
          } else {
            next = prev.map((item, idx) =>
              idx === existingIdx ? { ...item, order: "asc" } : item
            );
          }
        }
      } else {
        const primary = prev[0];
        if (!primary || primary.key !== columnKey) {
          next = [{ key: columnKey, order: "asc" }];
        } else if (primary.order === "asc") {
          next = [{ key: columnKey, order: "desc" }];
        } else if (allowUnsort) {
          next = [];
        } else {
          next = [{ key: columnKey, order: "asc" }];
        }
      }

      sortsRef.current = next;
      setSortsState(next);
      emitChange(next);
    },
    [enabled, multiEnabled, maxMultiSortCount, allowUnsort, emitChange]
  );

  const setSorting = useCallback(
    (newSortBy: string | null, newSortOrder: SortDirection) => {
      const next: SortItem[] =
        newSortBy && newSortOrder ? [{ key: newSortBy, order: newSortOrder }] : [];
      setSortsState(next);
      emitChange(next);
    },
    [emitChange]
  );

  const setMultiSorting = useCallback(
    (nextSorts: SortItem[]) => {
      const sanitized = (nextSorts || [])
        .filter((s) => Boolean(s?.key) && (s.order === "asc" || s.order === "desc"))
        .map((s) => ({ key: String(s.key), order: s.order }));
      setSortsState(sanitized);
      emitChange(sanitized);
    },
    [emitChange]
  );

  const resetSorting = useCallback(() => {
    setSortsState([]);
    emitChange([]);
  }, [emitChange]);

  return {
    enabled,
    multiEnabled,
    sortBy,
    sortOrder,
    sorts,
    toggleSort,
    setSorting,
    setMultiSorting,
    resetSorting,
    sortingConfig,
  };
}
