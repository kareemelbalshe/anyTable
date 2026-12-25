import { useMemo } from "react";
import {
  AnyTableGlobalConfig,
  AnyTableProps,
  ColumnFiltersConfig,
  ColumnReorderingConfig,
  ColumnResizingConfig,
  ColumnVisibilityConfig,
  ExpandableConfig,
  ExportConfig,
  GroupByConfig,
  InfiniteScrollConfig,
  KeyboardNavigationConfig,
  PaginationConfig,
  ResponsiveConfig,
  ResponsiveMode,
  SavedViewsConfig,
  SearchConfig,
  SortingConfig,
  TableFeaturePreset,
  TableFeaturesConfig,
  TreeDataConfig,
  UndoRedoConfig,
  VirtualizedConfig,
} from "../types/table.types";

type FeaturePresetShape = Required<
  Pick<
    TableFeaturesConfig<any>,
    | "toolbar"
    | "header"
    | "search"
    | "sorting"
    | "multiSort"
    | "pagination"
    | "selection"
    | "actions"
    | "export"
    | "virtualization"
    | "columnResizing"
    | "autoColumns"
    | "columnVisibility"
    | "columnFilters"
    | "expandable"
    | "inlineEditing"
    | "bulkActions"
    | "summary"
    | "columnReordering"
    | "responsiveCards"
    | "grouping"
    | "savedViews"
    | "infiniteScroll"
    | "treeData"
    | "keyboardNavigation"
    | "print"
    | "undoRedo"
  >
>;

const BARE_PRESET: FeaturePresetShape = {
  toolbar: false,
  header: true,
  search: false,
  sorting: false,
  multiSort: false,
  pagination: false,
  selection: false,
  actions: false,
  export: false,
  virtualization: false,
  columnResizing: false,
  autoColumns: true,
  columnVisibility: false,
  columnFilters: false,
  expandable: false,
  inlineEditing: false,
  bulkActions: false,
  summary: false,
  columnReordering: false,
  responsiveCards: false,
  grouping: false,
  savedViews: false,
  infiniteScroll: false,
  treeData: false,
  keyboardNavigation: false,
  print: false,
  undoRedo: false,
};

const MINIMAL_PRESET: FeaturePresetShape = {
  ...BARE_PRESET,
  toolbar: true,
  actions: true,
};

const BASIC_PRESET: FeaturePresetShape = {
  ...MINIMAL_PRESET,
  sorting: true,
  multiSort: false,
  pagination: true,
};

const STANDARD_PRESET: FeaturePresetShape = {
  ...BARE_PRESET,
  toolbar: true,
  header: true,
  search: true,
  sorting: true,
  multiSort: true,
  pagination: true,
  actions: true,
  autoColumns: true,
  inlineEditing: true,
  bulkActions: true,
  summary: true,
  undoRedo: true,
};

const CRUD_PRESET: FeaturePresetShape = {
  ...STANDARD_PRESET,
  selection: true,
  columnFilters: true,
  columnVisibility: true,
  export: { csv: true },
  responsiveCards: true,
};

const ANALYTICS_PRESET: FeaturePresetShape = {
  ...STANDARD_PRESET,
  multiSort: true,
  columnFilters: true,
  columnVisibility: true,
  columnResizing: true,
  columnReordering: true,
  summary: true,
  export: { csv: true, excel: true, json: true },
  print: true,
  savedViews: true,
};

const ENTERPRISE_PRESET: FeaturePresetShape = {
  ...ANALYTICS_PRESET,
  selection: true,
  responsiveCards: true,
  keyboardNavigation: true,
  undoRedo: true,
  inlineEditing: true,
  bulkActions: true,
};

export const TABLE_FEATURE_PRESETS: Record<TableFeaturePreset, FeaturePresetShape> = {
  bare: BARE_PRESET,
  minimal: MINIMAL_PRESET,
  basic: BASIC_PRESET,
  standard: STANDARD_PRESET,
  crud: CRUD_PRESET,
  analytics: ANALYTICS_PRESET,
  enterprise: ENTERPRISE_PRESET,
};

