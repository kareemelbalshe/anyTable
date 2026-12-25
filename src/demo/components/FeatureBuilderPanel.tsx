import React, { useMemo, useState } from "react";
import { AnyTable } from "../../components/AnyTable";
import { TABLE_FEATURE_PRESETS } from "../../config/featurePresets";
import { ColumnDef } from "../../types/column.types";
import { TableFeaturePreset, TableFeaturesConfig } from "../../types/table.types";

interface SampleOrder {
  id: string;
  orderNumber: string;
  customer: string;
  status: "Paid" | "Pending" | "Shipped";
  totalAmount: number;
  notes: string;
}

const SAMPLE_ORDERS: SampleOrder[] = [
  { id: "1", orderNumber: "ORD-1001", customer: "Ahmed Ali", status: "Paid", totalAmount: 4500, notes: "Express shipping" },
  { id: "2", orderNumber: "ORD-1002", customer: "Sara Mansour", status: "Pending", totalAmount: 1850, notes: "Awaiting confirmation" },
  { id: "3", orderNumber: "ORD-1003", customer: "Omar Khaled", status: "Shipped", totalAmount: 9200, notes: "VIP customer" },
  { id: "4", orderNumber: "ORD-1004", customer: "Mona Hassan", status: "Paid", totalAmount: 3100, notes: "Gift wrap" },
  { id: "5", orderNumber: "ORD-1005", customer: "Youssef Nabil", status: "Shipped", totalAmount: 6400, notes: "Standard delivery" },
  { id: "6", orderNumber: "ORD-1006", customer: "Nour Adel", status: "Pending", totalAmount: 2750, notes: "Call before arrival" },
  { id: "7", orderNumber: "ORD-1007", customer: "Karim Samir", status: "Paid", totalAmount: 5300, notes: "Invoice attached" },
];

const SAMPLE_COLUMNS: ColumnDef<SampleOrder>[] = [
  { key: "orderNumber", title: "Order #", sortable: true, hideable: false, summary: "count" },
  { key: "customer", title: "Customer", sortable: true, editable: true },
  {
    key: "status",
    title: "Status",
    type: "status",
    sortable: true,
    editable: true,
    editType: "select",
    statusMap: {
      Paid: { label: "Paid", variant: "success" },
      Pending: { label: "Pending", variant: "warning" },
      Shipped: { label: "Shipped", variant: "info" },
    },
  },
  {
    key: "totalAmount",
    title: "Total",
    type: "currency",
    currency: "EGP",
    sortable: true,
    editable: true,
    summary: "sum",
  },
  { key: "notes", title: "Notes", editable: true },
];

const PRESET_LIST: { id: TableFeaturePreset; label: string; desc: string }[] = [
  { id: "bare", label: "Bare", desc: "Headers + rows only" },
  { id: "minimal", label: "Minimal", desc: "Toolbar + headers only" },
  { id: "basic", label: "Basic", desc: "Single sort + pagination" },
  { id: "standard", label: "Standard", desc: "Default AnyTable" },
  { id: "crud", label: "CRUD Admin", desc: "Filters, select & CSV" },
  { id: "analytics", label: "Analytics / BI", desc: "Excel, print & views" },
  { id: "enterprise", label: "Enterprise", desc: "Full power suite" },
];

type ToggleKey =
  | "toolbar"
  | "header"
  | "search"
  | "sorting"
  | "multiSort"
  | "pagination"
  | "selection"
  | "actions"
  | "summary"
  | "export"
  | "print"
  | "columnFilters"
  | "columnVisibility"
  | "columnResizing"
  | "columnReordering"
  | "responsiveCards"
  | "expandable"
  | "inlineEditing"
  | "bulkActions"
  | "grouping"
  | "savedViews"
  | "keyboardNavigation"
  | "undoRedo";

