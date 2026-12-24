import React from "react";
import { ColumnDef, SortDirection, SortItem } from "./column.types";
import { TableAction, SwitchAction } from "./action.types";
import { ApiConfig, ApiFetcherParams, PaginationMeta } from "./api.types";
import { AnyTableTheme, TablePreset } from "./theme.types";
import { TableMessages } from "../i18n";

export type ExportScope = "all" | "current-page" | "selected" | "auto";
export type ExportFormat = "csv" | "json" | "excel";

export interface ExportContext<TData = any> {
  format: ExportFormat;
  scope: ExportScope;
  search: string;
  sortBy: string | null;
  sortOrder: SortDirection;
  sorts?: SortItem[];
  filters?: Record<string, any>;
  params?: Record<string, any>;
  currentPageRows: TData[];
  selectedRows: TData[];
  selectedKeys: (string | number)[];
  totalRecords: number;
  columns: ColumnDef<TData>[];
  defaultExport: (rows: TData[], filename?: string) => void;
}

export interface ExportConfig<TData = any> {
  enabled?: boolean;
  csv?: boolean;
  json?: boolean;
  excel?: boolean;
  print?: boolean;
  filename?: string;

  /**
   * Default export scope:
   * - 'all': Exports all filtered rows (all matching client records, or calls fetchAllRows in server mode).
   * - 'current-page': Exports only the current page of visible rows.
   * - 'selected': Exports currently selected rows (falls back to all filtered if none selected).
   * - 'auto': In client mode exports 'all'; in server mode exports 'all' if fetchAllRows/onExport is provided, otherwise 'current-page'.
   * Defaults to 'auto'.
   */
  scope?: ExportScope;

  /**
   * For server-side pagination:
   * A function that fetches all matching filtered rows from the backend,
   * OR `true` to automatically invoke `api.fetcher` with all current search/sort/filter parameters without pagination limit (e.g. limit: totalRecords or all: true).
   * AnyTable takes care of generating the CSV/JSON with RTL & Excel BOM, column mapping, and triggering the file download.
   */
  fetchAllRows?: boolean | ((params: ApiFetcherParams) => Promise<TData[]> | TData[]);

  /**
   * Custom export handler for full control over export logic (e.g. triggering server-side CSV streaming, backend download URLs, or reporting).
   */
  onExport?: (
    format: ExportFormat,
    context: ExportContext<TData>
  ) => Promise<void> | void;

  /**
   * Whether to show multiple scope options in the export dropdown (e.g. All Filtered vs Current Page vs Selected).
   * Defaults to false.
   */
  showScopeOptions?: boolean;
}

export type RowKeyResolver<TData = any> =
  | (keyof TData & string)
  | string
  | ((row: TData, index: number) => string | number);

export interface SearchConfig<TData = any> {
  enabled?: boolean;
  mode?: "server" | "client" | "auto";
  param?: string;
  placeholder?: string;
  debounce?: number;
  filter?: (row: TData, searchValue: string) => boolean;
  searchableColumns?: (keyof TData | string)[];
}

export interface SortingConfig<TData = any> {
  enabled?: boolean;
  mode?: "server" | "client" | "auto";
  defaultSortBy?: keyof TData | string;
  defaultSortOrder?: "asc" | "desc";
  defaultSorts?: SortItem[];
  multi?: boolean;
  maxMultiSortCount?: number;
  sortByParam?: string;
  sortOrderParam?: string;
  sortsParam?: string;
  allowUnsort?: boolean;
}

export interface PaginationConfig {
  enabled?: boolean;
  mode?: "server" | "client" | "auto" | "infinite";
  pageParam?: string;
  pageSizeParam?: string;
  defaultPage?: number;
  defaultPageSize?: number;
  pageSizeOptions?: number[];
  showPageSizeSelector?: boolean;
  showTotalCount?: boolean;
}

export interface VirtualizedConfig {
  /**
   * Whether virtualization is enabled. Defaults to true when virtualized prop is provided.
   */
  enabled?: boolean;

  /**
   * Fixed or estimated height in pixels for each table row. Defaults to 48.
   */
  rowHeight?: number;

