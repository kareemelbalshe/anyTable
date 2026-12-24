import { SortItem } from "../types/column.types";
import { RowRenderItem } from "./groupingAdapter";
import { sortRowsMulti } from "./sortAdapter";

/**
 * Recursively filters a tree preserving any parent node whose own content
 * OR any descendant matches the predicate.
 */
export function filterTreeRows<TData = any>(
  nodes: TData[],
  predicate: (node: TData) => boolean,
  childrenKey = "children"
): TData[] {
  if (!nodes || nodes.length === 0) return nodes;

  const result: TData[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i] as any;
    const children: TData[] | undefined = Array.isArray(node?.[childrenKey])
      ? node[childrenKey]
      : undefined;

    const selfMatches = predicate(node);
    const filteredChildren =
      children && children.length > 0
        ? filterTreeRows(children, predicate, childrenKey)
        : undefined;

    if (selfMatches || (filteredChildren && filteredChildren.length > 0)) {
      if (children) {
        result.push({
          ...node,
          [childrenKey]: filteredChildren ?? [],
        });
      } else {
        result.push(node);
      }
    }
  }
  return result;
}

/**
 * Recursively sorts sibling nodes at every depth of a tree using multi-column sorting.
 */
export function sortTreeRows<TData = any>(
  nodes: TData[],
  sorts: SortItem[],
  childrenKey = "children",
  comparators?: Record<string, ((a: TData, b: TData) => number) | undefined>
): TData[] {
  if (!nodes || nodes.length === 0 || !sorts || sorts.length === 0) return nodes;

  const sortedLevel = sortRowsMulti(nodes, sorts, comparators);
  return sortedLevel.map((node: any) => {
    const children = node?.[childrenKey];
    if (Array.isArray(children) && children.length > 0) {
      return {
        ...node,
        [childrenKey]: sortTreeRows(children, sorts, childrenKey, comparators),
      };
    }
    return node;
  });
}

/**
 * Collects node keys up to the given depth for initial tree expansion.
 */
export function collectTreeKeysUpToDepth<TData = any>(
  nodes: TData[],
  rowKeyResolver: (row: TData, index: number) => string | number,
  childrenKey = "children",
  maxDepth = 0,
  currentDepth = 0,
  acc: (string | number)[] = []
): (string | number)[] {
  if (!nodes || nodes.length === 0 || currentDepth >= maxDepth) return acc;

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i] as any;
    const children = node?.[childrenKey];
    if (Array.isArray(children) && children.length > 0) {
      const key = rowKeyResolver(node, i);
      acc.push(key);
      collectTreeKeysUpToDepth(
        children,
        rowKeyResolver,
        childrenKey,
        maxDepth,
        currentDepth + 1,
        acc
      );
    }
  }
  return acc;
}

/**
 * Flattens visible tree nodes into render items with depth & expansion metadata.
 */
export function flattenVisibleTree<TData = any>(
  nodes: TData[],
  expandedKeys: Set<string | number>,
  loadingKeys: Set<string | number>,
  loadedChildrenMap: Record<string, TData[]>,
  rowKeyResolver: (row: TData, index: number) => string | number,
  childrenKey = "children",
  hasChildrenFn?: (row: TData) => boolean
): {
  items: RowRenderItem<TData>[];
  flatVisibleRows: TData[];
  allExpandableKeys: (string | number)[];
} {
  const items: RowRenderItem<TData>[] = [];
  const flatVisibleRows: TData[] = [];
  const allExpandableKeys: (string | number)[] = [];
  let runningIndex = 0;

  const visit = (list: TData[], depth: number) => {
    for (let i = 0; i < list.length; i++) {
      const node = list[i] as any;
      const key = rowKeyResolver(node, i);
      const inlineChildren = Array.isArray(node?.[childrenKey])
        ? (node[childrenKey] as TData[])
        : undefined;
      const lazyChildren = loadedChildrenMap[String(key)];
      const children = lazyChildren ?? inlineChildren;
      const hasChildren = Boolean(
        (children && children.length > 0) ||
          (typeof hasChildrenFn === "function" && hasChildrenFn(node))
      );

      if (hasChildren) {
        allExpandableKeys.push(key);
      }

      const isTreeExpanded = Boolean(hasChildren && expandedKeys.has(key));
      const isTreeLoading = Boolean(loadingKeys.has(key));

      items.push({
        kind: "row",
        row: node,
        dataIndex: runningIndex++,
        depth,
        hasChildren,
        isTreeExpanded,
        isTreeLoading,
      });
      flatVisibleRows.push(node);

      if (isTreeExpanded && children && children.length > 0) {
        visit(children, depth + 1);
      }
    }
  };

  visit(nodes, 0);

  return { items, flatVisibleRows, allExpandableKeys };
}