const CORE_TOGGLES: { key: ToggleKey; label: string }[] = [
  { key: "toolbar", label: "Toolbar" },
  { key: "header", label: "Table Header" },
  { key: "search", label: "Search Bar" },
  { key: "sorting", label: "Sorting" },
  { key: "multiSort", label: "Multi-Sort (Shift)" },
  { key: "pagination", label: "Pagination" },
  { key: "selection", label: "Row Selection" },
  { key: "actions", label: "Row Actions" },
  { key: "summary", label: "Summary Footer" },
  { key: "export", label: "Export (CSV/XLS/JSON)" },
];

const ADVANCED_TOGGLES: { key: ToggleKey; label: string }[] = [
  { key: "columnFilters", label: "Column Filters" },
  { key: "columnVisibility", label: "Column Visibility" },
  { key: "columnResizing", label: "Column Resizing" },
  { key: "columnReordering", label: "Column Reordering" },
  { key: "responsiveCards", label: "Mobile Card View" },
  { key: "expandable", label: "Expandable Rows" },
  { key: "inlineEditing", label: "Inline Editing" },
  { key: "bulkActions", label: "Bulk Actions Bar" },
  { key: "grouping", label: "Row Grouping" },
  { key: "savedViews", label: "Saved Views" },
  { key: "keyboardNavigation", label: "Keyboard Nav & Copy" },
  { key: "print", label: "Print Preview" },
  { key: "undoRedo", label: "Undo / Redo" },
];

function getPresetDefaults(preset: TableFeaturePreset): Record<ToggleKey, boolean> {
  const p = TABLE_FEATURE_PRESETS[preset];
  return {
    toolbar: Boolean(p.toolbar),
    header: Boolean(p.header),
    search: Boolean(p.search),
    sorting: Boolean(p.sorting),
    multiSort: Boolean(p.multiSort),
    pagination: Boolean(p.pagination),
    selection: Boolean(p.selection),
    actions: Boolean(p.actions),
    summary: Boolean(p.summary),
    export: Boolean(p.export),
    print: Boolean(p.print),
    columnFilters: Boolean(p.columnFilters),
    columnVisibility: Boolean(p.columnVisibility),
    columnResizing: Boolean(p.columnResizing),
    columnReordering: Boolean(p.columnReordering),
    responsiveCards: Boolean(p.responsiveCards),
    expandable: Boolean(p.expandable),
    inlineEditing: Boolean(p.inlineEditing),
    bulkActions: Boolean(p.bulkActions),
    grouping: Boolean(p.grouping),
    savedViews: Boolean(p.savedViews),
    keyboardNavigation: Boolean(p.keyboardNavigation),
    undoRedo: Boolean(p.undoRedo),
  };
}

interface FeatureBuilderPanelProps {
  onCopySnippet: (text: string, title: string) => void;
}