  /**
   * Max height of the scroll container in pixels (e.g. 520 or "600px"). Defaults to 520.
   */
  maxHeight?: number | string;

  /**
   * Number of rows to render outside visible viewport above and below. Defaults to 10.
   */
  overscan?: number;
}

export interface ColumnVisibilityConfig {
  enabled?: boolean;
  storageKey?: string;
  defaultHiddenColumns?: string[];
  onVisibilityChange?: (hiddenColumns: string[], visibleColumns: string[]) => void;
  allowReset?: boolean;
}

export interface ColumnReorderingConfig {
  enabled?: boolean;
  storageKey?: string;
  defaultOrder?: string[];
  onOrderChange?: (columnOrder: string[]) => void;
}

export interface ColumnResizingConfig {
  enabled?: boolean;
  storageKey?: string;
  minWidth?: number;
  maxWidth?: number;
  autoFitOnDoubleClick?: boolean;
  defaultWidths?: Record<string, number>;
  onResizeChange?: (widths: Record<string, number>) => void;
}

export type ResponsiveMode = "scroll" | "cards";

export interface ResponsiveCardRenderContext<TData = any> {
  columns: ColumnDef<TData>[];
  isSelected: boolean;
  isExpanded: boolean;
  onToggleSelect?: () => void;
  onToggleExpand?: () => void;
}

export interface ResponsiveConfig<TData = any> {
  mode?: ResponsiveMode;
  breakpoint?: number;
  alwaysCards?: boolean;
  renderCard?: (
    row: TData,
    index: number,
    context: ResponsiveCardRenderContext<TData>
  ) => React.ReactNode;
}

export interface GroupByConfig<TData = any> {
  key: (keyof TData & string) | string;
  label?: string;
  defaultCollapsed?: boolean;
  defaultCollapsedGroups?: string[];
  showCount?: boolean;
  showSubtotals?: boolean;
  renderGroupHeader?: (group: {
    groupKey: string;
    groupValue: any;
    rows: TData[];
    count: number;
    isCollapsed: boolean;
    toggleCollapse: () => void;
  }) => React.ReactNode;
  onGroupCollapseChange?: (collapsedKeys: string[]) => void;
}

export interface SavedViewState {
  search?: string;
  filters?: Record<string, any>;
  sorts?: SortItem[];
  hiddenColumns?: string[];
  columnOrder?: string[];
  columnWidths?: Record<string, number>;
  groupBy?: string | null;
}

export interface TableSavedView {
  id: string;
  name: string;
  icon?: React.ReactNode;
  isPreset?: boolean;
  state: SavedViewState;
}

export interface SavedViewsConfig {
  enabled?: boolean;
  storageKey?: string;
  presets?: TableSavedView[];
  defaultViewId?: string;
  allowCreate?: boolean;
  onViewChange?: (view: TableSavedView | null) => void;
  onViewsChange?: (views: TableSavedView[]) => void;
}

export interface InfiniteScrollConfig {
  enabled?: boolean;
  threshold?: number;
  maxHeight?: number | string;
  pageSize?: number;
  onLoadMore?: (meta: {
    loadedCount: number;
    page: number;
    nextCursor?: string | number | null;
  }) => void;
}

export interface TreeDataConfig<TData = any> {
  enabled?: boolean;
  childrenKey?: (keyof TData & string) | string;
  indentSize?: number;
  defaultExpandedDepth?: number;
  defaultExpandedKeys?: (string | number)[];
  onLoadChildren?: (row: TData) => Promise<TData[]>;
  hasChildren?: (row: TData) => boolean;
  onTreeExpandChange?: (expandedKeys: (string | number)[]) => void;
}

export interface KeyboardNavigationConfig {
  enabled?: boolean;
  enableCopy?: boolean;
  enableSpaceSelect?: boolean;
  enableEnterEdit?: boolean;
  onCopyCell?: (payload: {
    value: any;
    text: string;
    rowIndex: number;
    columnKey: string;
  }) => void;
}

export interface CellEditHistoryEntry<TData = any> {
  row: TData;
  rowKey: string | number;
  columnKey: string;
  oldValue: any;
  newValue: any;
  rowIndex: number;
  timestamp: number;
}

