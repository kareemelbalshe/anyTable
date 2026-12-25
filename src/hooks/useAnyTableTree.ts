import { useState, useMemo, useCallback, useRef } from "react";
import { TreeDataConfig } from "../types/table.types";
import {
  collectTreeKeysUpToDepth,
  flattenVisibleTree,
} from "../adapters/treeAdapter";

export interface UseAnyTableTreeParams<TData = any> {
  config?: boolean | TreeDataConfig<TData>;
  rows: TData[];
  rowKeyResolver: (row: TData, index: number) => string | number;
}

export function useAnyTableTree<TData = any>({
  config,
  rows,
  rowKeyResolver,
}: UseAnyTableTreeParams<TData>) {
  const treeConfig = useMemo<TreeDataConfig<TData>>(() => {
    if (typeof config === "object" && config !== null) return config;
    return {};
  }, [config]);

  const enabled = useMemo(() => {
    if (typeof config === "object" && config !== null) {
      return config.enabled !== false;
    }
    return Boolean(config);
  }, [config]);

  const childrenKey = String(treeConfig.childrenKey || "children");
  const indentSize = treeConfig.indentSize ?? 24;

  const [expandedKeys, setExpandedKeys] = useState<Set<string | number>>(() => {
    if (!enabled) return new Set();
    if (treeConfig.defaultExpandedKeys && treeConfig.defaultExpandedKeys.length > 0) {
      return new Set(treeConfig.defaultExpandedKeys);
    }
    if (treeConfig.defaultExpandedDepth && treeConfig.defaultExpandedDepth > 0) {
      return new Set(
        collectTreeKeysUpToDepth(
          rows,
          rowKeyResolver,
          childrenKey,
          treeConfig.defaultExpandedDepth
        )
      );
    }
    return new Set();
  });
  const expandedKeysRef = useRef<Set<string | number>>(expandedKeys);
  expandedKeysRef.current = expandedKeys;

  const [loadingKeys, setLoadingKeys] = useState<Set<string | number>>(
    () => new Set()
  );
  const [loadedChildrenMap, setLoadedChildrenMap] = useState<
    Record<string, TData[]>
  >({});

  const configRef = useRef(treeConfig);
  configRef.current = treeConfig;

  const flattened = useMemo(() => {
    if (!enabled) {
      return {
        items: null,
        flatVisibleRows: rows,
        allExpandableKeys: [] as (string | number)[],
      };
    }
    return flattenVisibleTree(
      rows,
      expandedKeys,
      loadingKeys,
      loadedChildrenMap,
      rowKeyResolver,
      childrenKey,
      treeConfig.hasChildren
    );
  }, [
    enabled,
    rows,
    expandedKeys,
    loadingKeys,
    loadedChildrenMap,
    rowKeyResolver,
    childrenKey,
    treeConfig.hasChildren,
  ]);

  const toggleTreeNode = useCallback(
    async (key: string | number, row?: TData) => {
      if (!enabled) return;

      const isCurrentlyExpanded = expandedKeysRef.current.has(key);
      if (isCurrentlyExpanded) {
        const next = new Set(expandedKeysRef.current);
        next.delete(key);
        expandedKeysRef.current = next;
        setExpandedKeys(next);
        configRef.current.onTreeExpandChange?.(Array.from(next));
        return;
      }

      // Lazy load children when onLoadChildren is configured and children not yet loaded
      const targetRow =
        row ??
        flattened.flatVisibleRows.find(
          (r, idx) => rowKeyResolver(r, idx) === key
        );
      const inlineChildren = (targetRow as any)?.[childrenKey];
      const alreadyLoaded =
        (Array.isArray(inlineChildren) && inlineChildren.length > 0) ||
        Boolean(loadedChildrenMap[String(key)]);

      if (
        !alreadyLoaded &&
        targetRow &&
        typeof configRef.current.onLoadChildren === "function"
      ) {
        setLoadingKeys((prev) => {
          const next = new Set(prev);
          next.add(key);
          return next;
        });
        try {
          const children = await configRef.current.onLoadChildren(targetRow);
          setLoadedChildrenMap((prev) => ({
            ...prev,
            [String(key)]: Array.isArray(children) ? children : [],
          }));
        } finally {
          setLoadingKeys((prev) => {
            const next = new Set(prev);
            next.delete(key);
            return next;
          });
        }
      }

      const next = new Set(expandedKeysRef.current);
      next.add(key);
      expandedKeysRef.current = next;
      setExpandedKeys(next);
      configRef.current.onTreeExpandChange?.(Array.from(next));
    },
    [enabled, flattened.flatVisibleRows, rowKeyResolver, childrenKey, loadedChildrenMap]
  );

  const expandAllTreeRows = useCallback(() => {
    if (!enabled) return;
    // Iteratively collect all nested expandable keys
    const allKeys: (string | number)[] = [];
    const walk = (list: TData[]) => {
      for (let i = 0; i < list.length; i++) {
        const node = list[i] as any;
        const key = rowKeyResolver(node, i);
        const children =
          loadedChildrenMap[String(key)] ??
          (Array.isArray(node?.[childrenKey]) ? node[childrenKey] : undefined);
        if (children && children.length > 0) {
          allKeys.push(key);
          walk(children);
        }
      }
    };
    walk(rows);
    const next = new Set(allKeys);
    setExpandedKeys(next);
    configRef.current.onTreeExpandChange?.(allKeys);
  }, [enabled, rows, rowKeyResolver, childrenKey, loadedChildrenMap]);

  const collapseAllTreeRows = useCallback(() => {
    setExpandedKeys(new Set());
    configRef.current.onTreeExpandChange?.([]);
  }, []);

  const expandedKeyList = useMemo(
    () => Array.from(expandedKeys),
    [expandedKeys]
  );

  return {
    enabled,
    childrenKey,
    indentSize,
    expandedKeys,
    expandedKeyList,
    loadingKeys,
    renderItems: flattened.items,
    flatVisibleRows: flattened.flatVisibleRows,
    allExpandableKeys: flattened.allExpandableKeys,
    toggleTreeNode,
    expandAllTreeRows,
    collapseAllTreeRows,
  };
}