export const FeatureBuilderPanel: React.FC<FeatureBuilderPanelProps> = ({
  onCopySnippet,
}) => {
  const [selectedPreset, setSelectedPreset] = useState<TableFeaturePreset>("crud");
  const [toggles, setToggles] = useState<Record<ToggleKey, boolean>>(() =>
    getPresetDefaults("crud")
  );
  const [codeMode, setCodeMode] = useState<"table" | "provider" | "factory">("table");
  const [copied, setCopied] = useState(false);

  const handleSelectPreset = (preset: TableFeaturePreset) => {
    setSelectedPreset(preset);
    setToggles(getPresetDefaults(preset));
  };

  const handleToggle = (key: ToggleKey) => {
    setToggles((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const diffEntries = useMemo(() => {
    const base = getPresetDefaults(selectedPreset);
    return (Object.keys(toggles) as ToggleKey[]).filter((k) => toggles[k] !== base[k]);
  }, [selectedPreset, toggles]);

  const featureObject = useMemo<TableFeaturesConfig<SampleOrder>>(() => {
    const cfg: TableFeaturesConfig<SampleOrder> = {};
    const base = getPresetDefaults(selectedPreset);
    for (const key of Object.keys(toggles) as ToggleKey[]) {
      if (toggles[key] === base[key]) continue;
      if (!toggles[key]) {
        (cfg as any)[key] = false;
      } else if (key === "export") {
        cfg.export = { csv: true, excel: true, json: true };
      } else if (key === "grouping") {
        cfg.grouping = "status";
      } else if (key === "pagination") {
        cfg.pagination = { defaultPageSize: 5 };
      } else {
        (cfg as any)[key] = true;
      }
    }
    return cfg;
  }, [selectedPreset, toggles]);

  const generatedCode = useMemo(() => {
    const base = getPresetDefaults(selectedPreset);
    const lines: string[] = [];
    for (const key of Object.keys(toggles) as ToggleKey[]) {
      if (toggles[key] === base[key]) continue;
      if (!toggles[key]) {
        lines.push(`    ${key}: false,`);
      } else if (key === "export") {
        lines.push(`    export: { csv: true, excel: true, json: true },`);
      } else if (key === "grouping") {
        lines.push(`    grouping: "status",`);
      } else {
        lines.push(`    ${key}: true,`);
      }
    }
    const featuresProp =
      lines.length > 0 ? `\n  features={{\n${lines.join("\n")}\n  }}` : "";

    if (codeMode === "provider") {
      return `import { AnyTableConfigProvider, AnyTable } from "@kareemelbalshe/any-table";
import "@kareemelbalshe/any-table/style.css";

export function App({ children }) {
  return (
    <AnyTableConfigProvider
      featurePreset="${selectedPreset}"${featuresProp.replace(/\n  /g, "\n      ")}
    >
      {children}
    </AnyTableConfigProvider>
  );
}`;
    }

    if (codeMode === "factory") {
      const factoryFeatures =
        lines.length > 0
          ? `,\n  features: {\n${lines.map((l) => l.slice(2)).join("\n")}\n  }`
          : "";
      return `import { createAnyTable } from "@kareemelbalshe/any-table";
import "@kareemelbalshe/any-table/style.css";

export const SystemTable = createAnyTable({
  featurePreset: "${selectedPreset}"${factoryFeatures},
});

// Use anywhere in your system:
// <SystemTable data={orders} columns={columns} />`;
    }

    return `import { AnyTable } from "@kareemelbalshe/any-table";
import "@kareemelbalshe/any-table/style.css";

<AnyTable
  title="Orders"
  data={orders}
  columns={columns}
  featurePreset="${selectedPreset}"${featuresProp}
/>`;
  }, [selectedPreset, toggles, codeMode]);

  const handleCopy = () => {
    navigator.clipboard?.writeText(generatedCode);
    setCopied(true);
    onCopySnippet(generatedCode, "Feature Config Snippet");
    setTimeout(() => setCopied(false), 2000);
  };

  const previewKey = `${selectedPreset}-${JSON.stringify(toggles)}`;

  return (
    <div className="flex flex-col gap-6 any-table-fade-in">
      {/* Controls */}
      <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-gray-800 rounded-3xl p-6 shadow-sm flex flex-col gap-5">
        <div>
          <h3 className="font-black text-lg text-gray-900 dark:text-white">
            🎛️ Interactive Feature Builder (Choose Only What Your System Needs)
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Pick a preset for your system type, toggle any classic or v2.0 feature on/off, preview it live, and copy the snippet for a single table or your entire app.
          </p>
        </div>

        {/* Preset Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {PRESET_LIST.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelectPreset(preset.id)}
              className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                selectedPreset === preset.id
                  ? "border-primary bg-primary/10 text-primary shadow-sm"
                  : "border-gray-200 dark:border-gray-800 hover:border-primary/40 text-gray-700 dark:text-gray-300"
              }`}
            >
              <div className="text-xs font-black">{preset.label}</div>
              <div className="text-[10px] opacity-75 mt-0.5">{preset.desc}</div>
            </button>
          ))}
        </div>

        {/* Toggle Checkboxes */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl bg-gray-50 dark:bg-slate-950/60 border border-gray-200/70 dark:border-gray-800">
            <div className="text-xs font-black text-gray-900 dark:text-white mb-3">
              Core / Classic Features
            </div>
            <div className="grid grid-cols-2 gap-2">
              {CORE_TOGGLES.map((item) => (
                <label
                  key={item.key}
                  className="flex items-center gap-2 text-xs text-gray-700 dark:text-gray-300 cursor-pointer select-none"
                >
                  <input
                    type="checkbox"
                    checked={toggles[item.key]}
                    onChange={() => handleToggle(item.key)}
                    className="w-3.5 h-3.5 rounded text-primary focus:ring-primary/30"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-gray-50 dark:bg-slate-950/60 border border-gray-200/70 dark:border-gray-800">
            <div className="text-xs font-black text-gray-900 dark:text-white mb-3">
              v1.4.0 / v2.0.0 Enterprise Features
            </div>
            <div className="grid grid-cols-2 gap-2">
              {ADVANCED_TOGGLES.map((item) => (
                <label
                  key={item.key}
                    className="flex items-center gap-2 text-xs text-gray-700 dark:text-gray-300 cursor-pointer select-none"
                >
                  <input
                    type="checkbox"
                    checked={toggles[item.key]}
                    onChange={() => handleToggle(item.key)}
                    className="w-3.5 h-3.5 rounded text-primary focus:ring-primary/30"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Code Output */}
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {[
                { id: "table", label: "Single Table" },
                { id: "provider", label: "Whole System (Provider)" },
                { id: "factory", label: "Factory (createAnyTable)" },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setCodeMode(m.id as any)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    codeMode === m.id
                      ? "bg-primary text-white"
                      : "bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-slate-700"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-gray-500 dark:text-gray-400">
                {diffEntries.length === 0
                  ? `Pure "${selectedPreset}" preset`
                  : `${diffEntries.length} custom override(s)`}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="px-3 py-1.5 rounded-xl bg-primary/10 text-primary text-xs font-bold hover:bg-primary hover:text-white transition cursor-pointer"
              >
                {copied ? "✓ Copied" : "📋 Copy Code"}
              </button>
            </div>
          </div>
          <pre className="p-4 rounded-2xl bg-slate-950 text-emerald-300 text-xs font-mono overflow-x-auto leading-relaxed">
            {generatedCode}
          </pre>
        </div>
      </div>

      {/* Live Preview */}
      <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-gray-800 rounded-3xl p-6 shadow-sm">
        <div className="text-xs font-black text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-4">
          Live Preview — Updating in Real Time
        </div>
        <AnyTable<SampleOrder>
          key={previewKey}
          title="Live Configured Table"
          subtitle={`Preset: ${selectedPreset}${diffEntries.length ? ` (+${diffEntries.length} overrides)` : ""}`}
          data={SAMPLE_ORDERS}
          columns={SAMPLE_COLUMNS}
          rowKey="id"
          featurePreset={selectedPreset}
          features={featureObject}
          actions={[
            {
              id: "inspect",
              label: "View",
              onClick: (row) => alert(`Order ${row.orderNumber} — ${row.customer}`),
            },
          ]}
          bulkActions={[
            {
              id: "archive",
              label: "Mark Reviewed",
              variant: "primary",
              onClick: (rows, _keys, ctx) => {
                alert(`Reviewed ${rows.length} orders`);
                ctx.clearSelection();
              },
            },
          ]}
          expandable={
            toggles.expandable
              ? {
                  render: (row) => (
                    <div className="p-3 text-xs text-gray-600 dark:text-gray-300">
                      <strong>Order Notes:</strong> {row.notes}
                    </div>
                  ),
                }
              : undefined
          }
          groupBy={toggles.grouping ? "status" : null}
          onCellEdit={async ({ row, columnKey, newValue }) => {
            (row as any)[columnKey] = newValue;
            return true;
          }}
        />
      </div>
    </div>
  );
};
