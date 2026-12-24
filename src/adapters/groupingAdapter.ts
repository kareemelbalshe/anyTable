import { getNestedValue } from "./objectUtils";

export interface GroupRenderItem<TData = any> {
  kind: "group";
  groupKey: string;
  groupValue: any;
  rows: TData[];
  count: number;
  isCollapsed: boolean;
}

export interface RowRenderItem<TData = any> {
  kind: "row";
  row: TData;
  dataIndex: number;
  depth?: number;
  hasChildren?: boolean;
  isTreeExpanded?: boolean;
  isTreeLoading?: boolean;
}

export type TableRenderItem<TData = any> =
  | GroupRenderItem<TData>
  | RowRenderItem<TData>;

/**
 * Single-pass O(N) grouping builder preserving input sort order.
 * Collapsed groups omit their member row items so virtualization stays fast.
 */
export function buildGroupedRenderItems<TData = any>(
  rows: TData[],
  groupKeyField: string,
  collapsedGroups: Set<string>,
  uncategorizedLabel = "Uncategorized"
): { items: TableRenderItem<TData>[]; groupKeys: string[] } {
  const map = new Map<string, { value: any; rows: { row: TData; dataIndex: number }[] }>();

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rawVal = getNestedValue(row, groupKeyField);
    const isEmpty = rawVal === undefined || rawVal === null || rawVal === "";
    const groupKey = isEmpty ? "__anytable_uncategorized__" : String(rawVal);
    const groupValue = isEmpty ? uncategorizedLabel : rawVal;

    let bucket = map.get(groupKey);
    if (!bucket) {
      bucket = { value: groupValue, rows: [] };
      map.set(groupKey, bucket);
    }
    bucket.rows.push({ row, dataIndex: i });
  }

  const items: TableRenderItem<TData>[] = [];
  const groupKeys: string[] = [];

  map.forEach((bucket, groupKey) => {
    groupKeys.push(groupKey);
    const isCollapsed = collapsedGroups.has(groupKey);
    const groupRows = bucket.rows.map((entry) => entry.row);

    items.push({
      kind: "group",
      groupKey,
      groupValue: bucket.value,
      rows: groupRows,
      count: groupRows.length,
      isCollapsed,
    });

    if (!isCollapsed) {
      for (let i = 0; i < bucket.rows.length; i++) {
        const entry = bucket.rows[i];
        items.push({
          kind: "row",
          row: entry.row,
          dataIndex: entry.dataIndex,
        });
      }
    }
  });

  return { items, groupKeys };
}
