import React, { useRef, useState } from "react";
import { AnyTable } from "../../components/AnyTable";
import { TableInstance } from "../../types/table.types";
import { TablePreset } from "../../types/theme.types";
import { ApiFetcherParams } from "../../types/api.types";

export interface EnterpriseSuiteTabProps {
  selectedPreset: TablePreset;
  isDarkMode: boolean;
  isRtl?: boolean;
}

interface OrgNode {
  id: string;
  name: string;
  lead: string;
  headcount: number;
  budget: number;
  status: "Active" | "Planning" | "Review";
  children?: OrgNode[];
}

const ORG_TREE_DATA: OrgNode[] = [
  {
    id: "dept-eng",
    name: "Engineering Division",
    lead: "Kareem Elbalshe",
    headcount: 42,
    budget: 2400000,
    status: "Active",
    children: [
      {
        id: "team-fe",
        name: "Frontend Platform",
        lead: "Sara El-Sayed",
        headcount: 14,
        budget: 820000,
        status: "Active",
        children: [
          { id: "task-1", name: "AnyTable Core & Virtualizer", lead: "Kareem Elbalshe", headcount: 4, budget: 280000, status: "Active" },
          { id: "task-2", name: "Design System Tokens", lead: "Nouran Khalil", headcount: 5, budget: 240000, status: "Active" },
        ],
      },
      {
        id: "team-be",
        name: "API & Cloud Infrastructure",
        lead: "Omar Khaled",
        headcount: 18,
        budget: 1120000,
        status: "Active",
        children: [
          { id: "task-3", name: "Cursor Pagination Gateway", lead: "Omar Khaled", headcount: 6, budget: 410000, status: "Review" },
          { id: "task-4", name: "Multi-Region Read Replicas", lead: "Hassan Fawzy", headcount: 7, budget: 460000, status: "Active" },
        ],
      },
    ],
  },
  {
    id: "dept-prod",
    name: "Product & Design",
    lead: "Layla Ibrahim",
    headcount: 16,
    budget: 960000,
    status: "Active",
    children: [
      { id: "team-ux", name: "UX Research & Mobile", lead: "Zainab Kamal", headcount: 6, budget: 350000, status: "Planning" },
      { id: "team-pm", name: "Enterprise Product Ops", lead: "Layla Ibrahim", headcount: 10, budget: 610000, status: "Active" },
    ],
  },
  {
    id: "dept-ops",
    name: "Logistics & Operations",
    lead: "Tarek Shalaby",
    headcount: 28,
    budget: 1580000,
    status: "Active",
    children: [
      { id: "team-cairo", name: "Cairo Fulfillment Hub", lead: "Youssef Salem", headcount: 15, budget: 890000, status: "Active" },
      { id: "team-alex", name: "Alexandria Hub", lead: "Fatima Zaki", headcount: 13, budget: 690000, status: "Review" },
    ],
  },
];

interface StreamEvent {
  id: string;
  eventCode: string;
  service: string;
  severity: "INFO" | "WARN" | "ERROR";
  latencyMs: number;
  cursorTag: string;
}

const STREAM_DB: StreamEvent[] = Array.from({ length: 500 }, (_, i) => ({
  id: `evt-${i + 1}`,
  eventCode: `EVT-${String(10000 + i)}`,
  service: ["orders-api", "payments-worker", "search-index", "auth-gateway"][i % 4],
  severity: i % 11 === 0 ? "ERROR" : i % 4 === 0 ? "WARN" : "INFO",
  latencyMs: 25 + ((i * 37) % 420),
  cursorTag: `cur_${i + 1}`,
}));

async function fetchCursorEvents(params: ApiFetcherParams) {
  await new Promise((r) => setTimeout(r, 220));
  const limit = params.pageSize || 25;
  const cursorStr = typeof params.cursor === "string" ? params.cursor : null;
  let startIdx = 0;

  let filtered = STREAM_DB;
  if (params.search && params.search.trim()) {
    const q = params.search.trim().toLowerCase();
    filtered = filtered.filter(
      (e) =>
        e.eventCode.toLowerCase().includes(q) ||
        e.service.toLowerCase().includes(q) ||
        e.severity.toLowerCase().includes(q)
    );
  }

  if (cursorStr) {
    const foundIdx = filtered.findIndex((e) => e.cursorTag === cursorStr);
    startIdx = foundIdx !== -1 ? foundIdx + 1 : filtered.length;
  }

  const slice = filtered.slice(startIdx, startIdx + limit);
  const hasMore = startIdx + slice.length < filtered.length;
  const nextCursor = hasMore ? slice[slice.length - 1]?.cursorTag ?? null : null;

  return {
    data: slice,
    meta: {
      total: filtered.length,
      page: params.page || 1,
      pageSize: limit,
      nextCursor,
      hasNextPage: hasMore,
    },
  };
}