export interface UndoRedoConfig {
  enabled?: boolean;
  maxHistory?: number;
  highlightDuration?: number;
  showToolbarButtons?: boolean;
}

export interface TableSlots<TData = any> {
  toolbar?: React.ComponentType<any>;
  search?: React.ComponentType<any>;
  savedViews?: React.ComponentType<any>;
  bulkBar?: React.ComponentType<any>;
  header?: React.ComponentType<any>;
  footer?: React.ComponentType<any>;
  pagination?: React.ComponentType<any>;
  emptyState?: React.ComponentType<any>;
  errorState?: React.ComponentType<any>;
  loadingState?: React.ComponentType<any>;
}

export interface ColumnFiltersConfig {
  enabled?: boolean;
  mode?: "client" | "server" | "auto";
  defaultFilters?: Record<string, any>;
  defaultOpen?: boolean;
  onFilterChange?: (filters: Record<string, any>) => void;
  showClearAll?: boolean;
}

export interface ExpandableConfig<TData = any> {
  render: (row: TData, index: number) => React.ReactNode;
  rowExpandable?: (row: TData, index: number) => boolean;
  defaultExpandedKeys?: (string | number)[];
  expandRowByClick?: boolean;
  accordion?: boolean;
  onExpandChange?: (expandedKeys: (string | number)[]) => void;
}

export interface CellEditParams<TData = any> {
  row: TData;
  rowKey: string | number;
  columnKey: string;
  oldValue: any;
  newValue: any;
  rowIndex: number;
}

export interface BulkAction<TData = any> {
  id: string;
  label: string;
  icon?: React.ReactNode;
  variant?: "primary" | "danger" | "warning" | "success" | "neutral";
  onClick: (
    selectedRows: TData[],
    selectedKeys: (string | number)[],
    context: {
      clearSelection: () => void;
      refresh: () => Promise<void>;
    }
  ) => Promise<void> | void;
}

export interface TableState<TData = any> {
  data: TData[];
  loading: boolean;
  error: any;
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  search: string;
  sortBy: string | null;
  sortOrder: SortDirection;
  sorts?: SortItem[];
  filters?: Record<string, any>;
  hiddenColumns?: string[];
  columnOrder?: string[];
  columnWidths?: Record<string, number>;
  expandedRowKeys?: (string | number)[];
  isCardView?: boolean;
  groupBy?: string | null;
  collapsedGroups?: string[];
  activeViewId?: string | null;
  savedViews?: TableSavedView[];
  hasMore?: boolean;
  isLoadingMore?: boolean;
  nextCursor?: string | number | null;
  treeExpandedKeys?: (string | number)[];
  canUndo?: boolean;
  canRedo?: boolean;
  editHistoryLength?: number;
  selectedRowKeys: (string | number)[];
  selectedRows: TData[];
  isServerMode: boolean;
  isExporting?: boolean;
}

export interface TableInstance<TData = any> {
  /**
   * Refetches the data from the API adapter or resets data stream.
   */
  refresh: () => Promise<void>;

  /**
   * Resets all search, sorting, pagination, and selection state to default.
   */
  reset: () => void;

  /**
   * Clears active search input and resets page to 1.
   */
  resetSearch: () => void;

  /**
   * Clears active sorting column.
   */
  resetSorting: () => void;

  /**
   * Resets pagination page to 1.
   */
  resetPagination: () => void;

  /**
   * Programmatically navigates to a specific page number.
   */
  setPage: (page: number) => void;

  /**
   * Programmatically sets the page size limit.
   */
  setPageSize: (pageSize: number) => void;

  /**
   * Programmatically sets the search query value.
   */
  setSearch: (search: string) => void;

  /**
   * Programmatically sorts by column and direction.
   */
  setSorting: (sortBy: string | null, sortOrder: SortDirection) => void;

  /**
   * Returns an array of currently selected row objects.
   */
  getSelectedRows: () => TData[];

  /**
   * Clears all row selections.
   */
  clearSelection: () => void;

  /**
   * Returns current internal state snapshot.
   */
  getState: () => TableState<TData>;

  /**
   * Scrolls table smoothly or directly to a specific row index (when virtualization is active).
   */
  scrollToIndex?: (index: number, align?: "start" | "center" | "end" | "auto") => void;

