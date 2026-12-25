import { useState, useMemo, useCallback, useEffect } from "react";
import { ColumnDef } from "../types/column.types";
import { ColumnResizingConfig } from "../types/table.types";
import { getNestedValue } from "../adapters/objectUtils";

export interface UseAnyTableColumnResizingParams<TData = any> {
  columns: ColumnDef<TData>[];
  rows: TData[];
  config?: boolean | ColumnResizingConfig;
  fallbackStorageKey?: string;
}

const WIDTHS_STORAGE_PREFIX = "anytable_col_widths_";

function readStoredWidths(storageKey?: string): Record<string, number> | null {
  if (!storageKey || typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${WIDTHS_STORAGE_PREFIX}${storageKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const clean: Record<string, number> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === "number" && isFinite(v) && v > 0) {
          clean[k] = v;
        }
      }
      return clean;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function writeStoredWidths(
  storageKey?: string,
  widths?: Record<string, number>
): void {
  if (!storageKey || typeof window === "undefined") return;
  try {
    if (!widths || Object.keys(widths).length === 0) {
      window.localStorage.removeItem(`${WIDTHS_STORAGE_PREFIX}${storageKey}`);
    } else {
      window.localStorage.setItem(
        `${WIDTHS_STORAGE_PREFIX}${storageKey}`,
        JSON.stringify(widths)
      );
    }
  } catch {
    // Ignore storage write errors
  }
}

function parseNumericConstraint(val?: string | number): number | undefined {
  if (typeof val === "number" && isFinite(val)) return val;
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (trimmed.endsWith("px")) {
      const parsed = parseFloat(trimmed);
      if (!isNaN(parsed)) return parsed;
    }
  }
  return undefined;
}

function estimateTextPixelWidth(text: string, isHeader = false): number {
  let width = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0x0600 && code <= 0x06ff) {
      width += isHeader ? 8.5 : 7.8; // Arabic glyphs
    } else if (code > 255) {
      width += isHeader ? 10 : 9.5; // Wide/emoji/CJK
    } else if (text[i] === "i" || text[i] === "l" || text[i] === "1" || text[i] === ".") {
      width += isHeader ? 5.2 : 4.5;
    } else if (code >= 65 && code <= 90) {
      width += isHeader ? 9 : 8.5; // Uppercase Latin
    } else {
      width += isHeader ? 7.8 : 7.2;
    }
  }
  return width;
}

export function useAnyTableColumnResizing<TData = any>({
  columns,
  rows,
  config,
  fallbackStorageKey,
}: UseAnyTableColumnResizingParams<TData>) {
  const resizingConfig = useMemo<ColumnResizingConfig>(() => {
    if (typeof config === "object" && config !== null) return config;
    return {};
  }, [config]);

  const enabled = useMemo(() => {
    if (typeof config === "object" && config !== null) {
      return config.enabled !== false;
    }
    return Boolean(config);
  }, [config]);

  const storageKey = resizingConfig.storageKey ?? fallbackStorageKey;
  const minWidth = resizingConfig.minWidth ?? 60;
  const maxWidth = resizingConfig.maxWidth ?? 800;
  const autoFitOnDoubleClick = resizingConfig.autoFitOnDoubleClick !== false;

  const [columnWidths, setColumnWidthsState] = useState<Record<string, number>>(
    () => {
      if (!enabled) {
        return resizingConfig.defaultWidths ? { ...resizingConfig.defaultWidths } : {};
      }
      const stored = readStoredWidths(storageKey);
      if (stored) return stored;
      return resizingConfig.defaultWidths ? { ...resizingConfig.defaultWidths } : {};
    }
  );

  useEffect(() => {
    if (!enabled || !storageKey) return;
    const stored = readStoredWidths(storageKey);
    if (stored) {
      setColumnWidthsState(stored);
    }
  }, [enabled, storageKey]);

  const clampWidth = useCallback(
    (key: string, width: number): number => {
      const col = columns.find((c) => String(c.key) === key);
      const colMin = parseNumericConstraint(col?.minWidth);
      const colMax = parseNumericConstraint(col?.maxWidth);
      const effectiveMin = colMin !== undefined ? Math.max(minWidth, colMin) : minWidth;
      const effectiveMax = colMax !== undefined ? Math.min(maxWidth, colMax) : maxWidth;
      return Math.round(Math.max(effectiveMin, Math.min(effectiveMax, width)));
    },
    [columns, minWidth, maxWidth]
  );

  const commitWidths = useCallback(
    (nextWidths: Record<string, number>) => {
      writeStoredWidths(storageKey, nextWidths);
      resizingConfig.onResizeChange?.(nextWidths);
    },
    [storageKey, resizingConfig]
  );

  const setColumnWidth = useCallback(
    (key: string, width: number) => {
      const clamped = clampWidth(key, width);
      setColumnWidthsState((prev) => {
        const next = { ...prev, [key]: clamped };
        commitWidths(next);
        return next;
      });
    },
    [clampWidth, commitWidths]
  );

  const autoFitColumn = useCallback(
    (key: string, tableElement?: HTMLTableElement | null) => {
      const col = columns.find((c) => String(c.key) === key);
      if (!col || col.resizable === false) return;

      // 1. Estimate width from column header title + sort/grip icons
      const titleText =
        typeof col.title === "string" || typeof col.title === "number"
          ? String(col.title)
          : String(col.key);
      let measuredWidth = estimateTextPixelWidth(titleText, true) + 64;

      // 2. Estimate width from visible row values (also works reliably in jsdom)
      for (let i = 0; i < Math.min(rows.length, 200); i++) {
        const rawVal = getNestedValue(rows[i], col.key);
        if (rawVal === undefined || rawVal === null) continue;
        let text = "";
        if (typeof rawVal === "object") {
          try {
            text = Array.isArray(rawVal) ? rawVal.join(", ") : JSON.stringify(rawVal);
          } catch {
            text = String(rawVal);
          }
        } else {
          text = String(rawVal);
        }
        const candidate = estimateTextPixelWidth(text, false) + 40;
        if (candidate > measuredWidth) {
          measuredWidth = candidate;
        }
      }

      // 3. Measure actual rendered DOM cells when available in real browser
      if (tableElement && typeof tableElement.querySelectorAll === "function") {
        const escapedKey = key.replace(/"/g, '\\"');
        const cells = tableElement.querySelectorAll(`[data-col-key="${escapedKey}"]`);
        cells.forEach((cell) => {
          const el = cell as HTMLElement;
          if (el.scrollWidth > 0) {
            const candidate = el.scrollWidth + 16;
            if (candidate > measuredWidth) {
              measuredWidth = candidate;
            }
          }
        });
      }

      setColumnWidth(key, measuredWidth);
    },
    [columns, rows, setColumnWidth]
  );

  const resetColumnWidths = useCallback(() => {
    writeStoredWidths(storageKey, undefined);
    const defaults = resizingConfig.defaultWidths ? { ...resizingConfig.defaultWidths } : {};
    setColumnWidthsState(defaults);
    resizingConfig.onResizeChange?.(defaults);
  }, [storageKey, resizingConfig]);

  const isModified = useMemo(() => {
    if (!enabled) return false;
    return Object.keys(columnWidths).length > 0;
  }, [enabled, columnWidths]);

  return {
    enabled,
    minWidth,
    maxWidth,
    autoFitOnDoubleClick,
    columnWidths,
    setColumnWidth,
    autoFitColumn,
    resetColumnWidths,
    isModified,
  };
}