interface ReleaseNoteRow {
  id: string;
  module: string;
  feature: string;
  category: "UX" | "Enterprise" | "DX";
  deps: number;
}

const SLOTS_SHOWCASE_DATA: ReleaseNoteRow[] = [
  { id: "r1", module: "Column Reordering", feature: "HTML5 Drag & Drop + localStorage", category: "UX", deps: 0 },
  { id: "r2", module: "Auto-Fit Resizing", feature: "Double-click divider + persistent widths", category: "UX", deps: 0 },
  { id: "r3", module: "Multi-Column Sort", feature: "Shift+Click priority badges & sorts[] API", category: "UX", deps: 0 },
  { id: "r4", module: "Responsive Cards", feature: "Auto mobile card layout", category: "UX", deps: 0 },
  { id: "r5", module: "Row Grouping", feature: "Collapsible groups + subtotals", category: "Enterprise", deps: 0 },
  { id: "r6", module: "Saved Views", feature: "Named presets + atomic server fetch", category: "Enterprise", deps: 0 },
  { id: "r7", module: "Infinite Scroll", feature: "Cursor pagination + virtualizer", category: "Enterprise", deps: 0 },
  { id: "r8", module: "Tree Data", feature: "Nested hierarchy + lazy loading", category: "Enterprise", deps: 0 },
  { id: "r9", module: "Keyboard Nav", feature: "Arrows, Ctrl+C, Space, Enter", category: "DX", deps: 0 },
  { id: "r10", module: "Print & Excel .xls", feature: "SpreadsheetML + RTL print view", category: "DX", deps: 0 },
  { id: "r11", module: "Undo / Redo", feature: "Ctrl+Z/Y history + flash highlight", category: "DX", deps: 0 },
  { id: "r12", module: "Component Slots", feature: "Override search, pagination & more", category: "DX", deps: 0 },
];

const CustomSlotSearch = ({ value, onChange, placeholder }: any) => (
  <div className="relative flex items-center min-w-[240px]">
    <span className="absolute start-3 text-primary text-xs">✨</span>
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder || "Custom slot search..."}
      className="w-full ps-8 pe-3 py-1.5 rounded-full bg-primary/10 border border-primary/30 text-xs font-semibold text-gray-900 dark:text-white placeholder:text-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/40"
    />
  </div>
);

const CustomSlotPagination = ({ page, totalPages, onPageChange }: any) => (
  <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-800 bg-primary/5 flex items-center justify-between gap-3 text-xs">
    <span className="font-bold text-primary">
      Custom Pagination Slot — {page} / {Math.max(totalPages, 1)}
    </span>
    <div className="flex items-center gap-2">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        className="px-3 py-1 rounded-full bg-white dark:bg-slate-800 border border-primary/30 font-bold text-primary disabled:opacity-40 cursor-pointer"
      >
        ← Prev
      </button>
      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        className="px-3 py-1 rounded-full bg-primary text-white font-bold disabled:opacity-40 cursor-pointer"
      >
        Next →
      </button>
    </div>
  </div>
);

