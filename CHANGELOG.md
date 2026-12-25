# 📝 AnyTable Changelog

All notable changes to **AnyTable** (`@kareemelbalshe/any-table`) are documented in this file in adherence with [Semantic Versioning (SemVer)](https://semver.org/).

---

## [2.1.0] - 2026-12-24

### 🎛️ Modular Feature Selection System (Choose Only What Your System Needs)
- **`featurePreset` (`bare` | `minimal` | `basic` | `standard` | `crud` | `analytics` | `enterprise`)**: Choose a ready-made profile matching your system type (default remains `standard` for 100% backward compatibility).
- **Fine-Grained `features` Map & RBAC Gates**: Enable or disable any of the **27 classic & v1.4/v2.0 features** individually (`toolbar`, `header`, `search`, `sorting`, `multiSort`, `pagination`, `selection`, `actions`, `export`, `virtualization`, `columnResizing`, `autoColumns`, `columnVisibility`, `columnFilters`, `expandable`, `inlineEditing`, `bulkActions`, `summary`, `columnReordering`, `responsiveCards`, `grouping`, `savedViews`, `infiniteScroll`, `treeData`, `keyboardNavigation`, `print`, `undoRedo`), plus `showToolbar`. Passing `false` disables `actions`, `inlineEditing`, `bulkActions`, `expandable`, `grouping`, `summary`, `toolbar`, or `header` even if their callbacks/data props are provided.
- **`AnyTableConfigProvider` & `useAnyTableConfig()`**: Share global feature defaults, locale, direction, messages, slots, and theme across an entire app or subtree.
- **`createAnyTable(defaults)` Factory**: Build reusable system-specific table components with merged defaults and full `forwardRef` (`TableInstance`) support.
- **Consistent Global & Local Feature Gates (`features={false}` & `AnyTableConfigProvider`)**:
  - `bare` preset and `features={false}` now also disable `actions` consistently (use `minimal` or `features={{ actions: true }}` to keep row actions).
  - Global `AnyTableConfigProvider` gates (`features={{ expandable: false, grouping: false, actions: false, inlineEditing: false, bulkActions: false }}` or `features={false}`) now reliably disable `expandable` and `grouping` even when local props are passed, and local `features={{ expandable: true, grouping: true }}` cleanly re-enables them.
- **Tree-Shakeable Subpath Entry Points & `<AnyTableLite />`**:
  - Added `"sideEffects": ["**/*.css"]` and multi-entry ESM/CJS builds with full dual `.d.ts` / `.d.cts` types (`node16`, `nodenext`, `bundler`):
    - `@kareemelbalshe/any-table/lite` — ultra-light `<AnyTableLite />` (`103.3 KB` raw / `27.8 KB` gzip, ~57% smaller than full `65.2 KB` gzip)
    - `@kareemelbalshe/any-table/headless` — CSS-free `useAnyTable()` & hooks (`106.6 KB` raw / `31.1 KB` gzip)
    - `@kareemelbalshe/any-table/adapters` — pure zero-React data/API adapters (`25.1 KB` raw / `8.4 KB` gzip)
    - `@kareemelbalshe/any-table/export` — standalone CSV/Excel/JSON/Print engine (`16.1 KB` raw / `6.3 KB` gzip)
- **Zero Wasted Storage Reads**: Persistence hooks (`columnVisibility`, `reorderableColumns`, `resizableColumns`, `savedViews`) skip `localStorage.getItem` completely when disabled.
- **Logic Consistency & Headless Parity**:
  - Wired previously unused `SearchConfig` (`filter`, `searchableColumns`, `param`, `mode`), `SortingConfig` (`mode`, `sortByParam`, `sortOrderParam`, `sortsParam`), `ColumnFiltersConfig` (`mode`), and `PaginationConfig` (`pageParam`, `pageSizeParam`, `mode`) options across `useAnyTableData`, `<AnyTable />`, `<AnyTableLite />`, and `useAnyTable()`.
  - Added `fallbackStorageKey` support to `useAnyTableColumnVisibility` matching `columnOrder`, `columnResizing`, and `savedViews`.
  - Aligned headless `useAnyTable()` with `<AnyTable />` (auto page reset on search/filter changes, 4-way `sharedStorageKey`, disabling `pagination.enabled` under `infiniteScroll`, `tree.flatVisibleRows` for selection/resizing/edit history, `savedViews.applyView`/`saveCurrentView`, `editHistory`, and `responsive`).
  - Extracted shared `useInlineCellEdit` hook and `applyOptimisticOverrides` helper used by both `TableBody` and `TableCardList`, eliminating duplicated inline-edit logic.
  - Documented the two-category feature precedence rule (behavioral props vs. RBAC/handler-driven gates) in `featurePresets.ts` and `README.md`.
- **Stability, React 18/19 StrictMode & Reliability Fixes**:
  - Fixed `useAnyTableColumnFilters` resetting the open/closed filter row state when parent components re-render with inline `{ defaultOpen: true }`.
  - Fixed `useAnyTableData` `loadMore` stale `nextTotalLoaded` under React 18/19 Automatic Batching and added `AbortController` + query epoch guards to prevent race conditions appending stale pages onto new search results.
  - Fixed `useAnyTableSelection` cross-page `allSelected` / `isIndeterminate` calculation and upgraded row resolution from O(N²) to O(N) while preserving selections on other pages.
  - Removed side effects (external callbacks and `localStorage` writes) from inside `setState` updaters across all 7 hooks (`selection`, `sorting`, `columnVisibility`, `grouping`, `expand`, `tree`, `savedViews`) for clean React 18/19 StrictMode compliance.
  - Fixed `TableHeader` leaking `document` `mousemove`/`mouseup` resize listeners if unmounted mid-drag.
  - Added variable-height support (`estimateRowHeight`, `expandedRowHeight`, prefix-sum `Float64Array` + binary search, keeping O(1) fixed-height fast path) to `useAnyTableVirtualizer` and `<AnyTable virtualized expandable />`.
- **Performance Optimizations (10k–100k Rows @ 60fps)**:
  - Memoized `TableFooter` summary aggregations and wrapped `TableFooter`, `TableHeader`, `TableToolbar`, `TablePagination`, and `TableBulkBar` in `React.memo` with stabilized `summaryRows`, `selectedKeysArray`, and `pageWindow` props so virtual scroll frames never re-aggregate 100k rows.
  - Sampled only the first 50 rows inside `resolveColumns` for column type inference (avoiding O(cols × 100k) allocations).
  - Split `useAnyTableData` client pipeline into 3 chained `useMemo` stages (`filteredRows` → `sortedRows` → O(1) `displayRows` slice), so changing pages never re-filters or re-sorts.
  - Replaced per-comparison `localeCompare` in `sortAdapter` with a module-level reusable `Intl.Collator` (natural numeric & case-insensitive).
  - Exported compiled single-row matchers `createSearchRowMatcher` and `createColumnFilterRowMatcher` and used them in tree filtering to eliminate per-node wrapper allocations.
  - Added `useResolvedTableFeatures` hook (memoized strictly on feature-relevant props) preventing unnecessary hook recalculations on unrelated parent re-renders.
- **Headless Hook Support**: `useAnyTable()` accepts `featurePreset` / `features`, honors `AnyTableConfigProvider`, and exposes resolved `table.features`.
- **Demo & Documentation**: Added interactive **🎛️ Feature Builder** subtab in Developer Guide, updated [README.md](./README.md) (English & Arabic guides), and added **"Pay Only For Features You Enable"** section to [BACKEND_API_GUIDE.md](./BACKEND_API_GUIDE.md).

---

## [2.0.0] - 2026-12-24

> **Major Release — Complete Zero-Dependency Enterprise Data Grid Platform**  
> All features below run with **0 runtime dependencies**, full TypeScript generics, universal React 16.8–19+ compatibility, and **100% Arabic/English i18n parity**.

### ✨ Group 1 — High-Impact UX Suite
- ↕️ **Column Reordering (`reorderableColumns`)**: Native HTML5 Drag & Drop column header reordering with `localStorage` persistence alongside `columnVisibility` and per-column `reorderable: false` locks.
- ↔️ **Persistent Column Resizing & Double-Click Auto-Fit (`resizableColumns`)**: Save adjusted column widths in `localStorage` via `storageKey`, and double-click any resize divider to auto-fit width to the longest rendered value.
- 🔀 **Multi-Column Sorting (`sorting={{ multi: true }}`)**: Sort by multiple columns using `Shift + Click` with priority badges (`1`, `2`, ...), passing structured `sorts[]` to Server Mode APIs while staying backward-compatible with `sortBy` / `sortOrder`.
- 📱 **Responsive Mobile Card View (`responsiveMode="cards"`)**: Automatically transforms table rows into sleek mobile cards on small viewports (with `alwaysCards` toggle and inline edit/filter/sort support).

### 🏢 Group 2 — Enterprise & Dashboard Suite
- 📊 **Row Grouping & Subtotals (`groupBy`)**: Collapsible row groups showing item counts and per-group subtotals (`sum`, `avg`, `min`, `max`, `count`).
- 🔖 **Saved Views / Presets (`savedViews`)**: Save and switch between named presets capturing visible columns, column order, active filters, sorting, and grouping with `localStorage` persistence and atomic server re-fetching.
- ♾️ **Infinite Scroll & Cursor Pagination (`infiniteScroll`)**: Integrates `useAnyTableVirtualizer` with `api.fetcher` to seamlessly stream pages on scroll, supporting both cursor-based (`nextCursor` / `hasNextPage`) and page/limit pagination.
- 🌳 **Hierarchical Tree Data (`treeData`)**: Nested parent/child rows with expand/collapse chevrons, parent-preserving search, recursive sorting, lazy loading (`onLoadChildren`), and imperative `expandAllTreeRows` / `collapseAllTreeRows`.

### 🛠️ Group 3 — DX, Productivity & Backend Contract
- ⌨️ **Keyboard Navigation & Copy Cell (`keyboardNavigation`)**: Full LTR/RTL-aware arrow key cell focus, `Ctrl+C` instant cell copy with localized feedback badge, `Space` row selection, and `Enter` inline edit activation.
- 🖨️ **Formatted Print View & Styled Excel `.xls` (`exportable.excel`, `exportable.print`, `printable`)**: Zero-dependency SpreadsheetML `.xls` export (with RTL worksheet support and typed numbers) and clean print previews showing only visible columns and filtered data, including Server Mode `fetchAllRows`.
- ↩️ **Inline Cell Edit Undo / Redo (`undoRedo`)**: Edit history stack with `Ctrl+Z` / `Ctrl+Y` (and toolbar buttons), symmetric API rollback callbacks, and emerald flash highlight on recently modified cells.
- 🧩 **Full Internal Component Slots (`slots`)**: Override `search`, `pagination`, `emptyState`, `header`, `toolbar`, `footer`, and more with custom React components while retaining 100% of AnyTable state and logic.
- 🔌 **Manual Fetch Control (`api.immediate: false`)**: Defer initial Server Mode requests until explicitly triggered by a Saved View, filter, or `refresh()`.
- 📖 **Backend API Integration Guide ([BACKEND_API_GUIDE.md](./BACKEND_API_GUIDE.md))**: Transparent contract documenting request/response payloads for filtering, multi-sort, cursor pagination, tree lazy-loading, export, and inline edit endpoints — now shipped in the npm tarball.

### 🌍 i18n, Live Demo & Quality
- **100% Arabic/English i18n Parity**: Added missing translations for inline edit validation/errors (`invalidValue`, `updateRejected`, `saveFailed`) and card sort labels (`sortAscending`, `sortDescending`), backed by automated key-parity tests.
- **Upgraded Live Demo**: Updated version badges, wired live RTL/Arabic switching across `EnterpriseOrdersTab` and `EnterpriseSuiteTab`, added a v2.0.0 feature hint strip, and added a **Custom Slots Override** showcase section.

---

## [1.4.1] - 2026-12-24

### 🐛 TypeScript `node16` / `nodenext` Resolution Fix ([#1](https://github.com/kareemelbalshe/anyTable/issues/1))
- **Explicit `.js` / `/index.js` extensions in emitted `.d.ts` files**:
  - Updated `vite.config.ts` (`vite-plugin-dts` `afterBuild` hook) to rewrite all extensionless relative imports and directory barrel re-exports in `dist/**/*.d.ts` to explicit `.js` and `/index.js` specifiers.
- **Dual ESM & CJS `types` conditions in `package.json`**:
  - Emits `dist/index.d.cts` alongside `dist/index.d.ts` and configures `"exports"."."` with separate `"import".types` and `"require".types` so TypeScript resolves types cleanly under `"moduleResolution": "node16"`, `"nodenext"`, and `"bundler"`.

---

## [1.4.0] - 2026-12-02

### 🌟 Enterprise Power Features & Workflow Suite (Zero Dependencies)
- 👁️ **Column Visibility Toggle & `localStorage` Persistence (`columnVisibility`)**:
  - Toolbar **Columns** dropdown with checkboxes, `col.hideable: false` lock protection, `col.defaultHidden`, and one-click **Reset Columns**.
  - Automatic `localStorage` persistence via `columnVisibility={{ storageKey: "..." }}` and imperative ref APIs (`toggleColumnVisibility`, `setHiddenColumns`, `resetColumnVisibility`).
- 🔍 **Smart Per-Column Filtering (`columnFilters`)**:
  - Toggleable secondary filter row below table headers supporting **text**, **auto-populated status/select dropdowns**, **boolean**, **date**, and **numeric comparison operators** (`>=500`, `<=1000`, `>100`, `<50`, `=200`).
  - Works seamlessly in both **Client Mode** and **Server Mode** (passes structured `filters` object to `api.fetcher` and automatically resets pagination to page 1).
  - Imperative controls `setColumnFilter(key, val)` and `clearColumnFilters()`.
- 📂 **Expandable Master-Detail Rows (`expandable`)**:
  - Render nested sub-tables, order items, or detail cards inside expandable row panels via `expandable={{ render: (row) => ... }}`.
  - Supports `accordion` mode (single expanded row at a time), `rowExpandable` predicate, `expandRowByClick`, `defaultExpandedKeys`, and imperative `toggleExpandRow`, `expandAllRows`, `collapseAllRows`.
- ✏️ **Inline Cell Editing (`onCellEdit` + `col.editable`)**:
  - Double-click any editable cell to edit inline using text, number, boolean, or select dropdown editors.
  - Built-in validation (`col.validateEdit`), `Enter` to commit (async supported), `Escape` to cancel, and instant optimistic UI updates.
- ⚡ **Contextual Bulk Actions Bar (`bulkActions`) & Summary Footer (`col.summary`)**:
  - Floating contextual **Bulk Actions Bar** (`TableBulkBar`) appears automatically when rows are selected (`selectable`), with per-action async loading states and `clearSelection` / `refresh` context.
  - Built-in **Summary / Aggregation Footer** (`<tfoot>`) supporting `"sum"`, `"avg"`, `"min"`, `"max"`, `"count"`, and custom aggregation functions over filtered records.
- 🌍 **Full Arabic RTL & Headless Support**:
  - Complete Arabic & English translations in `arMessages` / `enMessages` for all v1.4.0 controls, plus `columnVisibility`, `columnFilters`, and `expandable` exposed on `useAnyTable()`.

---

## [1.3.0] - 2026-11-16

### 🌟 Enterprise Server-Side Export & Enhancements
- 📊 **Server-Side Pagination Export (`fetchAllRows`)**:
  - Full support for exporting **all filtered rows** rather than only the current page when server-side pagination is active.
  - Added `exportable.fetchAllRows?: boolean | ((params) => Promise<TData[]>)`. AnyTable automatically passes active search, sorting, and filter parameters to retrieve full filtered results and format them with UTF-8 BOM CSV / JSON.
- 🚀 **Full-Control Custom Export (`onExport`)**:
  - Added `exportable.onExport?: (format, context) => Promise<void> | void` for enterprise streaming downloads or delegating report generation to backend endpoints.
- 🎯 **Client-Side Export Enhancement**:
  - Client-side tables now automatically export **all filtered & sorted records** across pages by default instead of only the active page slice.
- 📐 **Granular Export Scopes & Column Control**:
  - Added `scope?: "all" | "current-page" | "selected" | "auto"`.
  - Added `showScopeOptions?: boolean` to provide scope sub-options in the toolbar dropdown.
  - Added `col.exportable?: boolean` to exclude specific columns from exports.
  - Added `col.exportFormatter?: (value, row) => string` for custom cell values during export without altering React UI renderers.
- ⏳ **Reactive Export State**:
  - Added `isExporting` state with animated spinner and disabled state on the toolbar button to prevent duplicate export submissions. Exposed on `TableInstance` and `useAnyTable`.
- 🛡️ **API Stability**:
  - Secured `useAnyTableData` with `apiRef` to prevent re-fetch loops when `api={{ fetcher }}` is defined inline.

---

## [1.1.0] - 2026-10-13

### 🌟 New Features & Enhancements
- 📊 **Native Zero-Dependency Export Engine**:
  - Export data to **CSV** and **JSON** right from the table toolbar or programmatically.
  - **UTF-8 BOM (`\uFEFF`)** prepended to ensure Microsoft Excel correctly displays Arabic, international characters, and UTF-8 symbols without character corruption.
  - Added `exportable` prop supporting `{ csv: boolean, json: boolean, filename: string }`.
  - Exposed imperative `tableRef.current.exportData(format, filename)` controller method.
- 🌍 **First-Class Internationalization (i18n) & RTL Support**:
  - Full bidirectional support with `dir="ltr" | "rtl" | "auto"` and `locale="ar" | "en" | string`.
  - Built-in English and Arabic dictionary presets covering search placeholders, empty states, error messages, and pagination controls.
  - Automatic layout mirroring for headers, action buttons, pagination pills, and sort indicators when RTL is active.
  - Custom dictionary overrides via `messages` prop.
- 📌 **Column Pinning (Sticky Columns)**:
  - Added `pinned: "left" | "right"` support in `ColumnDef`.
  - Sticky offsets calculated dynamically for multi-column horizontal scrolling, with persistent shadows and background opacity.
- ↔️ **Interactive Column Resizing**:
  - Added `resizableColumns` table prop and `col.resizable` flag.
  - Smooth mouse-drag handles on table header cells with min-width constraints.
- 🧩 **Standalone Headless Hook (`useAnyTable`)**:
  - Introduced `useAnyTable()` headless hook enabling developers to consume table state, smart auto-columns, API pagination, and sorting with 100% custom UI components (e.g., Shadcn UI, Chakra, Tailwind).
- 🏷️ **npm Metadata & SEO Expansion**:
  - Expanded keywords and enriched package description for enhanced discoverability on npm registry and GitHub search.

---

## [1.0.4] - 2026-10-12

### ⚡ Architectural Breakthroughs
- 🚀 **Native Zero-Dependency DOM Virtualization**:
  - Handles **100,000+ rows** with continuous 60fps scrolling and zero frame drops.
  - Renders only visible viewport rows (~25 elements) without external dependencies (`0 KB` runtime overhead).
  - Smooth programmatic scrolling via `tableRef.current.scrollToIndex(index, align)`.
- 🌐 **Universal React Compatibility**:
  - Fully verified and tested against React 16.8+, React 17, React 18, and React 19.
  - Zero peer dependency warnings.
- 📦 **Zero Runtime Dependencies**:
  - Purged all external runtime libraries (`dependencies: 0`).
- 🕹️ **Imperative Controller API**:
  - Seamless support for both `ref={tableRef}` and `tableRef={tableRef}` with full TypeScript generics `<TData>`.
- ☑️ **Cross-Page Selection Persistence**:
  - Retains checked item states across pagination pages.

---

## [1.0.0] - 2026-10-10

### 🚀 Initial Public Release
- 🧠 **3-Tier Smart REST API Adapter**:
  - Level 1: Automatic zero-config array detection.
  - Level 2: Dot-notation response mapping (`data.records`, `pagination.total`).
  - Level 3: Custom response transformer.
- 🔍 **Dynamic Columns & Type Inference**:
  - Automatic key extraction and data type detection (currency, dates, badges, boolean switches, avatars, phone numbers).
- 🎨 **Theme Engine & 8 Presets**:
  - `default`, `midnight`, `emerald`, `ocean`, `luxury`, `crimson`, `minimal`, and `corporate`.
  - Complete Dark Mode support and CSS variables customization.
- 🔄 **Row Actions & Instant PATCH Switches**:
  - In-place toggle switches for quick server updates.
