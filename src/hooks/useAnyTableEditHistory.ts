import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import {
  CellEditHistoryEntry,
  CellEditParams,
  UndoRedoConfig,
} from "../types/table.types";

export interface UseAnyTableEditHistoryParams<TData = any> {
  rows: TData[];
  onCellEdit?: (params: CellEditParams<TData>) => Promise<void | boolean> | void | boolean;
  config?: boolean | UndoRedoConfig;
}

export function useAnyTableEditHistory<TData = any>({
  rows,
  onCellEdit,
  config,
}: UseAnyTableEditHistoryParams<TData>) {
  const historyConfig = useMemo<UndoRedoConfig>(() => {
    if (typeof config === "object" && config !== null) return config;
    return {};
  }, [config]);

  const enabled = Boolean(
    onCellEdit &&
      (typeof config === "object" && config !== null
        ? config.enabled !== false
        : config !== false)
  );

  const maxHistory = historyConfig.maxHistory ?? 50;
  const highlightDuration = historyConfig.highlightDuration ?? 1600;
  const showToolbarButtons =
    enabled &&
    (historyConfig.showToolbarButtons !== undefined
      ? historyConfig.showToolbarButtons
      : true);

  const [undoStack, setUndoStack] = useState<CellEditHistoryEntry<TData>[]>([]);
  const [redoStack, setRedoStack] = useState<CellEditHistoryEntry<TData>[]>([]);
  const [optimisticEdits, setOptimisticEdits] = useState<
    Record<string, Record<string, any>>
  >({});
  const [highlightedCells, setHighlightedCells] = useState<Record<string, boolean>>({});

  const highlightTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const onCellEditRef = useRef(onCellEdit);
  onCellEditRef.current = onCellEdit;
  const undoStackRef = useRef(undoStack);
  undoStackRef.current = undoStack;
  const redoStackRef = useRef(redoStack);
  redoStackRef.current = redoStack;

  // Clear optimistic edits only when the external rows array reference changes
  useEffect(() => {
    setOptimisticEdits({});
  }, [rows]);

  // Cleanup highlight timers on unmount
  useEffect(() => {
    return () => {
      Object.values(highlightTimersRef.current).forEach((timer) => clearTimeout(timer));
    };
  }, []);

  const flashCell = useCallback(
    (rowKey: string | number, columnKey: string) => {
      const cellId = `${String(rowKey)}::${columnKey}`;
      if (highlightTimersRef.current[cellId]) {
        clearTimeout(highlightTimersRef.current[cellId]);
      }
      setHighlightedCells((prev) => ({ ...prev, [cellId]: true }));
      highlightTimersRef.current[cellId] = setTimeout(() => {
        setHighlightedCells((prev) => {
          const next = { ...prev };
          delete next[cellId];
          return next;
        });
        delete highlightTimersRef.current[cellId];
      }, highlightDuration);
    },
    [highlightDuration]
  );

  const commitEdit = useCallback(
    async (params: CellEditParams<TData>): Promise<void | boolean> => {
      if (!onCellEditRef.current) return false;
      const result = await onCellEditRef.current(params);
      if (result === false) {
        return false;
      }

      setOptimisticEdits((prev) => ({
        ...prev,
        [String(params.rowKey)]: {
          ...(prev[String(params.rowKey)] || {}),
          [params.columnKey]: params.newValue,
        },
      }));
      flashCell(params.rowKey, params.columnKey);

      if (enabled) {
        const entry: CellEditHistoryEntry<TData> = {
          row: params.row,
          rowKey: params.rowKey,
          columnKey: params.columnKey,
          oldValue: params.oldValue,
          newValue: params.newValue,
          rowIndex: params.rowIndex,
          timestamp: Date.now(),
        };
        setUndoStack((prev) => {
          const next = [...prev, entry];
          return next.length > maxHistory ? next.slice(next.length - maxHistory) : next;
        });
        setRedoStack([]);
      }

      return result;
    },
    [enabled, maxHistory, flashCell]
  );

  const undoEdit = useCallback(async (): Promise<boolean> => {
    const stack = undoStackRef.current;
    if (!enabled || !onCellEditRef.current || stack.length === 0) return false;

    const entry = stack[stack.length - 1];
    const result = await onCellEditRef.current({
      row: entry.row,
      rowKey: entry.rowKey,
      columnKey: entry.columnKey,
      oldValue: entry.newValue,
      newValue: entry.oldValue,
      rowIndex: entry.rowIndex,
    });
    if (result === false) return false;

    setOptimisticEdits((prev) => ({
      ...prev,
      [String(entry.rowKey)]: {
        ...(prev[String(entry.rowKey)] || {}),
        [entry.columnKey]: entry.oldValue,
      },
    }));
    flashCell(entry.rowKey, entry.columnKey);
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, entry]);
    return true;
  }, [enabled, flashCell]);

  const redoEdit = useCallback(async (): Promise<boolean> => {
    const stack = redoStackRef.current;
    if (!enabled || !onCellEditRef.current || stack.length === 0) return false;

    const entry = stack[stack.length - 1];
    const result = await onCellEditRef.current({
      row: entry.row,
      rowKey: entry.rowKey,
      columnKey: entry.columnKey,
      oldValue: entry.oldValue,
      newValue: entry.newValue,
      rowIndex: entry.rowIndex,
    });
    if (result === false) return false;

    setOptimisticEdits((prev) => ({
      ...prev,
      [String(entry.rowKey)]: {
        ...(prev[String(entry.rowKey)] || {}),
        [entry.columnKey]: entry.newValue,
      },
    }));
    flashCell(entry.rowKey, entry.columnKey);
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, entry]);
    return true;
  }, [enabled, flashCell]);

  const clearEditHistory = useCallback(() => {
    setUndoStack([]);
    setRedoStack([]);
  }, []);

  return {
    enabled,
    showToolbarButtons,
    optimisticEdits,
    highlightedCells,
    canUndo: undoStack.length > 0,
    canRedo: redoStack.length > 0,
    editHistoryLength: undoStack.length,
    commitEdit,
    undoEdit,
    redoEdit,
    clearEditHistory,
  };
}
