import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { ColumnFiltersConfig } from "../types/table.types";
import { cleanActiveFilters } from "../adapters/columnFilterAdapter";

export interface UseAnyTableColumnFiltersParams {
  config?: boolean | ColumnFiltersConfig;
  debounceMs?: number;
}

export function useAnyTableColumnFilters({
  config,
  debounceMs = 250,
}: UseAnyTableColumnFiltersParams = {}) {
  const filtersConfig = useMemo<ColumnFiltersConfig>(() => {
    if (typeof config === "object" && config !== null) return config;
    return {};
  }, [config]);

  const enabled = useMemo(() => {
    if (typeof config === "object" && config !== null) {
      return config.enabled !== false;
    }
    return Boolean(config);
  }, [config]);

  const [filters, setFilters] = useState<Record<string, any>>(
    () => filtersConfig.defaultFilters || {}
  );
  const [debouncedFilters, setDebouncedFilters] = useState<Record<string, any>>(
    () => cleanActiveFilters(filtersConfig.defaultFilters || {})
  );
  const defaultOpen =
    typeof config === "object" && config !== null ? config.defaultOpen : undefined;

  const [isFilterRowOpen, setIsFilterRowOpen] = useState<boolean>(() => {
    if (defaultOpen !== undefined) {
      return defaultOpen;
    }
    return Boolean(config);
  });

  const prevEnabledRef = useRef<boolean>(enabled);
  useEffect(() => {
    if (!enabled) {
      if (prevEnabledRef.current) {
        prevEnabledRef.current = false;
        setIsFilterRowOpen(false);
      }
      return;
    }
    if (!prevEnabledRef.current) {
      prevEnabledRef.current = true;
      setIsFilterRowOpen(defaultOpen ?? true);
    }
  }, [enabled, defaultOpen]);

  const onFilterChangeRef = useRef(filtersConfig.onFilterChange);
  onFilterChangeRef.current = filtersConfig.onFilterChange;

  useEffect(() => {
    const cleaned = cleanActiveFilters(filters);
    const timer = setTimeout(() => {
      setDebouncedFilters(cleaned);
      onFilterChangeRef.current?.(cleaned);
    }, debounceMs);

    return () => clearTimeout(timer);
  }, [filters, debounceMs]);

  const setColumnFilter = useCallback((key: string, value: any) => {
    setFilters((prev) => {
      const next = { ...prev };
      if (value === undefined || value === null || value === "") {
        delete next[key];
      } else {
        next[key] = value;
      }
      return next;
    });
  }, []);

  const setAllColumnFilters = useCallback((nextFilters: Record<string, any>) => {
    const cleaned = cleanActiveFilters(nextFilters);
    setFilters(cleaned);
    setDebouncedFilters(cleaned);
    onFilterChangeRef.current?.(cleaned);
  }, []);

  const clearColumnFilters = useCallback(() => {
    setFilters({});
    setDebouncedFilters({});
    onFilterChangeRef.current?.({});
  }, []);

  const toggleFilterRow = useCallback(() => {
    setIsFilterRowOpen((prev) => !prev);
  }, []);

  const activeFilters = useMemo(() => cleanActiveFilters(filters), [filters]);
  const activeFilterCount = useMemo(
    () => Object.keys(activeFilters).length,
    [activeFilters]
  );

  return {
    enabled,
    mode: filtersConfig.mode || "auto",
    showClearAll: filtersConfig.showClearAll !== false,
    filters,
    activeFilters,
    debouncedActiveFilters: debouncedFilters,
    activeFilterCount,
    isFilterRowOpen,
    setIsFilterRowOpen,
    toggleFilterRow,
    setColumnFilter,
    setAllColumnFilters,
    clearColumnFilters,
  };
}