  /**
   * Triggers file download of the current table data (CSV, JSON, or Excel .xls).
   */
  exportData?: (
    format?: ExportFormat,
    filename?: string,
    scope?: ExportScope
  ) => Promise<void>;

  /**
   * Opens a clean formatted print preview for filtered rows and visible columns.
   */
  printData?: (scope?: ExportScope) => Promise<void>;

  /**
   * Undoes the most recent inline cell edit and calls onCellEdit with reversed values.
   */
  undoEdit?: () => Promise<boolean>;

  /**
   * Redoes the most recently undone inline cell edit.
   */
  redoEdit?: () => Promise<boolean>;

  /**
   * Clears the inline edit undo/redo history stack.
   */
  clearEditHistory?: () => void;

  /**
   * Whether an export operation is currently fetching data or generating a file.
   */
  isExporting?: boolean;

  /**
   * Programmatically sets a single column filter value.
   */
  setColumnFilter?: (key: string, value: any) => void;

  /**
   * Clears all active per-column filters.
   */
  clearColumnFilters?: () => void;

  /**
   * Toggles visibility of a column by its key.
   */
  toggleColumnVisibility?: (key: string) => void;

  /**
   * Sets the list of hidden column keys directly.
   */
  setHiddenColumns?: (keys: string[]) => void;

  /**
   * Resets column visibility to initial defaults and clears persisted storage.
   */
  resetColumnVisibility?: () => void;

  /**
   * Toggles expansion state of a row by its key.
   */
  toggleExpandRow?: (key: string | number) => void;

  /**
   * Expands all currently loaded rows.
   */
  expandAllRows?: () => void;

  /**
   * Collapses all expanded rows.
   */
  collapseAllRows?: () => void;

  /**
   * Programmatically sets multi-column sort order array.
   */
  setMultiSorting?: (sorts: SortItem[]) => void;

  /**
   * Programmatically sets column display order by column keys.
   */
  setColumnOrder?: (order: string[]) => void;

  /**
   * Moves a column to the position of another column key.
   */
  moveColumn?: (fromKey: string, toKey: string) => void;

  /**
   * Resets column order to default and clears persisted order storage.
   */
  resetColumnOrder?: () => void;

  /**
   * Programmatically sets a column's pixel width (clamped to min/max).
   */
  setColumnWidth?: (key: string, width: number) => void;

  /**
   * Auto-fits a column's width to its longest rendered/header content.
   */
  autoFitColumn?: (key: string) => void;

  /**
   * Resets resized column widths and clears persisted width storage.
   */
  resetColumnWidths?: () => void;

  /**
   * Dynamically sets or clears the active groupBy column key.
   */
  setGroupBy?: (key: string | null) => void;

  /**
   * Toggles collapsed state of a specific group header.
   */
  toggleGroup?: (groupKey: string) => void;

  /**
   * Expands all groups.
   */
  expandAllGroups?: () => void;

  /**
   * Collapses all groups.
   */
  collapseAllGroups?: () => void;

  /**
   * Applies a saved view or preset by ID (pass null to reset to All Records).
   */
  applyView?: (viewId: string | null) => void;

  /**
   * Saves the current table state as a named custom view.
   */
  saveCurrentView?: (name: string) => TableSavedView | null;

  /**
   * Deletes a user-saved custom view by ID.
   */
  deleteView?: (viewId: string) => void;

  /**
   * Triggers loading the next batch when infiniteScroll is enabled.
   */
  loadMore?: () => Promise<void>;

  /**
   * Toggles expansion state of a tree node by key.
   */
  toggleTreeNode?: (key: string | number) => void;

  /**
   * Expands all tree nodes that have children.
   */
  expandAllTreeRows?: () => void;

  /**
   * Collapses all tree nodes.
   */
  collapseAllTreeRows?: () => void;
}

export interface AnyTableProps<TData = any> {
  /**
   * Direct local data array. Used when not passing `api`.
   */
  data?: TData[];

  /**
   * Smart API configuration for fetching remote REST API data.
   */
  api?: ApiConfig<TData>;

  /**
   * Column definitions. If omitted or autoColumns=true, columns are generated dynamically.
   */
  columns?: (ColumnDef<TData> | (keyof TData & string))[];

