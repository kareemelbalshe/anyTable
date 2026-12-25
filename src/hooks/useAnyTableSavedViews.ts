import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { SavedViewsConfig, SavedViewState, TableSavedView } from "../types/table.types";

export interface UseAnyTableSavedViewsParams {
  config?: boolean | SavedViewsConfig;
  fallbackStorageKey?: string;
}

const VIEWS_STORAGE_PREFIX = "anytable_views_";

function readStoredViews(storageKey?: string): TableSavedView[] {
  if (!storageKey || typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(`${VIEWS_STORAGE_PREFIX}${storageKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (item): item is TableSavedView =>
          Boolean(item && typeof item.id === "string" && typeof item.name === "string" && item.state)
      );
    }
  } catch {
    // Ignore storage read errors
  }
  return [];
}

function writeStoredViews(storageKey?: string, views?: TableSavedView[]): void {
  if (!storageKey || typeof window === "undefined") return;
  try {
    if (!views || views.length === 0) {
      window.localStorage.removeItem(`${VIEWS_STORAGE_PREFIX}${storageKey}`);
    } else {
      window.localStorage.setItem(
        `${VIEWS_STORAGE_PREFIX}${storageKey}`,
        JSON.stringify(views)
      );
    }
  } catch {
    // Ignore storage write errors
  }
}

export function useAnyTableSavedViews({
  config,
  fallbackStorageKey,
}: UseAnyTableSavedViewsParams = {}) {
  const viewsConfig = useMemo<SavedViewsConfig>(() => {
    if (typeof config === "object" && config !== null) return config;
    return {};
  }, [config]);

  const enabled = useMemo(() => {
    if (typeof config === "object" && config !== null) {
      return config.enabled !== false;
    }
    return Boolean(config);
  }, [config]);

  const storageKey = viewsConfig.storageKey ?? fallbackStorageKey;
  const allowCreate = viewsConfig.allowCreate !== false;

  const presets = useMemo<TableSavedView[]>(
    () =>
      (viewsConfig.presets || []).map((p) => ({
        ...p,
        isPreset: true,
      })),
    [viewsConfig.presets]
  );

  const [customViews, setCustomViews] = useState<TableSavedView[]>(() =>
    enabled ? readStoredViews(storageKey) : []
  );
  const customViewsRef = useRef<TableSavedView[]>(customViews);
  customViewsRef.current = customViews;
  const [activeViewId, setActiveViewId] = useState<string | null>(
    () => (enabled ? viewsConfig.defaultViewId || null : null)
  );

  useEffect(() => {
    if (!enabled || !storageKey) return;
    setCustomViews(readStoredViews(storageKey));
  }, [enabled, storageKey]);

  const views = useMemo<TableSavedView[]>(
    () => [...presets, ...customViews],
    [presets, customViews]
  );

  const configRef = useRef(viewsConfig);
  configRef.current = viewsConfig;

  const saveView = useCallback(
    (name: string, stateSnapshot: SavedViewState): TableSavedView | null => {
      const trimmed = name.trim();
      if (!trimmed) return null;

      const newView: TableSavedView = {
        id: `view_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: trimmed,
        isPreset: false,
        state: {
          search: stateSnapshot.search,
          filters: stateSnapshot.filters ? { ...stateSnapshot.filters } : {},
          sorts: stateSnapshot.sorts ? stateSnapshot.sorts.map((s) => ({ ...s })) : [],
          hiddenColumns: stateSnapshot.hiddenColumns ? [...stateSnapshot.hiddenColumns] : [],
          columnOrder: stateSnapshot.columnOrder ? [...stateSnapshot.columnOrder] : [],
          columnWidths: stateSnapshot.columnWidths ? { ...stateSnapshot.columnWidths } : {},
          groupBy: stateSnapshot.groupBy ?? null,
        },
      };

      const next = [...customViewsRef.current, newView];
      customViewsRef.current = next;
      setCustomViews(next);
      writeStoredViews(storageKey, next);
      configRef.current.onViewsChange?.([...presets, ...next]);
      setActiveViewId(newView.id);
      configRef.current.onViewChange?.(newView);
      return newView;
    },
    [storageKey, presets]
  );

  const deleteView = useCallback(
    (viewId: string) => {
      const next = customViewsRef.current.filter((v) => v.id !== viewId);
      customViewsRef.current = next;
      setCustomViews(next);
      writeStoredViews(storageKey, next);
      configRef.current.onViewsChange?.([...presets, ...next]);
      setActiveViewId((curr) => (curr === viewId ? null : curr));
    },
    [storageKey, presets]
  );

  const resolveView = useCallback(
    (viewId: string | null): TableSavedView | null => {
      if (!viewId) {
        setActiveViewId(null);
        configRef.current.onViewChange?.(null);
        return null;
      }
      const found = views.find((v) => v.id === viewId) || null;
      setActiveViewId(found ? found.id : null);
      configRef.current.onViewChange?.(found);
      return found;
    },
    [views]
  );

  return {
    enabled,
    allowCreate,
    views,
    customViews,
    activeViewId,
    setActiveViewId,
    resolveView,
    saveView,
    deleteView,
    defaultViewId: viewsConfig.defaultViewId || null,
  };
}