export const EnterpriseSuiteTab: React.FC<EnterpriseSuiteTabProps> = ({
  selectedPreset,
  isDarkMode,
  isRtl = false,
}) => {
  const treeRef = useRef<TableInstance<OrgNode>>(null);
  const [lastCursor, setLastCursor] = useState<string | number | null>(null);

  return (
    <div className="flex flex-col gap-8 any-table-fade-in">
      {/* 1. Tree Data Showcase */}
      <section className="flex flex-col gap-3">
        <AnyTable<OrgNode>
          key={`tree-${selectedPreset}-${isDarkMode ? "dark" : "light"}-${isRtl ? "rtl" : "ltr"}`}
          preset={selectedPreset}
          dir={isRtl ? "rtl" : "ltr"}
          locale={isRtl ? "ar" : "en"}
          tableRef={treeRef}
          title="🌳 Hierarchical Tree Data (Org & Budget Breakdown)"
          subtitle="Nested departments, teams, and projects with parent-preserving search, recursive sorting, and expandable tree nodes."
          data={ORG_TREE_DATA}
          rowKey="id"
          pagination={false}
          treeData={{ indentSize: 24, defaultExpandedDepth: 1 }}
          sorting={{ multi: true }}
          headerActions={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => treeRef.current?.expandAllTreeRows?.()}
                className="px-3 py-1.5 rounded-xl bg-primary/10 text-primary text-xs font-bold hover:bg-primary hover:text-white transition cursor-pointer"
              >
                Expand All
              </button>
              <button
                type="button"
                onClick={() => treeRef.current?.collapseAllTreeRows?.()}
                className="px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-gray-200 text-xs font-bold hover:bg-gray-200 dark:hover:bg-slate-700 transition cursor-pointer"
              >
                Collapse All
              </button>
            </div>
          }
          columns={[
            { key: "name", title: "Department / Team / Project", minWidth: 260 },
            { key: "lead", title: "Owner", minWidth: 160 },
            { key: "headcount", title: "Headcount", type: "number", summary: "sum" },
            { key: "budget", title: "Budget", type: "currency", currency: "EGP", summary: "sum" },
            {
              key: "status",
              title: "Status",
              type: "status",
              statusMap: {
                Active: { label: "Active", variant: "success" },
                Planning: { label: "Planning", variant: "info" },
                Review: { label: "Review", variant: "warning" },
              },
            },
          ]}
        />
      </section>

      {/* 2. Cursor-Based Infinite Scroll + Virtualization Showcase */}
      <section className="flex flex-col gap-3">
        <AnyTable<StreamEvent>
          key={`inf-${selectedPreset}-${isDarkMode ? "dark" : "light"}-${isRtl ? "rtl" : "ltr"}`}
          preset={selectedPreset}
          dir={isRtl ? "rtl" : "ltr"}
          locale={isRtl ? "ar" : "en"}
          title="♾️ Infinite Scroll + Cursor Pagination (500 Live Events)"
          subtitle="Scroll down inside the virtualized viewport to automatically stream the next cursor batch (25 rows/request)."
          rowKey="id"
          api={{ fetcher: fetchCursorEvents }}
          infiniteScroll={{
            pageSize: 25,
            maxHeight: 420,
            threshold: 120,
            onLoadMore: ({ nextCursor }) => setLastCursor(nextCursor ?? null),
          }}
          virtualized={{ rowHeight: 46, maxHeight: 420 }}
          headerActions={
            <span className="px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-xs font-mono font-bold">
              cursor: {lastCursor ? String(lastCursor) : "initial"}
            </span>
          }
          columns={[
            { key: "eventCode", title: "Event Code", minWidth: 130 },
            { key: "service", title: "Service", minWidth: 150 },
            {
              key: "severity",
              title: "Severity",
              type: "status",
              statusMap: {
                INFO: { label: "INFO", variant: "info" },
                WARN: { label: "WARN", variant: "warning" },
                ERROR: { label: "ERROR", variant: "danger" },
              },
            },
            {
              key: "latencyMs",
              title: "Latency (ms)",
              type: "number",
              summary: "avg",
            },
            { key: "cursorTag", title: "Cursor Token", minWidth: 120 },
          ]}
        />
      </section>

      {/* 3. Custom Slots Override Showcase */}
      <section className="flex flex-col gap-3">
        <AnyTable<ReleaseNoteRow>
          key={`slots-${selectedPreset}-${isDarkMode ? "dark" : "light"}-${isRtl ? "rtl" : "ltr"}`}
          preset={selectedPreset}
          dir={isRtl ? "rtl" : "ltr"}
          locale={isRtl ? "ar" : "en"}
          title="🧩 Custom Slots Override Showcase (v2.0.0 Features)"
          subtitle="Replaces built-in search & pagination via slots={{ search, pagination }} while keeping 100% of AnyTable filtering, sorting & state."
          data={SLOTS_SHOWCASE_DATA}
          rowKey="id"
          pagination={{ defaultPageSize: 5 }}
          slots={{
            search: CustomSlotSearch,
            pagination: CustomSlotPagination,
          }}
          columns={[
            { key: "module", title: isRtl ? "الميزة" : "Feature", minWidth: 180 },
            { key: "feature", title: isRtl ? "التفاصيل" : "Highlights", minWidth: 260 },
            {
              key: "category",
              title: isRtl ? "الفئة" : "Suite",
              type: "status",
              statusMap: {
                UX: { label: "UX", variant: "info" },
                Enterprise: { label: "Enterprise", variant: "success" },
                DX: { label: "DX", variant: "warning" },
              },
            },
            { key: "deps", title: isRtl ? "التبعيات" : "Runtime Deps", type: "number" },
          ]}
        />
      </section>
    </div>
  );
};
