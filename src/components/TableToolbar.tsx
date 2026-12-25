import React, { useState, useRef, useEffect } from "react";
import { TableSearch } from "./TableSearch";
import { TableMessages, enMessages } from "../i18n";
import { ExportConfig, ExportFormat, ExportScope } from "../types/table.types";
import { ColumnDef } from "../types/column.types";

export interface TableToolbarProps {
  displayTitle?: React.ReactNode;
  subtitle?: React.ReactNode;
  isSearchEnabled?: boolean;
  searchQuery?: string;
  setSearch?: (val: string) => void;
  clearSearch?: () => void;
  isDebouncing?: boolean;
  searchPlaceholder?: string;
  searchSlot?: React.ComponentType<any>;
  headerActions?: React.ReactNode;
  add?: boolean;
  linkAdd?: string;
  addHandler?: () => void;
  messages?: TableMessages;
  exportable?: boolean | ExportConfig;
  onExport?: (format: ExportFormat, scope?: ExportScope) => void;
  isExporting?: boolean;
  printable?: boolean;
  onPrint?: () => void;
  showUndoRedo?: boolean;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  hasSelectedRows?: boolean;
  dir?: "ltr" | "rtl" | "auto";
  // Column Visibility
  columnVisibilityEnabled?: boolean;
  allColumns?: ColumnDef<any>[];
  hiddenColumnKeys?: string[];
  onToggleColumnVisibility?: (key: string) => void;
  onResetColumnVisibility?: () => void;
  allowResetColumns?: boolean;
  isVisibilityModified?: boolean;
  isLayoutModified?: boolean;
  onResetLayout?: () => void;
  // Column Filters
  columnFiltersEnabled?: boolean;
  isFilterRowOpen?: boolean;
  onToggleFilterRow?: () => void;
  activeFilterCount?: number;
  onClearColumnFilters?: () => void;
  showClearFilters?: boolean;
  totalRecords?: number;
  refresh?: () => Promise<void>;
}