export interface ResolvedTableFeatures<TData = any> {
  showToolbar: boolean;
  showHeader: boolean;
  autoColumns: boolean;
  search: boolean | SearchConfig<TData>;
  sorting: boolean | SortingConfig<TData>;
  multiSort: boolean;
  pagination: boolean | PaginationConfig;
  selectable: boolean;
  actionsEnabled: boolean;
  exportable: boolean | ExportConfig<TData>;
  virtualized: boolean | VirtualizedConfig;
  resizableColumns: boolean | ColumnResizingConfig;
  columnVisibility: boolean | ColumnVisibilityConfig;
  columnFilters: boolean | ColumnFiltersConfig;
  expandable: ExpandableConfig<TData> | undefined;
  inlineEditingEnabled: boolean;
  bulkActionsEnabled: boolean;
  showSummary: boolean;
  reorderableColumns: boolean | ColumnReorderingConfig;
  responsiveMode: ResponsiveMode | ResponsiveConfig<TData>;
  groupBy: ((keyof TData & string) | string) | GroupByConfig<TData> | null;
  savedViews: boolean | SavedViewsConfig;
  infiniteScroll: boolean | InfiniteScrollConfig;
  treeData: boolean | TreeDataConfig<TData>;
  keyboardNavigation: boolean | KeyboardNavigationConfig;
  printable: boolean;
  undoRedo: boolean | UndoRedoConfig;
}

function mergeDefined<T extends Record<string, any>>(
  base: T,
  override: Partial<T>
): T {
  const next = { ...base };
  for (const key of Object.keys(override) as (keyof T)[]) {
    if (override[key] !== undefined) {
      next[key] = override[key] as T[keyof T];
    }
  }
  return next;
}

function isFeatureEnabled(value: any): boolean {
  if (typeof value === "object" && value !== null) {
    return value.enabled !== false;
  }
  return Boolean(value);
}

/**
 * Resolves the effective feature configuration for an `<AnyTable>` or `useAnyTable()` instance.
 *
 * Two-category precedence rule (intentional for RBAC):
 * 1. **Behavioral Feature Props** (`search`, `sorting`, `pagination`, `selectable`, `exportable`,
 *    `virtualized`, `resizableColumns`, `reorderableColumns`, `responsiveMode`, `columnVisibility`,
 *    `columnFilters`, `savedViews`, `infiniteScroll`, `treeData`, `keyboardNavigation`, `printable`,
 *    `undoRedo`, `showToolbar`, `showHeader`, `showSummary`, `autoColumns`):
 *    Direct props on `<AnyTable>` always override `featurePreset` and `features`
 *    (so `<AnyTable features={false} search={true} />` enables search).
 * 2. **RBAC / Handler-Driven Feature Gates** (`actions`, `inlineEditing` / `onCellEdit`,
 *    `bulkActions`, `expandable`, `grouping` / `groupBy`):
 *    Passing `false` via `features` (globally on `<AnyTableConfigProvider>` or locally) or
 *    using `featurePreset="bare"` / `features={false}` disables the feature even if the handler/config
 *    prop is passed. Re-enable locally via `features={{ <key>: true }}`.
 *
 * Layer order (lowest → highest):
 * `standard` → `globalConfig.featurePreset` → `globalConfig.features`
 * → `props.featurePreset` → `props.features` → direct behavioral props.
 */
