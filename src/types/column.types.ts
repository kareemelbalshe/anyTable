import React from "react";

export type DataType =
  | "string"
  | "number"
  | "boolean"
  | "date"
  | "datetime"
  | "currency"
  | "image"
  | "url"
  | "email"
  | "phone"
  | "status"
  | "badge"
  | "progress"
  | "rating"
  | "array"
  | "object"
  | "custom";

export type ColumnAlign = "left" | "center" | "right";
export type SortDirection = "asc" | "desc" | null;
export type ColumnFilterType = "text" | "select" | "number" | "boolean" | "date";
export type ColumnSummaryType = "sum" | "avg" | "min" | "max" | "count";

export interface SortItem {
  key: string;
  order: "asc" | "desc";
}

export interface ColumnFilterOption {
  label: string;
  value: string | number | boolean;
}

export interface CellRenderContext<TData> {
  row: TData;
  value: any;
  index: number;
  column: ColumnDef<TData>;
}

export interface ColumnDef<TData = any, TValue = any> {
  /**
   * The property name or dot-notation path to extract from the row (e.g. 'name', 'user.email', 'address.city').
   */
  key: (keyof TData & string) | string;

  /**
   * The display header title for the column.
   */
  title?: React.ReactNode;

  /**
   * Semantic data type for automatic smart rendering.
   * If omitted, AnyTable infers the type from the data values.
   */
  type?: DataType;

  /**
   * Currency code or symbol if type is 'currency' (e.g. 'EGP', 'USD', 'EUR', '$'). Defaults to 'EGP'.
   */
  currency?: string;

  /**
   * Date format locale string or options if type is 'date' or 'datetime'.
   */
  dateFormat?: string;

  /**
   * Whether this column supports sorting. Defaults to true.
   */
  sortable?: boolean;

  /**
   * Whether this column is included in client-side search indexing. Defaults to true.
   */
  searchable?: boolean;

  /**
   * Text alignment for header and data cells. Defaults to 'left'.
   */
  align?: ColumnAlign;

  /**
   * Column width (e.g. '150px', '20%', 150).
   */
  width?: string | number;

  /**
   * Minimum column width.
   */
  minWidth?: string | number;

  /**
   * Maximum column width.
   */
  maxWidth?: string | number;

  /**
   * Pin column to the left or right edge during horizontal scrolling.
   */
  pinned?: "left" | "right";

  /**
   * Whether this column width can be resized interactively by dragging. Defaults to true if table resizableColumns is enabled.
   */
  resizable?: boolean;

  /**
   * Hide this column conditionally or statically.
   */
  hidden?: boolean | ((context: { data: TData[] }) => boolean);

  /**
   * Custom CSS class name for cells in this column.
   */
  className?: string | ((value: TValue, row: TData, index: number) => string);

  /**
   * Custom CSS class name for header cell.
   */
  headerClassName?: string;

  /**
   * Formatter function returning a string or ReactNode (simple formatting without replacing cell shell).
   */
  formatter?: (value: TValue, row: TData, index: number) => React.ReactNode | string;

  /**
   * Full custom cell renderer function (gives total control over cell rendering).
   */
  render?: (value: TValue, row: TData, index: number) => React.ReactNode;

  /**
   * Custom client-side sort comparator function for this column.
   */
  comparator?: (a: TData, b: TData) => number;

  /**
   * Custom client-side search predicate for this column.
   */
  filterFn?: (row: TData, searchValue: string) => boolean;

  /**
   * Optional tooltip text or tooltip resolver.
   */
  tooltip?: string | ((value: TValue, row: TData) => string);

  /**
   * Status mapping configuration if type is 'status'.
   * Maps status values to badge variants or custom colors.
   */
  statusMap?: Record<
    string,
    {
      label?: string;
      color?: string;
      bg?: string;
      variant?: "success" | "danger" | "warning" | "info" | "neutral";
    }
  >;

  /**
   * Whether this column should be included in CSV/JSON exports. Defaults to true.
   */
  exportable?: boolean;

  /**
   * Custom value transformer when exporting to CSV or JSON.
   */
  exportFormatter?: (value: any, row: TData, index: number) => string | number | null | undefined;

  /**
   * Whether this column can be toggled off via the column visibility menu. Defaults to true.
   */
  hideable?: boolean;

  /**
   * Whether this column starts hidden when columnVisibility is enabled. Defaults to false.
   */
  defaultHidden?: boolean;

  /**
   * Per-column filter configuration when columnFilters is enabled. Set false to disable, or specify input type.
   */
  filterable?: boolean | ColumnFilterType;

  /**
   * Explicit dropdown options when column filter type is 'select'.
   */
  filterOptions?: ColumnFilterOption[];

  /**
   * Custom placeholder text for this column's filter input.
   */
  filterPlaceholder?: string;

  /**
   * Enables inline cell editing when table onCellEdit is provided.
   */
  editable?: boolean | ((row: TData, index: number) => boolean);

  /**
   * Input editor type used during inline editing.
   */
  editType?: "text" | "number" | "select" | "boolean";

  /**
   * Options used when editType is 'select'.
   */
  editOptions?: ColumnFilterOption[];

  /**
   * Validation callback before committing an inline edit. Return error string or false to reject.
   */
  validateEdit?: (newValue: any, row: TData) => string | null | boolean;

  /**
   * Built-in summary aggregation ('sum' | 'avg' | 'min' | 'max' | 'count') or custom footer renderer.
   */
  summary?: ColumnSummaryType | ((values: any[], rows: TData[]) => React.ReactNode);

  /**
   * Optional label prefix shown before the computed summary value in the table footer.
   */
  summaryLabel?: string;

  /**
   * Whether this column can be reordered via drag & drop when reorderableColumns is enabled. Defaults to true.
   */
  reorderable?: boolean;

  /**
   * Whether to hide this column in mobile card view (`responsiveMode="cards"`). Defaults to false.
   */
  hideInCard?: boolean;

  /**
   * Marks this column as the primary title header in mobile card view (`responsiveMode="cards"`).
   */
  cardTitle?: boolean;
}
