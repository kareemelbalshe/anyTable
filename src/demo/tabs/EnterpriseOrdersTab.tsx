import React, { useState, useMemo, useRef } from "react";
import { AnyTable } from "../../components/AnyTable";
import { TableInstance } from "../../types/table.types";
import { TablePreset } from "../../types/theme.types";
import {
  EnterpriseOrder,
  REAL_WORLD_ORDERS_DB,
  fetchEnterpriseOrdersApi,
} from "../enterpriseOrdersData";

export interface EnterpriseOrdersTabProps {
  selectedPreset: TablePreset;
  isDarkMode: boolean;
  isRtl?: boolean;
  onViewInvoice: (order: EnterpriseOrder) => void;
  showToast: (msg: string) => void;
}

export const EnterpriseOrdersTab: React.FC<EnterpriseOrdersTabProps> = ({
  selectedPreset,
  isDarkMode,
  isRtl = false,
  onViewInvoice,
  showToast,
}) => {
  const enterpriseTableRef = useRef<TableInstance<EnterpriseOrder>>(null);
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [enterpriseFilterTier, setEnterpriseFilterTier] = useState<string | null>(null);
  const [groupByKey, setGroupByKey] = useState<string | null>(null);
  const [previewCards, setPreviewCards] = useState(false);

  const kpiStats = useMemo(() => {
    const totalGmv = REAL_WORLD_ORDERS_DB.reduce((sum, o) => sum + o.totalAmount, 0);
    const deliveredCount = REAL_WORLD_ORDERS_DB.filter((o) => o.fulfillmentStatus === "Delivered").length;
    const inTransitCount = REAL_WORLD_ORDERS_DB.filter(
      (o) => o.fulfillmentStatus === "In Transit" || o.fulfillmentStatus === "Processing"
    ).length;
    const vipOrders = REAL_WORLD_ORDERS_DB.filter((o) => o.customer.tier === "VIP Platinum").length;

    return {
      totalGmv: totalGmv.toLocaleString("en-US"),
      deliveredCount,
      inTransitCount,
      vipOrders,
    };
  }, []);

  return (
    <div className="flex flex-col gap-6 any-table-fade-in">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm flex items-center gap-4 transition-colors">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center text-2xl font-black">
            💰
          </div>
          <div>
            <div className="text-xs text-gray-400 font-bold uppercase tracking-wider">Total GMV Volume</div>
            <div className="text-xl font-black text-gray-900 dark:text-white mt-0.5">{kpiStats.totalGmv} EGP</div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm flex items-center gap-4 transition-colors">
          <div className="w-12 h-12 rounded-2xl bg-blue-500/10 text-blue-500 flex items-center justify-center text-2xl font-black">
            📦
          </div>
          <div>
            <div className="text-xs text-gray-400 font-bold uppercase tracking-wider">Active Shipments</div>
            <div className="text-xl font-black text-gray-900 dark:text-white mt-0.5">{kpiStats.inTransitCount} In Transit</div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm flex items-center gap-4 transition-colors">
          <div className="w-12 h-12 rounded-2xl bg-purple-500/10 text-purple-500 flex items-center justify-center text-2xl font-black">
            👑
          </div>
          <div>
            <div className="text-xs text-gray-400 font-bold uppercase tracking-wider">VIP Platinum Orders</div>
            <div className="text-xl font-black text-gray-900 dark:text-white mt-0.5">{kpiStats.vipOrders} Orders</div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm flex items-center gap-4 transition-colors">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center text-2xl font-black">
            ⚡
          </div>
          <div>
            <div className="text-xs text-gray-400 font-bold uppercase tracking-wider">Delivered Rate</div>
            <div className="text-xl font-black text-gray-900 dark:text-white mt-0.5">
              {Math.round((kpiStats.deliveredCount / 120) * 100)}% Success
            </div>
          </div>
        </div>
      </div>

      {/* Batch Selection Action Bar */}
      {selectedOrderIds.length > 0 && (
        <div className="bg-primary/10 border border-primary/20 p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3 any-table-fade-in">
          <div className="flex items-center gap-2 text-xs font-bold text-primary">
            <span>✅</span>
            <span>{selectedOrderIds.length} Orders Selected</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                showToast(`Exported ${selectedOrderIds.length} orders to CSV successfully!`);
              }}
              className="px-3.5 py-1.5 bg-primary text-white text-xs font-bold rounded-xl shadow-md hover:bg-primary-soft active:scale-95 transition-all"
            >
              📥 Export CSV
            </button>
            <button
              onClick={() => {
                showToast(`Marked ${selectedOrderIds.length} orders as Express Priority!`);
              }}
              className="px-3.5 py-1.5 bg-amber-500 text-white text-xs font-bold rounded-xl shadow-md hover:bg-amber-600 active:scale-95 transition-all"
            >
              ⚡ Bulk Prioritize
            </button>
            <button
              onClick={() => {
                enterpriseTableRef.current?.clearSelection();
                setSelectedOrderIds([]);
              }}
              className="px-3 py-1.5 bg-gray-200 dark:bg-slate-800 text-xs font-bold rounded-xl hover:bg-gray-300 dark:hover:bg-slate-700 transition-all"
            >
              Clear Selection
            </button>
          </div>
        </div>
      )}

      {/* Feature Hint Pill Strip */}
      <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-gray-200/80 dark:border-gray-800 text-[11px] font-semibold text-gray-600 dark:text-gray-300">
        <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary font-bold">v2.0.0 Tips</span>
        <span>⌨️ Arrows / Ctrl+C / Space / Enter</span>
        <span className="text-gray-300 dark:text-gray-700">•</span>
        <span>↩️ Double-click edit + Ctrl+Z / Ctrl+Y</span>
        <span className="text-gray-300 dark:text-gray-700">•</span>
        <span>↕️ Drag headers to reorder</span>
        <span className="text-gray-300 dark:text-gray-700">•</span>
        <span>↔️ Double-click divider to Auto-Fit</span>
        <span className="text-gray-300 dark:text-gray-700">•</span>
        <span>🔀 Shift+Click for Multi-Sort</span>
        <span className="text-gray-300 dark:text-gray-700">•</span>
        <span>🖨️ Print & Excel (.xls)</span>
      </div>

      {/* Main Enterprise Table */}
      <AnyTable<EnterpriseOrder>
        key={`ent-${selectedPreset}-${isDarkMode ? "dark" : "light"}-${isRtl ? "rtl" : "ltr"}`}
        preset={selectedPreset}
        dir={isRtl ? "rtl" : "ltr"}
        locale={isRtl ? "ar" : "en"}
        tableRef={enterpriseTableRef}
        title="Enterprise Orders & Logistics Fulfillment"
        subtitle="Keyboard Nav (Arrows/Ctrl+C/Space/Enter) • Undo/Redo (Ctrl+Z) • Excel .xls & Print • Saved Views • Group By • Reorder • Auto-Fit."
        rowKey="id"
        exportable={{
          csv: true,
          excel: true,
          json: true,
          print: true,
          fetchAllRows: true,
          filename: "enterprise-orders",
        }}
        printable={true}
        keyboardNavigation={{
          onCopyCell: ({ text }) => showToast(`Copied cell value: ${text}`),
        }}
        undoRedo={{ maxHistory: 30, highlightDuration: 1800 }}
        resizableColumns={{ storageKey: "demo_enterprise_orders" }}
        reorderableColumns={{ storageKey: "demo_enterprise_orders" }}
        sorting={{ multi: true }}
        responsiveMode={{ mode: "cards", alwaysCards: previewCards }}
        columnVisibility={{ storageKey: "demo_enterprise_orders" }}
        groupBy={groupByKey ? { key: groupByKey, label: groupByKey, showCount: true, showSubtotals: true } : null}
        savedViews={{
          storageKey: "demo_enterprise_orders_views",
          presets: [
            {
              id: "preset-paid-high",
              name: "High Value Paid",
              icon: "💰",
              state: {
                filters: { paymentStatus: "Paid", totalAmount: ">=50000" },
                sorts: [{ key: "totalAmount", order: "desc" }],
              },
            },
            {
              id: "preset-in-transit",
              name: "In Transit",
              icon: "🚚",
              state: {
                filters: { fulfillmentStatus: "In Transit" },
              },
            },
            {
              id: "preset-grouped-status",
              name: "By Fulfillment",
              icon: "📊",
              state: {
                groupBy: "fulfillmentStatus",
              },
            },
          ],
        }}
        columnFilters={{ defaultOpen: true }}
        expandable={{
          render: (row) => (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-gray-200 dark:border-gray-800">
                <div className="font-bold text-gray-900 dark:text-white mb-2">
                  📦 Order Items ({row.itemCount})
                </div>
                <ul className="space-y-1.5 text-gray-600 dark:text-gray-300">
                  {row.items.map((item) => (
                    <li key={item.id} className="flex justify-between gap-2">
                      <span className="truncate">{item.name} × {item.quantity}</span>
                      <span className="font-mono font-bold shrink-0">
                        {(item.unitPrice * item.quantity).toLocaleString()} EGP
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-gray-200 dark:border-gray-800">
                <div className="font-bold text-gray-900 dark:text-white mb-2">
                  🚚 Shipping & Address
                </div>
                <p className="text-gray-600 dark:text-gray-300">
                  {row.shippingAddress.street}, {row.shippingAddress.city} ({row.shippingAddress.governorate})
                </p>
                <p className="text-gray-400 mt-1">
                  Carrier: <strong className="text-gray-700 dark:text-gray-200">{row.carrier}</strong>
                </p>
                <p className="text-gray-400 mt-1">
                  Payment: <strong className="text-gray-700 dark:text-gray-200">{row.paymentMethod}</strong>
                </p>
              </div>
              <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-gray-200 dark:border-gray-800">
                <div className="font-bold text-gray-900 dark:text-white mb-2">
                  🧾 Financial Breakdown
                </div>
                <div className="flex justify-between text-gray-500">
                  <span>Subtotal:</span>
                  <span className="font-mono">{row.subtotal.toLocaleString()} EGP</span>
                </div>
                <div className="flex justify-between text-gray-500 mt-1">
                  <span>VAT (14%):</span>
                  <span className="font-mono">{row.tax.toLocaleString()} EGP</span>
                </div>
                <div className="flex justify-between text-gray-500 mt-1">
                  <span>Shipping Fee:</span>
                  <span className="font-mono">{row.shippingFee.toLocaleString()} EGP</span>
                </div>
                <div className="flex justify-between font-bold text-primary border-t border-gray-100 dark:border-gray-800 pt-1.5 mt-1.5">
                  <span>Grand Total:</span>
                  <span className="font-mono">{row.totalAmount.toLocaleString()} EGP</span>
                </div>
              </div>
            </div>
          ),
        }}
        onCellEdit={async ({ row, columnKey, newValue }) => {
          if (columnKey === "fulfillmentStatus") {
            row.fulfillmentStatus = newValue;
          } else if (columnKey === "totalAmount") {
            row.totalAmount = Number(newValue);
          }
          showToast(`Updated ${row.orderNumber} (${columnKey}) → ${newValue}`);
          return true;
        }}
        bulkActions={[
          {
            id: "bulk-express",
            label: "Mark Express Priority",
            icon: "⚡",
            variant: "warning",
            onClick: (rows, _, ctx) => {
              rows.forEach((r) => {
                r.isExpressShipping = true;
              });
              showToast(`Marked ${rows.length} orders as Express Priority!`);
              ctx.clearSelection();
              ctx.refresh();
            },
          },
          {
            id: "bulk-export-selected",
            label: "Export Selected CSV",
            icon: "📥",
            variant: "primary",
            onClick: async (rows) => {
              await enterpriseTableRef.current?.exportData?.("csv", "selected-orders", "selected");
              showToast(`Exported ${rows.length} selected orders to CSV!`);
            },
          },
        ]}
        actionsWidth={340}
        api={{
          fetcher: fetchEnterpriseOrdersApi,
          params: enterpriseFilterTier ? { tier: enterpriseFilterTier } : undefined,
        }}
        headerActions={
          <div className="flex items-center gap-2">
            <select
              value={enterpriseFilterTier || ""}
              onChange={(e) => {
                const val = e.target.value || null;
                setEnterpriseFilterTier(val);
                enterpriseTableRef.current?.refresh();
              }}
              className="px-3 py-2 rounded-xl bg-gray-100 dark:bg-slate-800 text-xs font-bold text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 focus:outline-none cursor-pointer"
            >
              <option value="">All Customer Tiers</option>
              <option value="VIP Platinum">👑 VIP Platinum</option>
              <option value="Gold">🥇 Gold</option>
              <option value="Silver">🥈 Silver</option>
              <option value="Standard">Standard</option>
            </select>

            <select
              value={groupByKey || ""}
              onChange={(e) => {
                const val = e.target.value || null;
                setGroupByKey(val);
              }}
              className="px-3 py-2 rounded-xl bg-gray-100 dark:bg-slate-800 text-xs font-bold text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 focus:outline-none cursor-pointer"
              title="Group rows by column"
            >
              <option value="">No Grouping</option>
              <option value="fulfillmentStatus">📊 Group: Fulfillment</option>
              <option value="paymentStatus">💳 Group: Payment</option>
              <option value="shippingAddress.city">📍 Group: City</option>
            </select>

            <button
              type="button"
              onClick={() => setPreviewCards((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all active:scale-95 cursor-pointer ${
                previewCards
                  ? "bg-primary/15 text-primary border-primary/40"
                  : "bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-gray-700 hover:bg-gray-200 dark:hover:bg-slate-700"
              }`}
              title="Toggle mobile cards preview"
            >
              <span>{previewCards ? "📋 Table View" : "📱 Mobile Cards"}</span>
            </button>

            <button
              onClick={() => {
                showToast("Opened 'Create New Order' Wizard!");
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-soft shadow-md shadow-primary/20 active:scale-95 transition-all"
            >
              <span>＋</span>
              <span>New Order</span>
            </button>
          </div>
        }
        columns={[
          {
            key: "orderNumber",
            title: "Order #",
            width: 110,
            minWidth: 100,
            sortable: true,
            hideable: false,
            reorderable: false,
            cardTitle: true,
            summary: "count",
            render: (val) => (
              <span className="font-mono font-bold text-xs text-primary bg-primary/10 px-2 py-1 rounded-lg border border-primary/20">
                {val}
              </span>
            ),
          },
          {
            key: "customer.name",
            title: "Customer Profile",
            minWidth: 220,
            sortable: true,
            render: (_, row) => (
              <div className="flex items-center gap-3">
                <img
                  src={row.customer.avatar}
                  alt={row.customer.name}
                  className="w-9 h-9 rounded-full object-cover border border-gray-200 dark:border-gray-700 shadow-sm shrink-0"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src =
                      row.customer.name === "Kareem Elbalshe"
                        ? "https://github.com/kareemelbalshe.png"
                        : "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%2394a3b8'%3E%3Cpath d='M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z'/%3E%3C/svg%3E";
                  }}
                />
                <div>
                  <div className="font-bold text-xs text-gray-900 dark:text-white flex items-center gap-1.5">
                    {row.customer.name}
                    {row.customer.tier === "VIP Platinum" && (
                      <span className="text-[10px] bg-amber-500/10 text-amber-500 font-black px-1.5 py-0.2 rounded border border-amber-500/20">
                        👑 VIP
                      </span>
                    )}
                    {row.customer.name === "Kareem Elbalshe" && (
                      <span className="text-[10px] bg-primary/15 text-primary font-black px-1.5 py-0.2 rounded border border-primary/30">
                        Author
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-gray-400 font-mono">{row.customer.phone}</div>
                </div>
              </div>
            ),
          },
          {
            key: "itemCount",
            title: "Products",
            minWidth: 140,
            render: (count, row) => (
              <div>
                <div className="font-bold text-xs text-gray-800 dark:text-gray-200">
                  {count} item{count > 1 ? "s" : ""}
                </div>
                <div className="text-[11px] text-gray-400 truncate max-w-[140px]" title={row.items.map((i) => i.name).join(", ")}>
                  {row.items[0]?.name}
                  {row.items.length > 1 && ` +${row.items.length - 1} more`}
                </div>
              </div>
            ),
          },
          {
            key: "totalAmount",
            title: "Total Amount",
            minWidth: 150,
            type: "currency",
            currency: "EGP",
            sortable: true,
            editable: true,
            filterPlaceholder: "e.g. >=50000",
            summary: "sum",
            validateEdit: (val) => (Number(val) <= 0 ? "Must be > 0" : true),
          },
          {
            key: "paymentStatus",
            title: "Payment",
            minWidth: 120,
            type: "status",
            sortable: true,
            statusMap: {
              Paid: { label: "Paid", variant: "success" },
              Pending: { label: "Pending", variant: "warning" },
              Refunded: { label: "Refunded", variant: "neutral" },
              Failed: { label: "Failed", variant: "danger" },
            },
          },
          {
            key: "fulfillmentStatus",
            title: "Fulfillment",
            minWidth: 140,
            type: "status",
            sortable: true,
            editable: true,
            editType: "select",
            statusMap: {
              Delivered: { label: "Delivered", variant: "success" },
              "In Transit": { label: "In Transit", variant: "info" },
              Processing: { label: "Processing", variant: "warning" },
              "Out for Delivery": { label: "Out for Delivery", variant: "info" },
              Cancelled: { label: "Cancelled", variant: "danger" },
            },
          },
          {
            key: "shippingAddress.city",
            title: "Destination",
            minWidth: 140,
            sortable: true,
            render: (_, row) => (
              <div className="text-xs">
                <div className="font-bold text-gray-800 dark:text-gray-200">📍 {row.shippingAddress.city}</div>
                <div className="text-[11px] text-gray-400">{row.carrier}</div>
              </div>
            ),
          },
        ]}
        actions={[
          {
            id: "express-toggle",
            type: "switch",
            label: "Express",
            checked: (row) => row.isExpressShipping,
            onChange: async (row, nextChecked, context) => {
              row.isExpressShipping = nextChecked;
              showToast(`Order ${row.orderNumber}: Express Shipping set to ${nextChecked ? "ON ⚡" : "OFF"}`);
              context.refresh();
            },
          },
          {
            id: "view-invoice",
            label: "Invoice",
            icon: "📄",
            variant: "primary",
            onClick: (row) => onViewInvoice(row),
          },
          {
            id: "whatsapp",
            label: "WhatsApp",
            icon: "💬",
            variant: "success",
            onClick: (row) => showToast(`Opening WhatsApp chat with ${row.customer.name} (${row.customer.phone})`),
          },
          {
            id: "cancel-order",
            label: "Cancel",
            icon: "🗑️",
            variant: "danger",
            show: (row) => row.fulfillmentStatus !== "Cancelled" && row.fulfillmentStatus !== "Delivered",
            confirmation: {
              title: "Cancel & Refund Order",
              message: (row) =>
                `Are you sure you want to cancel ${row.orderNumber} for ${row.customer.name}? Total amount (${row.totalAmount.toLocaleString()} EGP) will be refunded.`,
              confirmText: "Yes, Cancel Order",
              cancelText: "Keep Active",
            },
            onClick: async (row, context) => {
              row.fulfillmentStatus = "Cancelled";
              row.paymentStatus = "Refunded";
              showToast(`Order ${row.orderNumber} has been CANCELLED and REFUNDED.`);
              context.refresh();
            },
          },
        ]}
        selectable
        onSelectionChange={(_, keys) => {
          setSelectedOrderIds(keys as string[]);
        }}
      />
    </div>
  );
};