  /**
   * Whether to automatically detect columns from data rows if columns prop is omitted or partial. Defaults to true.
   */
  autoColumns?: boolean;

  /**
   * Unique row identifier accessor or key name (e.g. 'id', '_id', row => row.userId). Defaults to 'id' or '_id'.
   */
  rowKey?: RowKeyResolver<TData>;

  /**
   * Table section title.
   */
  title?: React.ReactNode;

  /**
   * Table section subtitle / description.
   */
  subtitle?: React.ReactNode;

  /**
   * Action buttons, switch toggles, and operations for each row.
   */
  actions?: (TableAction<TData> | SwitchAction<TData>)[];

  /**
   * Header title for the Actions column. Defaults to 'Actions'.
   */
  actionsTitle?: string;

  /**
   * Column width for the Actions column. Defaults to 'auto'.
   */
  actionsWidth?: string | number;

  /**
   * Search feature configuration or boolean to enable default search.
   */
  search?: boolean | SearchConfig<TData>;

  /**
   * Sorting feature configuration or boolean to enable default sorting.
   */
  sorting?: boolean | SortingConfig<TData>;

  /**
   * Pagination feature configuration or boolean to enable default pagination.
   */
  pagination?: boolean | PaginationConfig;

  /**
   * Virtualization configuration for handling massive datasets (1,000 to 100,000+ rows) with 60fps DOM windowing.
   */
  virtualized?: boolean | VirtualizedConfig;

  /**
   * Enables row selection checkboxes.
   */
  selectable?: boolean;

  /**
   * Callback fired whenever row selection changes.
   */
  onSelectionChange?: (selectedRows: TData[], selectedKeys: (string | number)[]) => void;

  /**
   * Callback fired when a table row is clicked.
   */
  onRowClick?: (row: TData, index: number, event: React.MouseEvent<HTMLTableRowElement>) => void;

  /**
   * Manual loading state override.
   */
  loading?: boolean;

  /**
   * Custom skeleton/spinner loader component.
   */
  loadingComponent?: React.ReactNode;

  /**
   * Custom empty state component when no records exist.
   */
  emptyComponent?: React.ReactNode;

  /**
   * Custom empty state title text.
   */
  emptyTitle?: string;

  /**
   * Custom empty state description text.
   */
  emptyDescription?: string;

  /**
   * Custom error state component or function with retry callback.
   */
  errorComponent?:
    | React.ReactNode
    | ((error: any, retry: () => void) => React.ReactNode);

  /**
   * Built-in visual theme preset: 'default' | 'midnight' | 'emerald' | 'ocean' | 'luxury' | 'crimson' | 'minimal' | 'corporate'.
   */
  preset?: TablePreset;

  /**
   * Custom theme tokens and class overrides.
   */
  theme?: Partial<AnyTableTheme>;

  /**
   * Custom CSS classes for the outer wrapper.
   */
  className?: string;

  /**
   * Custom CSS classes for the `<table>` element.
   */
  tableClassName?: string;

  /**
   * Custom CSS classes for the `<thead>` element.
   */
  headerClassName?: string;

  /**
   * Custom CSS classes for each `<tr>` row or dynamic class generator based on row data.
   */
  rowClassName?: string | ((row: TData, index: number) => string);

  /**
   * Custom action buttons to place in the table top header (e.g. "Add User", "Export CSV").
   */
  headerActions?: React.ReactNode;

  /**
   * Whether to show table header (`<thead>`). Defaults to true.
   */
  showHeader?: boolean;

  /**
   * Shows borders around table and cells. Defaults to true.
   */
  bordered?: boolean;

  /**
   * Alternates row background colors (zebra striping). Defaults to false.
   */
  striped?: boolean;

  /**
   * Highlights row on hover. Defaults to true.
   */
  hoverable?: boolean;

  /**
   * Compact table density. Defaults to false.
   */
  compact?: boolean;

  /**
   * Makes the table header sticky when scrolling vertically. Defaults to false.
   */
  stickyHeader?: boolean;

  /**
   * Ref object to expose imperative controller API.
   */
  tableRef?: React.Ref<TableInstance<TData>>;

