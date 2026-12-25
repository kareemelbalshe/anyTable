import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { GroupByConfig } from "../types/table.types";
import { buildGroupedRenderItems } from "../adapters/groupingAdapter";

export interface UseAnyTableGroupingParams<TData = any> {
  groupBy?: ((keyof TData & string) | string) | GroupByConfig<TData> | null;
  rows: TData[];
  uncategorizedLabel?: string;
}

export function useAnyTableGrouping<TData = any>({
  groupBy,
  rows,
  uncategorizedLabel = "Uncategorized",
}: UseAnyTableGroupingParams<TData>) {
  const groupConfig = useMemo<GroupByConfig<TData> | null>(() => {
    if (!groupBy) return null;
    if (typeof groupBy === "string") {
      return { key: groupBy, showCount: true, showSubtotals: true };
    }
    return groupBy;
  }, [groupBy]);

  const propGroupKey = groupConfig?.key ? String(groupConfig.key) : null;
  const [groupByKey, setGroupByKeyState] = useState<string | null>(propGroupKey);

  useEffect(() => {
    setGroupByKeyState(propGroupKey);
  }, [propGroupKey]);

  const defaultCollapsed = Boolean(groupConfig?.defaultCollapsed);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(
    () => new Set(groupConfig?.defaultCollapsedGroups || [])
  );
  const collapsedGroupsRef = useRef<Set<string>>(collapsedGroups);
  collapsedGroupsRef.current = collapsedGroups;
  const initializedDefaultCollapseRef = useRef<string | null>(null);

  const groupConfigRef = useRef(groupConfig);
  groupConfigRef.current = groupConfig;

  const groupedResult = useMemo(() => {
    if (!groupByKey) {
      return { items: null, groupKeys: [] as string[] };
    }
    return buildGroupedRenderItems(
      rows,
      groupByKey,
      collapsedGroups,
      uncategorizedLabel
    );
  }, [rows, groupByKey, collapsedGroups, uncategorizedLabel]);

  // Apply defaultCollapsed=true once per active groupByKey
  useEffect(() => {
    if (!groupByKey) {
      initializedDefaultCollapseRef.current = null;
      return;
    }
    if (defaultCollapsed && initializedDefaultCollapseRef.current !== groupByKey && groupedResult.groupKeys.length > 0) {
      initializedDefaultCollapseRef.current = groupByKey;
      setCollapsedGroups(new Set(groupedResult.groupKeys));
    }
  }, [groupByKey, defaultCollapsed, groupedResult.groupKeys]);

  const setGroupBy = useCallback((nextKey: string | null) => {
    setGroupByKeyState(nextKey);
    setCollapsedGroups(new Set());
    initializedDefaultCollapseRef.current = null;
  }, []);

  const toggleGroup = useCallback((groupKey: string) => {
    const next = new Set(collapsedGroupsRef.current);
    if (next.has(groupKey)) {
      next.delete(groupKey);
    } else {
      next.add(groupKey);
    }
    collapsedGroupsRef.current = next;
    setCollapsedGroups(next);
    groupConfigRef.current?.onGroupCollapseChange?.(Array.from(next));
  }, []);

  const expandAllGroups = useCallback(() => {
    setCollapsedGroups(new Set());
    groupConfigRef.current?.onGroupCollapseChange?.([]);
  }, []);

  const collapseAllGroups = useCallback(() => {
    const all = new Set(groupedResult.groupKeys);
    setCollapsedGroups(all);
    groupConfigRef.current?.onGroupCollapseChange?.(Array.from(all));
  }, [groupedResult.groupKeys]);

  const collapsedGroupKeys = useMemo(
    () => Array.from(collapsedGroups),
    [collapsedGroups]
  );

  return {
    enabled: Boolean(groupByKey),
    groupByKey,
    groupConfig,
    collapsedGroups,
    collapsedGroupKeys,
    groupKeys: groupedResult.groupKeys,
    renderItems: groupedResult.items,
    setGroupBy,
    toggleGroup,
    expandAllGroups,
    collapseAllGroups,
  };
}