export function resolveTableFeatures<TData = any>(
  props: Partial<AnyTableProps<TData>>,
  globalConfig?: AnyTableGlobalConfig
): ResolvedTableFeatures<TData> {
  // 1. Base preset: standard (100% backward compatible)
  let acc: Record<string, any> = { ...TABLE_FEATURE_PRESETS.standard };

  // Track precedence-aware explicit gates for callback/data-driven features across global & local layers
  let expandableGatedOff = false;
  let groupingGatedOff = false;

  // 2. Global featurePreset
  if (globalConfig?.featurePreset && TABLE_FEATURE_PRESETS[globalConfig.featurePreset]) {
    acc = { ...TABLE_FEATURE_PRESETS[globalConfig.featurePreset] };
    const isBare = globalConfig.featurePreset === "bare";
    expandableGatedOff = isBare;
    groupingGatedOff = isBare;
  }

  // 3. Global features
  if (globalConfig?.features === false) {
    acc = { ...TABLE_FEATURE_PRESETS.bare };
    expandableGatedOff = true;
    groupingGatedOff = true;
  } else if (typeof globalConfig?.features === "object" && globalConfig.features !== null) {
    acc = mergeDefined(acc, globalConfig.features);
    if (globalConfig.features.expandable === false) {
      expandableGatedOff = true;
    } else if (globalConfig.features.expandable !== undefined) {
      expandableGatedOff = false;
    }
    if (
      globalConfig.features.grouping === false ||
      globalConfig.features.grouping === null
    ) {
      groupingGatedOff = true;
    } else if (globalConfig.features.grouping !== undefined) {
      groupingGatedOff = false;
    }
  }

  // 4. Local featurePreset
  if (props.featurePreset && TABLE_FEATURE_PRESETS[props.featurePreset]) {
    acc = { ...TABLE_FEATURE_PRESETS[props.featurePreset] };
    const isBare = props.featurePreset === "bare";
    expandableGatedOff = isBare;
    groupingGatedOff = isBare;
  }

  // 5. Local features
  const localFeaturesObj =
    typeof props.features === "object" && props.features !== null ? props.features : null;
  const allFeaturesDisabled = props.features === false;

  if (allFeaturesDisabled) {
    acc = { ...TABLE_FEATURE_PRESETS.bare };
    expandableGatedOff = true;
    groupingGatedOff = true;
  } else if (localFeaturesObj) {
    acc = mergeDefined(acc, localFeaturesObj);
    if (localFeaturesObj.expandable === false) {
      expandableGatedOff = true;
    } else if (localFeaturesObj.expandable !== undefined) {
      expandableGatedOff = false;
    }
    if (
      localFeaturesObj.grouping === false ||
      localFeaturesObj.grouping === null
    ) {
      groupingGatedOff = true;
    } else if (localFeaturesObj.grouping !== undefined) {
      groupingGatedOff = false;
    }
  }

  // Track whether pagination was explicitly specified anywhere
  const paginationExplicitlyConfigured =
    props.pagination !== undefined ||
    (localFeaturesObj !== null && localFeaturesObj.pagination !== undefined) ||
    (typeof globalConfig?.features === "object" &&
      globalConfig.features !== null &&
      globalConfig.features.pagination !== undefined);

  // 6. Direct prop overrides (when !== undefined)
  if (props.showToolbar !== undefined) acc.toolbar = props.showToolbar;
  if (props.showHeader !== undefined) acc.header = props.showHeader;
  if (props.showSummary !== undefined) acc.summary = props.showSummary;
  if (props.autoColumns !== undefined) acc.autoColumns = props.autoColumns;
  if (props.search !== undefined) acc.search = props.search;
  if (props.sorting !== undefined) acc.sorting = props.sorting;
  if (props.pagination !== undefined) acc.pagination = props.pagination;
  if (props.selectable !== undefined) acc.selection = props.selectable;
  if (props.exportable !== undefined) acc.export = props.exportable;
  if (props.virtualized !== undefined) acc.virtualization = props.virtualized;
  if (props.resizableColumns !== undefined) acc.columnResizing = props.resizableColumns;
  if (props.reorderableColumns !== undefined) acc.columnReordering = props.reorderableColumns;
  if (props.responsiveMode !== undefined) acc.responsiveCards = props.responsiveMode;
  if (props.columnVisibility !== undefined) acc.columnVisibility = props.columnVisibility;
  if (props.columnFilters !== undefined) acc.columnFilters = props.columnFilters;
  if (props.savedViews !== undefined) acc.savedViews = props.savedViews;
  if (props.infiniteScroll !== undefined) acc.infiniteScroll = props.infiniteScroll;
  if (props.treeData !== undefined) acc.treeData = props.treeData;
  if (props.keyboardNavigation !== undefined) acc.keyboardNavigation = props.keyboardNavigation;
  if (props.printable !== undefined) acc.print = props.printable;
  if (props.undoRedo !== undefined) acc.undoRedo = props.undoRedo;

  // Apply explicit `features={false}` and `features.<key>: false` gates for callback/data-driven features
  const actionsEnabled = Boolean(acc.actions);
  const inlineEditingEnabled = Boolean(acc.inlineEditing);
  const bulkActionsEnabled = Boolean(acc.bulkActions);

  // Expandable: gated off by global/local `bare` preset, `features={false}`, or `features={{ expandable: false }}`
  let expandable: ExpandableConfig<TData> | undefined;
  if (expandableGatedOff) {
    expandable = undefined;
  } else if (props.expandable !== undefined) {
    expandable = props.expandable;
  } else if (typeof acc.expandable === "object" && acc.expandable !== null) {
    expandable = acc.expandable;
  } else {
    expandable = undefined;
  }

  // GroupBy: gated off by global/local `bare` preset, `features={false}`, or `features={{ grouping: false | null }}`
  let groupBy: ((keyof TData & string) | string) | GroupByConfig<TData> | null;
  if (groupingGatedOff) {
    groupBy = null;
  } else if (props.groupBy !== undefined) {
    groupBy = props.groupBy;
  } else if (acc.grouping === false || acc.grouping === null || acc.grouping === undefined) {
    groupBy = null;
  } else if (acc.grouping === true) {
    groupBy = props.groupBy ?? null;
  } else {
    groupBy = acc.grouping;
  }

  // Normalize responsiveMode
  let responsiveMode: ResponsiveMode | ResponsiveConfig<TData>;
  if (acc.responsiveCards === true) {
    responsiveMode = "cards";
  } else if (acc.responsiveCards === false || acc.responsiveCards === undefined) {
    responsiveMode = "scroll";
  } else {
    responsiveMode = acc.responsiveCards;
  }

  // Sorting + multiSort coordination
  const multiSortFlag = Boolean(acc.multiSort);
  let resolvedSorting: boolean | SortingConfig<TData>;
  if (!acc.sorting) {
    resolvedSorting = false;
  } else if (typeof acc.sorting === "object" && acc.sorting !== null) {
    resolvedSorting =
      acc.sorting.multi !== undefined
        ? acc.sorting
        : { ...acc.sorting, multi: multiSortFlag };
  } else {
    resolvedSorting = multiSortFlag ? true : { enabled: true, multi: false };
  }

  // Infinite scroll & virtualization coordination with pagination
  const infiniteScrollEnabled =
    isFeatureEnabled(acc.infiniteScroll) ||
    (typeof acc.pagination === "object" &&
      acc.pagination !== null &&
      acc.pagination.mode === "infinite");
  const virtualRequested = isFeatureEnabled(acc.virtualization);

  let resolvedPagination: boolean | PaginationConfig;
  if (infiniteScrollEnabled) {
    resolvedPagination = false;
  } else if (virtualRequested && !paginationExplicitlyConfigured) {
    resolvedPagination = false;
  } else {
    resolvedPagination = acc.pagination ?? false;
  }

  // Undo/Redo requires inline editing to be enabled
  const resolvedUndoRedo: boolean | UndoRedoConfig = inlineEditingEnabled
    ? acc.undoRedo ?? false
    : false;

  return {
    showToolbar: Boolean(acc.toolbar),
    showHeader: Boolean(acc.header),
    autoColumns: Boolean(acc.autoColumns),
    search: acc.search ?? false,
    sorting: resolvedSorting,
    multiSort: multiSortFlag,
    pagination: resolvedPagination,
    selectable: Boolean(acc.selection),
    actionsEnabled,
    exportable: acc.export ?? false,
    virtualized: acc.virtualization ?? false,
    resizableColumns: acc.columnResizing ?? false,
    columnVisibility: acc.columnVisibility ?? false,
    columnFilters: acc.columnFilters ?? false,
    expandable,
    inlineEditingEnabled,
    bulkActionsEnabled,
    showSummary: Boolean(acc.summary),
    reorderableColumns: acc.columnReordering ?? false,
    responsiveMode,
    groupBy,
    savedViews: acc.savedViews ?? false,
    infiniteScroll: acc.infiniteScroll ?? false,
    treeData: acc.treeData ?? false,
    keyboardNavigation: acc.keyboardNavigation ?? false,
    printable: Boolean(acc.print),
    undoRedo: resolvedUndoRedo,
  };
}

/**
 * Memoized wrapper around `resolveTableFeatures` keyed ONLY on feature-relevant
 * props and `globalConfig`, so unrelated parent re-renders (`data`, `title`, callbacks)
 * keep the exact same object reference across renders.
 */
export function useResolvedTableFeatures<TData = any>(
  props: Partial<AnyTableProps<TData>>,
  globalConfig?: AnyTableGlobalConfig
): ResolvedTableFeatures<TData> {
  return useMemo(
    () => resolveTableFeatures<TData>(props, globalConfig),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      props.featurePreset,
      props.features,
      props.showToolbar,
      props.showHeader,
      props.showSummary,
      props.autoColumns,
      props.search,
      props.sorting,
      props.pagination,
      props.selectable,
      props.exportable,
      props.virtualized,
      props.resizableColumns,
      props.reorderableColumns,
      props.responsiveMode,
      props.columnVisibility,
      props.columnFilters,
      props.expandable,
      props.groupBy,
      props.savedViews,
      props.infiniteScroll,
      props.treeData,
      props.keyboardNavigation,
      props.printable,
      props.undoRedo,
      globalConfig,
    ]
  );
}