  /**
   * Layout direction for the table ('ltr' | 'rtl' | 'auto'). Defaults to 'ltr'.
   */
  dir?: "ltr" | "rtl" | "auto";

  /**
   * Active locale string ('en' | 'ar' | string). Defaults to 'en'.
   */
  locale?: "en" | "ar" | string;

  /**
   * Optional custom translation messages dictionary to customize text strings.
   */
  messages?: Partial<TableMessages>;

  /**
   * Built-in CSV & JSON export engine configuration or boolean to enable export in toolbar.
   */
  exportable?: boolean | ExportConfig<TData>;

  /**
   * Enables interactive column width resizing handles on the table header with optional persistence & double-click auto-fit.
   */
  resizableColumns?: boolean | ColumnResizingConfig;

  /**
   * Enables drag & drop column reordering on header cells with optional localStorage persistence.
   */
  reorderableColumns?: boolean | ColumnReorderingConfig;

  /**
   * Controls responsive mobile layout: 'scroll' (default horizontal table scroll) or 'cards' (stacked cards on narrow viewports).
   */
  responsiveMode?: ResponsiveMode | ResponsiveConfig<TData>;

  /**
   * Enables column visibility toggle menu in the toolbar with optional localStorage persistence.
   */
  columnVisibility?: boolean | ColumnVisibilityConfig;

  /**
   * Enables smart per-column filter inputs/dropdowns below the header row.
   */
  columnFilters?: boolean | ColumnFiltersConfig;

  /**
   * Enables expandable Master-Detail rows with custom detail panel rendering.
   */
  expandable?: ExpandableConfig<TData>;

  /**
   * Callback invoked when an editable cell value is committed (double-click or Enter).
   * Return `false` or reject to cancel the edit.
   */
  onCellEdit?: (params: CellEditParams<TData>) => Promise<void | boolean> | void | boolean;

  /**
   * Contextual bulk action buttons rendered when rows are selected (`selectable=true`).
   */
  bulkActions?: BulkAction<TData>[];

  /**
   * Controls whether the summary/aggregation footer row renders when columns define `summary`. Defaults to true.
   */
  showSummary?: boolean;

  /**
   * Groups rows by a field key (or GroupByConfig) with collapsible group headers and per-group subtotals.
   */
  groupBy?: ((keyof TData & string) | string) | GroupByConfig<TData> | null;

  /**
   * Enables a Saved Views / Presets bar to snapshot and switch between column, filter, sort, and grouping states.
   */
  savedViews?: boolean | SavedViewsConfig;

  /**
   * Enables infinite scrolling with cursor & page/limit pagination support (seamless with DOM virtualization).
   */
  infiniteScroll?: boolean | InfiniteScrollConfig;

  /**
   * Enables hierarchical tree data rows with nested `children` and optional async lazy loading.
   */
  treeData?: boolean | TreeDataConfig<TData>;

  /**
   * Enables Excel-like keyboard cell navigation (Arrows, Home/End, Ctrl+C copy, Space select, Enter edit).
   */
  keyboardNavigation?: boolean | KeyboardNavigationConfig;

  /**
   * Shows a Print button in the toolbar to print filtered rows and visible columns cleanly.
   */
  printable?: boolean;

  /**
   * Configures Undo / Redo history (Ctrl+Z / Ctrl+Y) and flash highlighting for inline cell edits.
   */
  undoRedo?: boolean | UndoRedoConfig;

  /**
   * Custom component overrides for internal UI regions while keeping all table state & logic intact.
   */
  slots?: TableSlots<TData>;

  // ==========================================
  // BACKWARD COMPATIBILITY PROPS (Legacy Wasel)
  // ==========================================
  thead?: string[];
  headerData?: string[];
  tbodys?: TData[];
  titleHeader?: string;
  add?: boolean;
  linkAdd?: string;
  addHandler?: () => void;
  view?: boolean;
  linkView?: string;
  viewHandler?: (id: string) => void;
  edit?: boolean;
  linkEdit?: string;
  editHandler?: (id: string) => void;
  del?: boolean;
  handleDelete?: (id: string) => void;
  block?: boolean;
  handleBlock?: (id: string) => void;
  buttons?: any[];
}
