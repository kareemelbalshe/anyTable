import { useState, useEffect, useCallback } from "react";
import { ColumnDef } from "../types/column.types";
import { CellEditParams } from "../types/table.types";
import { TableMessages, enMessages } from "../i18n";
import { getNestedValue } from "../adapters/objectUtils";

/**
 * Applies optimistic cell edits (supporting dot-notation keys like `"customer.name"`)
 * without mutating the source row object.
 */
export function applyOptimisticOverrides<TData>(
  row: TData,
  overrides?: Record<string, any>
): TData {
  if (!overrides) return row;
  const clone: any = { ...(row as any) };
  for (const [key, val] of Object.entries(overrides)) {
    if (!key.includes(".")) {
      clone[key] = val;
    } else {
      const parts = key.split(".");
      let curr = clone;
      for (let i = 0; i < parts.length - 1; i++) {
        const part = parts[i];
        curr[part] =
          curr[part] && typeof curr[part] === "object" ? { ...curr[part] } : {};
        curr = curr[part];
      }
      curr[parts[parts.length - 1]] = val;
    }
  }
  return clone;
}

export interface UseInlineCellEditParams<TData = any> {
  rows: TData[];
  onCellEdit?: (params: CellEditParams<TData>) => Promise<void | boolean> | void | boolean;
  externalOptimisticEdits?: Record<string, Record<string, any>>;
  messages?: TableMessages;
}

/**
 * Shared inline cell editing state machine used by both desktop `TableBody`
 * and mobile `TableCardList` so validation, coercion, errors, and optimistic UI
 * stay 100% consistent.
 */
export function useInlineCellEdit<TData = any>({
  rows,
  onCellEdit,
  externalOptimisticEdits,
  messages = enMessages,
}: UseInlineCellEditParams<TData>) {
  const [editingCell, setEditingCell] = useState<{
    rowKey: string | number;
    colKey: string;
  } | null>(null);
  const [editValue, setEditValue] = useState<any>("");
  const [editError, setEditError] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState<boolean>(false);
  const [optimisticEditsState, setOptimisticEditsState] = useState<
    Record<string, Record<string, any>>
  >({});

  const optimisticEdits = externalOptimisticEdits ?? optimisticEditsState;

  useEffect(() => {
    if (!externalOptimisticEdits) {
      setOptimisticEditsState({});
    }
  }, [rows, externalOptimisticEdits]);

  const cancelEdit = useCallback(() => {
    setEditingCell(null);
    setEditValue("");
    setEditError(null);
    setIsSavingEdit(false);
  }, []);

  const startEditing = useCallback(
    (rowKey: string | number, col: ColumnDef<TData>, currentValue: any) => {
      if (!onCellEdit || isSavingEdit) return;
      setEditingCell({ rowKey, colKey: String(col.key) });
      setEditValue(currentValue ?? "");
      setEditError(null);
    },
    [onCellEdit, isSavingEdit]
  );

  const commitEdit = useCallback(
    async (
      row: TData,
      rowKey: string | number,
      col: ColumnDef<TData>,
      rowIndex: number,
      rawNextValue?: any
    ) => {
      if (!onCellEdit || isSavingEdit) return;
      const colKey = String(col.key);
      const oldValue = getNestedValue(row, colKey);
      let nextValue = rawNextValue !== undefined ? rawNextValue : editValue;

      if (col.editType === "number" || col.type === "number" || col.type === "currency") {
        const parsed = Number(nextValue);
        if (nextValue !== "" && !isNaN(parsed)) {
          nextValue = parsed;
        }
      } else if (col.editType === "boolean" || col.type === "boolean") {
        nextValue =
          typeof nextValue === "boolean"
            ? nextValue
            : String(nextValue).toLowerCase() === "true";
      }

      if (nextValue === oldValue) {
        cancelEdit();
        return;
      }

      if (typeof col.validateEdit === "function") {
        const validationResult = col.validateEdit(nextValue, row);
        if (validationResult === false) {
          setEditError(messages.invalidValue);
          return;
        }
        if (typeof validationResult === "string" && validationResult.trim() !== "") {
          setEditError(validationResult);
          return;
        }
      }

      setIsSavingEdit(true);
      setEditError(null);
      try {
        const result = await onCellEdit({
          row,
          rowKey,
          columnKey: colKey,
          oldValue,
          newValue: nextValue,
          rowIndex,
        });
        if (result === false) {
          setEditError(messages.updateRejected);
          setIsSavingEdit(false);
          return;
        }
        if (!externalOptimisticEdits) {
          setOptimisticEditsState((prev) => ({
            ...prev,
            [String(rowKey)]: {
              ...(prev[String(rowKey)] || {}),
              [colKey]: nextValue,
            },
          }));
        }
        setEditingCell(null);
        setEditError(null);
      } catch (err: any) {
        setEditError(err?.message || messages.saveFailed);
      } finally {
        setIsSavingEdit(false);
      }
    },
    [onCellEdit, isSavingEdit, editValue, cancelEdit, externalOptimisticEdits, messages]
  );

  return {
    editingCell,
    editValue,
    setEditValue,
    editError,
    setEditError,
    isSavingEdit,
    optimisticEdits,
    startEditing,
    cancelEdit,
    commitEdit,
  };
}