function TableToolbarInner({
  displayTitle,
  subtitle,
  isSearchEnabled,
  searchQuery = "",
  setSearch,
  clearSearch,
  isDebouncing = false,
  searchPlaceholder,
  searchSlot: SearchSlot,
  headerActions,
  add,
  linkAdd,
  addHandler,
  messages = enMessages,
  exportable = false,
  onExport,
  isExporting = false,
  printable = false,
  onPrint,
  showUndoRedo = false,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  hasSelectedRows = false,
  dir = "ltr",
  columnVisibilityEnabled = false,
  allColumns = [],
  hiddenColumnKeys = [],
  onToggleColumnVisibility,
  onResetColumnVisibility,
  allowResetColumns = true,
  isVisibilityModified = false,
  isLayoutModified = false,
  onResetLayout,
  columnFiltersEnabled = false,
  isFilterRowOpen = false,
  onToggleFilterRow,
  activeFilterCount = 0,
  onClearColumnFilters,
  showClearFilters = true,
}: TableToolbarProps) {
  const isRtl = dir === "rtl";
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showColumnsMenu, setShowColumnsMenu] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const columnsMenuRef = useRef<HTMLDivElement | null>(null);

  const hasExport = Boolean(exportable && onExport);
  const allowCsv = typeof exportable === "object" ? exportable.csv !== false : true;
  const allowJson = typeof exportable === "object" ? exportable.json === true : false;
  const allowExcel = typeof exportable === "object" ? exportable.excel === true : false;
  const allowPrint = Boolean(
    onPrint && (printable || (typeof exportable === "object" && exportable.print === true))
  );
  const showScopeOptions =
    typeof exportable === "object" ? Boolean(exportable.showScopeOptions) : false;
  const formatCount = (allowCsv ? 1 : 0) + (allowJson ? 1 : 0) + (allowExcel ? 1 : 0);
  const hasMultipleExportOptions = formatCount > 1 || showScopeOptions;

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(e.target as Node)
      ) {
        setShowExportMenu(false);
      }
      if (
        columnsMenuRef.current &&
        !columnsMenuRef.current.contains(e.target as Node)
      ) {
        setShowColumnsMenu(false);
      }
    }
    if (showExportMenu || showColumnsMenu) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showExportMenu, showColumnsMenu]);

  const showToolbar = Boolean(
    displayTitle ||
      subtitle ||
      isSearchEnabled ||
      headerActions ||
      add ||
      hasExport ||
      allowPrint ||
      showUndoRedo ||
      columnVisibilityEnabled ||
      columnFiltersEnabled
  );

  const hiddenSet = new Set(hiddenColumnKeys);
  const visibleCount = allColumns.filter(
    (c) => c.hideable === false || !hiddenSet.has(String(c.key))
  ).length;

  if (!showToolbar) return null;

  return (
    <div
      dir={dir}
      className={`w-full flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-1 ${
        isRtl ? "text-right" : "text-left"
      }`}
    >
      {/* Title & Subtitle */}
      {(displayTitle || subtitle) && (
        <div className="flex flex-col">
          {displayTitle && (
            <h3 className="text-lg font-bold tracking-tight text-gray-900 dark:text-white flex items-center gap-2">
              {displayTitle}
            </h3>
          )}
          {subtitle && (
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              {subtitle}
            </p>
          )}
        </div>
      )}

      {/* Toolbar Controls (Search + Export + Header Actions + Add Button) */}
      <div
        className={`flex flex-wrap items-center gap-3 w-full sm:w-auto ${
          isRtl ? "justify-start sm:justify-start mr-auto" : "justify-start sm:justify-end ml-auto"
        }`}
      >
        {isSearchEnabled && setSearch && clearSearch && (
          SearchSlot ? (
            <SearchSlot
              value={searchQuery}
              onChange={setSearch}
              onClear={clearSearch}
              isDebouncing={isDebouncing}
              placeholder={searchPlaceholder || messages.searchPlaceholder}
            />
          ) : (
            <TableSearch
              value={searchQuery}
              onChange={setSearch}
              onClear={clearSearch}
              isDebouncing={isDebouncing}
              placeholder={searchPlaceholder || messages.searchPlaceholder}
            />
          )
        )}

        {/* Undo / Redo Inline Edit History Controls */}
        {showUndoRedo && (canUndo || canRedo) && (
          <div className="inline-flex items-center gap-1 bg-white dark:bg-slate-800 border border-gray-200 dark:border-gray-700 rounded-xl p-0.5 shadow-sm">
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              title={`${messages.undo} (Ctrl+Z)`}
              aria-label={messages.undo}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-primary/10 hover:text-primary transition disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              <span>↩</span>
              <span className="hidden sm:inline">{messages.undo}</span>
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              title={`${messages.redo} (Ctrl+Y)`}
              aria-label={messages.redo}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-primary/10 hover:text-primary transition disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              <span>↪</span>
              <span className="hidden sm:inline">{messages.redo}</span>
            </button>
          </div>
        )}

        {/* Column Filters Toggle + Clear Badge */}
        {columnFiltersEnabled && (
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleFilterRow}
              aria-expanded={isFilterRowOpen}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition shadow-sm active:scale-95 cursor-pointer ${
                isFilterRowOpen || activeFilterCount > 0
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-gray-200 dark:border-gray-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-slate-700"
              }`}
              title={messages.filters}
            >
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
                />
              </svg>
              <span>{messages.filters}</span>
              {activeFilterCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-primary text-white text-[10px] font-bold">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {showClearFilters && activeFilterCount > 0 && onClearColumnFilters && (
              <button
                type="button"
                onClick={onClearColumnFilters}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-red-200 dark:border-red-900/40 bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 text-xs font-semibold hover:bg-red-100 dark:hover:bg-red-900/40 transition cursor-pointer"
                title={messages.clearFilters}
              >
                <span>✕</span>
                <span>{messages.clearFilters}</span>
              </button>
            )}
          </div>
        )}

        {/* Column Visibility Toggle Dropdown */}
        {columnVisibilityEnabled && (
          <div className="relative inline-block" ref={columnsMenuRef}>
            <button
              type="button"
              onClick={() => setShowColumnsMenu((prev) => !prev)}
              aria-expanded={showColumnsMenu}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition shadow-sm active:scale-95 cursor-pointer ${
                isVisibilityModified
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-gray-200 dark:border-gray-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-slate-700"
              }`}
              title={messages.columns}
            >
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9 4H5a1 1 0 00-1 1v14a1 1 0 001 1h4m0-16v16m0-16h6m-6 16h6m0-16h4a1 1 0 011 1v14a1 1 0 01-1 1h-4m0-16v16"
                />
              </svg>
              <span>{messages.columns}</span>
              {isVisibilityModified && (
                <span className="text-[10px] font-bold opacity-80">
                  ({visibleCount}/{allColumns.length})
                </span>
              )}
            </button>

            {showColumnsMenu && (
              <div
                className={`absolute mt-1.5 w-56 rounded-xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-slate-800 shadow-xl z-30 py-1.5 overflow-hidden any-table-fade-in ${
                  isRtl ? "left-0" : "right-0"
                }`}
              >
                <div className="max-h-64 overflow-y-auto px-1">
                  {allColumns.map((col) => {
                    const colKey = String(col.key);
                    const isLocked = col.hideable === false;
                    const isChecked = isLocked || !hiddenSet.has(colKey);
                    const label =
                      typeof col.title === "string" || typeof col.title === "number"
                        ? col.title
                        : colKey;

                    return (
                      <label
                        key={colKey}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition ${
                          isLocked
                            ? "opacity-50 cursor-not-allowed text-gray-400 dark:text-gray-500"
                            : "cursor-pointer text-gray-700 dark:text-gray-200 hover:bg-primary/10 hover:text-primary"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={isLocked}
                          onChange={() => onToggleColumnVisibility?.(colKey)}
                          className="w-3.5 h-3.5 rounded border-gray-300 dark:border-gray-600 text-primary focus:ring-primary/30 cursor-pointer disabled:cursor-not-allowed"
                        />
                        <span className="truncate">{label}</span>
                      </label>
                    );
                  })}
                </div>

                {allowResetColumns &&
                  (isVisibilityModified || isLayoutModified) &&
                  (onResetLayout || onResetColumnVisibility) && (
                    <div className="border-t border-gray-100 dark:border-gray-800 mt-1 pt-1 px-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (onResetLayout) {
                            onResetLayout();
                          } else {
                            onResetColumnVisibility?.();
                          }
                          setShowColumnsMenu(false);
                        }}
                        className="w-full text-center px-3 py-1.5 rounded-lg text-xs font-bold text-primary hover:bg-primary/10 transition cursor-pointer"
                      >
                        ↺ {isLayoutModified ? messages.resetLayout : messages.resetColumns}
                      </button>
                    </div>
                  )}
              </div>
            )}
          </div>
        )}

        {/* Built-in Export Button */}
        {hasExport && (
          <div className="relative inline-block" ref={exportMenuRef}>
            {hasMultipleExportOptions ? (
              <>
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => setShowExportMenu((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-gray-200 text-xs font-semibold hover:bg-gray-50 dark:hover:bg-slate-700 transition shadow-sm active:scale-95 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  title={isExporting ? messages.exporting : messages.export}
                >
                  {isExporting ? (
                    <svg
                      className="w-4 h-4 animate-spin text-primary"
                      viewBox="0 0 24 24"
                      fill="none"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8v8H4z"
                      />
                    </svg>
                  ) : (
                    <svg
                      className="w-4 h-4 text-gray-500 dark:text-gray-400"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                      />
                    </svg>
                  )}
                  <span>{isExporting ? messages.exporting : messages.export}</span>
                  <span className="text-[10px] opacity-70">▼</span>
                </button>

                {showExportMenu && (
                  <div
                    className={`absolute mt-1.5 w-48 rounded-xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-slate-800 shadow-xl z-30 py-1 overflow-hidden any-table-fade-in ${
                      isRtl ? "left-0" : "right-0"
                    }`}
                  >
                    {allowCsv && (
                      <>
                        <button
                          type="button"
                          disabled={isExporting}
                          onClick={() => {
                            onExport?.("csv", "all");
                            setShowExportMenu(false);
                          }}
                          className="w-full text-left rtl:text-right px-3 py-2 text-xs font-medium text-gray-700 dark:text-gray-200 hover:bg-primary/10 hover:text-primary transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                          <span className="text-emerald-500 font-bold">📊</span>
                          <span>{showScopeOptions ? messages.exportAll : messages.exportCsv}</span>
                        </button>

                        {showScopeOptions && (
                          <button
                            type="button"
                            disabled={isExporting}
                            onClick={() => {
                              onExport?.("csv", "current-page");
                              setShowExportMenu(false);
                            }}
                            className="w-full text-left rtl:text-right px-3 py-1.5 text-[11px] text-gray-500 dark:text-gray-400 hover:bg-primary/10 hover:text-primary transition flex items-center gap-2 cursor-pointer ps-7 disabled:opacity-50"
                          >
                            <span>↳ {messages.exportCurrentPage}</span>
                          </button>
                        )}

                        {showScopeOptions && hasSelectedRows && (
                          <button
                            type="button"
                            disabled={isExporting}
                            onClick={() => {
                              onExport?.("csv", "selected");
                              setShowExportMenu(false);
                            }}
                            className="w-full text-left rtl:text-right px-3 py-1.5 text-[11px] text-gray-500 dark:text-gray-400 hover:bg-primary/10 hover:text-primary transition flex items-center gap-2 cursor-pointer ps-7 disabled:opacity-50"
                          >
                            <span>↳ {messages.exportSelected}</span>
                          </button>
                        )}
                      </>
                    )}

                    {allowExcel && (
                      <>
                        <button
                          type="button"
                          disabled={isExporting}
                          onClick={() => {
                            onExport?.("excel", "all");
                            setShowExportMenu(false);
                          }}
                          className={`w-full text-left rtl:text-right px-3 py-2 text-xs font-medium text-gray-700 dark:text-gray-200 hover:bg-primary/10 hover:text-primary transition flex items-center gap-2 cursor-pointer disabled:opacity-50 ${
                            allowCsv ? "border-t border-gray-100 dark:border-gray-800" : ""
                          }`}
                        >
                          <span className="text-emerald-600 font-bold">📗</span>
                          <span>{messages.exportExcel}</span>
                        </button>
                      </>
                    )}

                    {allowJson && (
                      <>
                        <button
                          type="button"
                          disabled={isExporting}
                          onClick={() => {
                            onExport?.("json", "all");
                            setShowExportMenu(false);
                          }}
                          className={`w-full text-left rtl:text-right px-3 py-2 text-xs font-medium text-gray-700 dark:text-gray-200 hover:bg-primary/10 hover:text-primary transition flex items-center gap-2 cursor-pointer disabled:opacity-50 ${
                            allowCsv || allowExcel ? "border-t border-gray-100 dark:border-gray-800" : ""
                          }`}
                        >
                          <span className="text-amber-500 font-bold">{"{ }"}</span>
                          <span>{showScopeOptions ? `${messages.exportJson} (${messages.exportAll})` : messages.exportJson}</span>
                        </button>

                        {showScopeOptions && (
                          <button
                            type="button"
                            disabled={isExporting}
                            onClick={() => {
                              onExport?.("json", "current-page");
                              setShowExportMenu(false);
                            }}
                            className="w-full text-left rtl:text-right px-3 py-1.5 text-[11px] text-gray-500 dark:text-gray-400 hover:bg-primary/10 hover:text-primary transition flex items-center gap-2 cursor-pointer ps-7 disabled:opacity-50"
                          >
                            <span>↳ {messages.exportCurrentPage}</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </>
            ) : (
              <button
                type="button"
                disabled={isExporting}
                onClick={() =>
                  onExport?.(allowCsv ? "csv" : allowExcel ? "excel" : "json", "all")
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-gray-200 text-xs font-semibold hover:bg-gray-50 dark:hover:bg-slate-700 transition shadow-sm active:scale-95 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                title={isExporting ? messages.exporting : messages.export}
              >
                {isExporting ? (
                  <svg
                    className="w-4 h-4 animate-spin text-primary"
                    viewBox="0 0 24 24"
                    fill="none"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8v8H4z"
                    />
                  </svg>
                ) : (
                  <svg
                    className="w-4 h-4 text-gray-500 dark:text-gray-400"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                    />
                  </svg>
                )}
                <span>
                  {isExporting
                    ? messages.exporting
                    : allowCsv
                    ? messages.exportCsv
                    : allowExcel
                    ? messages.exportExcel
                    : messages.exportJson}
                </span>
              </button>
            )}
          </div>
        )}

        {/* Print Button */}
        {allowPrint && (
          <button
            type="button"
            disabled={isExporting}
            onClick={onPrint}
            title={messages.print}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-gray-200 text-xs font-semibold hover:bg-gray-50 dark:hover:bg-slate-700 transition shadow-sm active:scale-95 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <svg
              className="w-4 h-4 text-gray-500 dark:text-gray-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
              />
            </svg>
            <span>{messages.print}</span>
          </button>
        )}

        {headerActions}

        {/* Legacy Add Button */}
        {add && (
          <button
            type="button"
            onClick={() => {
              if (addHandler) addHandler();
              else if (linkAdd && typeof window !== "undefined") {
                window.location.href = linkAdd;
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white text-xs sm:text-sm font-bold hover:bg-primary-soft transition-all shadow-sm shadow-primary/20 active:scale-95 whitespace-nowrap cursor-pointer"
          >
            <span>＋</span>
            <span>
              {messages.addRecord} {displayTitle || ""}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}

export const TableToolbar = React.memo(TableToolbarInner);
