import React, { createRef } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act, within } from "@testing-library/react";
import { AnyTable } from "../components/AnyTable";
import { TableInstance } from "../types/table.types";

interface UxOrder {
  id: string;
  orderNumber: string;
  customer: string;
  status: string;
  amount: number;
  notes?: string;
}

const UX_ORDERS: UxOrder[] = [
  { id: "1", orderNumber: "ORD-01", customer: "Ahmed", status: "Paid", amount: 900, notes: "Short" },
  { id: "2", orderNumber: "ORD-02", customer: "Sara", status: "Pending", amount: 250, notes: "A very long delivery instruction note here" },
  { id: "3", orderNumber: "ORD-03", customer: "Omar", status: "Paid", amount: 300, notes: "Medium note" },
  { id: "4", orderNumber: "ORD-04", customer: "Laila", status: "Pending", amount: 750, notes: "Call first" },
];

describe("AnyTable High-Impact UX Suite", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  describe("1. Column Reordering (Drag & Drop + LocalStorage)", () => {
    it("reorders columns across header, body, and footer via drag & drop, respects reorderable: false, persists, and resets", () => {
      const tableRef = createRef<TableInstance<UxOrder>>();
      const onOrderChange = vi.fn();

      const props = {
        tableRef,
        data: UX_ORDERS,
        columnVisibility: { storageKey: "ux_shared_layout" },
        reorderableColumns: { onOrderChange },
        columns: [
          { key: "orderNumber", title: "Order #", reorderable: false, summary: "count" as const },
          { key: "customer", title: "Customer" },
          { key: "status", title: "Status" },
          { key: "amount", title: "Amount", summary: "sum" as const },
        ],
      };

      const { unmount, container } = render(<AnyTable<UxOrder> {...props} />);

      const getHeaderKeys = (root: HTMLElement) =>
        Array.from(root.querySelectorAll("thead tr:first-child th[data-col-key]")).map(
          (th) => th.getAttribute("data-col-key")
        );

      expect(getHeaderKeys(container)).toEqual(["orderNumber", "customer", "status", "amount"]);

      // Locked column cannot displace another column
      const lockedTh = container.querySelector('th[data-col-key="orderNumber"]')!;
      const customerTh = container.querySelector('th[data-col-key="customer"]')!;
      const amountTh = container.querySelector('th[data-col-key="amount"]')!;

      fireEvent.dragStart(lockedTh);
      fireEvent.dragOver(customerTh);
      fireEvent.drop(customerTh);
      expect(getHeaderKeys(container)).toEqual(["orderNumber", "customer", "status", "amount"]);

      // Drag Amount before Customer
      fireEvent.dragStart(amountTh);
      fireEvent.dragOver(customerTh);
      fireEvent.drop(customerTh);

      expect(getHeaderKeys(container)).toEqual(["orderNumber", "amount", "customer", "status"]);
      expect(onOrderChange).toHaveBeenCalledWith(["orderNumber", "amount", "customer", "status"]);

      // Body cells follow new column order
      const firstRowKeys = Array.from(
        container.querySelectorAll("tbody tr:first-child td[data-col-key]")
      ).map((td) => td.getAttribute("data-col-key"));
      expect(firstRowKeys).toEqual(["orderNumber", "amount", "customer", "status"]);

      // Summary footer follows new column order
      const footerKeys = Array.from(
        container.querySelectorAll("tfoot tr td[data-col-key]")
      ).map((td) => td.getAttribute("data-col-key"));
      expect(footerKeys).toEqual(["orderNumber", "amount", "customer", "status"]);

      // Persisted under shared storageKey
      expect(
        JSON.parse(window.localStorage.getItem("anytable_col_order_ux_shared_layout") || "[]")
      ).toEqual(["orderNumber", "amount", "customer", "status"]);

      // Re-mount restores order from localStorage
      unmount();
      const remounted = render(<AnyTable<UxOrder> {...props} />);
      expect(getHeaderKeys(remounted.container)).toEqual([
        "orderNumber",
        "amount",
        "customer",
        "status",
      ]);

      // Reset via imperative ref
      act(() => {
        tableRef.current?.resetColumnOrder?.();
      });
      expect(getHeaderKeys(remounted.container)).toEqual([
        "orderNumber",
        "customer",
        "status",
        "amount",
      ]);
      expect(window.localStorage.getItem("anytable_col_order_ux_shared_layout")).toBeNull();
    });
  });

  describe("2. Persistent Column Resizing + Double-Click Auto-Fit", () => {
    it("persists resized widths, auto-fits on double-click without triggering sort, and resets via ref", () => {
      const tableRef = createRef<TableInstance<UxOrder>>();
      const onResizeChange = vi.fn();

      const props = {
        tableRef,
        data: UX_ORDERS,
        resizableColumns: {
          storageKey: "ux_widths_key",
          minWidth: 70,
          maxWidth: 420,
          onResizeChange,
        },
        columns: [
          { key: "customer", title: "Customer", width: 120 },
          { key: "notes", title: "Notes", width: 100 },
        ],
      };

      const { unmount, container } = render(<AnyTable<UxOrder> {...props} />);

      const notesTh = container.querySelector('th[data-col-key="notes"]') as HTMLElement;
      const resizeHandle = within(notesTh).getByRole("separator");

      // Drag resize handle +80px
      fireEvent.mouseDown(resizeHandle, { clientX: 200 });
      fireEvent.mouseMove(document, { clientX: 280 });
      fireEvent.mouseUp(document);

      expect(notesTh.style.width).toBe("180px");
      expect(JSON.parse(window.localStorage.getItem("anytable_col_widths_ux_widths_key") || "{}")).toEqual({
        notes: 180,
      });

      // Double-click resize handle -> auto-fit to longest note (without triggering sort)
      fireEvent.doubleClick(resizeHandle);
      const autoFittedWidth = parseInt(notesTh.style.width, 10);
      expect(autoFittedWidth).toBeGreaterThan(220);
      expect(autoFittedWidth).toBeLessThanOrEqual(420);
      expect(tableRef.current?.getState().sortBy).toBeNull();

      // Re-mount restores persisted width
      unmount();
      const remounted = render(<AnyTable<UxOrder> {...props} />);
      const restoredNotesTh = remounted.container.querySelector(
        'th[data-col-key="notes"]'
      ) as HTMLElement;
      expect(parseInt(restoredNotesTh.style.width, 10)).toBe(autoFittedWidth);

      // Reset widths via ref
      act(() => {
        tableRef.current?.resetColumnWidths?.();
      });
      expect(restoredNotesTh.style.width).toBe("100px");
      expect(window.localStorage.getItem("anytable_col_widths_ux_widths_key")).toBeNull();
    });
  });

  describe("3. Multi-Column Sorting (Shift+Click + Priority Badges + Server sorts[])", () => {
    it("supports multi-column client sorting with priority badges and Shift+Click cycling", () => {
      const tableRef = createRef<TableInstance<UxOrder>>();

      const { container } = render(
        <AnyTable<UxOrder>
          tableRef={tableRef}
          data={UX_ORDERS}
          sorting={{ multi: true }}
          columns={[
            { key: "orderNumber", title: "Order #" },
            { key: "status", title: "Status" },
            { key: "amount", title: "Amount", type: "number" },
          ]}
        />
      );

      const getOrderNumbers = () =>
        Array.from(container.querySelectorAll('tbody tr td[data-col-key="orderNumber"]')).map(
          (td) => td.textContent?.trim()
        );

      const statusTh = container.querySelector('th[data-col-key="status"]')!;
      const amountTh = container.querySelector('th[data-col-key="amount"]')!;

      // 1. Plain click on Status -> Status ASC (Paid before Pending)
      fireEvent.click(statusTh);
      expect(tableRef.current?.getState().sorts).toEqual([{ key: "status", order: "asc" }]);
      expect(screen.queryByTestId("sort-priority-status")).not.toBeInTheDocument();

      // 2. Shift+Click Amount -> Status ASC, Amount ASC
      fireEvent.click(amountTh, { shiftKey: true });
      expect(tableRef.current?.getState().sorts).toEqual([
        { key: "status", order: "asc" },
        { key: "amount", order: "asc" },
      ]);
      expect(screen.getByTestId("sort-priority-status")).toHaveTextContent("1");
      expect(screen.getByTestId("sort-priority-amount")).toHaveTextContent("2");
      expect(getOrderNumbers()).toEqual(["ORD-03", "ORD-01", "ORD-02", "ORD-04"]);

      // 3. Second Shift+Click Amount -> Status ASC, Amount DESC
      fireEvent.click(amountTh, { shiftKey: true });
      expect(getOrderNumbers()).toEqual(["ORD-01", "ORD-03", "ORD-04", "ORD-02"]);

      // 4. Third Shift+Click Amount -> removes Amount from sorts
      fireEvent.click(amountTh, { shiftKey: true });
      expect(tableRef.current?.getState().sorts).toEqual([{ key: "status", order: "asc" }]);

      // 5. Programmatic setMultiSorting
      act(() => {
        tableRef.current?.setMultiSorting?.([
          { key: "status", order: "desc" },
          { key: "amount", order: "desc" },
        ]);
      });
      expect(getOrderNumbers()).toEqual(["ORD-04", "ORD-02", "ORD-01", "ORD-03"]);

      // 6. Plain click resets to single column sort
      fireEvent.click(amountTh);
      expect(tableRef.current?.getState().sorts).toEqual([{ key: "amount", order: "asc" }]);
    });

    it("passes sorts array to server API fetcher", async () => {
      const fetcher = vi.fn().mockResolvedValue({
        data: UX_ORDERS,
        meta: { total: 4, page: 1, pageSize: 10 },
      });

      const { container } = render(
        <AnyTable<UxOrder>
          api={{ fetcher }}
          sorting={{ multi: true }}
          columns={[
            { key: "status", title: "Status" },
            { key: "amount", title: "Amount" },
          ]}
        />
      );

      await act(async () => {
        await Promise.resolve();
      });

      const statusTh = container.querySelector('th[data-col-key="status"]')!;
      const amountTh = container.querySelector('th[data-col-key="amount"]')!;

      fireEvent.click(statusTh);
      await act(async () => {
        await Promise.resolve();
      });

      fireEvent.click(amountTh, { shiftKey: true });
      await act(async () => {
        await Promise.resolve();
      });

      expect(fetcher).toHaveBeenLastCalledWith(
        expect.objectContaining({
          sortBy: "status",
          sortOrder: "asc",
          sorts: [
            { key: "status", order: "asc" },
            { key: "amount", order: "asc" },
          ],
        }),
        expect.anything()
      );
    });
  });

  describe("4. Responsive Mobile Card View (responsiveMode='cards')", () => {
    const originalInnerWidth = window.innerWidth;

    afterEach(() => {
      Object.defineProperty(window, "innerWidth", {
        writable: true,
        configurable: true,
        value: originalInnerWidth,
      });
    });

    it("switches automatically between table on desktop and cards on narrow viewports", () => {
      Object.defineProperty(window, "innerWidth", {
        writable: true,
        configurable: true,
        value: 1200,
      });

      const { container } = render(
        <AnyTable<UxOrder>
          data={UX_ORDERS}
          responsiveMode={{ mode: "cards", breakpoint: 768 }}
          selectable
          columns={[
            { key: "orderNumber", title: "Order #", cardTitle: true },
            { key: "customer", title: "Customer" },
            { key: "amount", title: "Amount", type: "currency", currency: "EGP", summary: "sum" },
            { key: "notes", title: "Notes", hideInCard: true },
          ]}
        />
      );

      // Desktop renders standard table
      expect(container.querySelector("table")).toBeInTheDocument();
      expect(screen.queryByTestId("anytable-card-view")).not.toBeInTheDocument();

      // Resize to mobile viewport (375px)
      act(() => {
        Object.defineProperty(window, "innerWidth", {
          writable: true,
          configurable: true,
          value: 375,
        });
        window.dispatchEvent(new Event("resize"));
      });

      expect(container.querySelector("table")).not.toBeInTheDocument();
      expect(screen.getByTestId("anytable-card-view")).toBeInTheDocument();

      const firstCard = screen.getByTestId("table-card-1");
      expect(within(firstCard).getByText("ORD-01")).toBeInTheDocument();
      expect(within(firstCard).getByText("Ahmed")).toBeInTheDocument();
      // hideInCard column is excluded
      expect(within(firstCard).queryByText("Short")).not.toBeInTheDocument();

      // Card summary footer shows sum (900 + 250 + 300 + 750 = 2,200 EGP)
      expect(screen.getByTestId("card-view-summary")).toHaveTextContent("2,200 EGP");
    });

    it("supports expandable rows, actions, sort dropdown, and Arabic RTL in card view", async () => {
      const handleView = vi.fn();

      render(
        <AnyTable<UxOrder>
          locale="ar"
          dir="rtl"
          data={UX_ORDERS}
          responsiveMode={{ mode: "cards", alwaysCards: true }}
          selectable
          expandable={{
            render: (row) => <div data-testid={`card-detail-${row.id}`}>تفاصيل {row.orderNumber}</div>,
          }}
          actions={[{ id: "view", label: "عرض", onClick: handleView }]}
          columns={[
            { key: "orderNumber", title: "رقم الطلب", cardTitle: true },
            { key: "customer", title: "العميل" },
            { key: "amount", title: "المبلغ", type: "number", summary: "sum" },
          ]}
        />
      );

      expect(screen.getByText("ترتيب حسب:")).toBeInTheDocument();
      const firstCard = screen.getByTestId("table-card-1");

      // Expand details inside card
      fireEvent.click(within(firstCard).getByRole("button", { name: "توسيع الصف" }));
      expect(screen.getByTestId("card-detail-1")).toHaveTextContent("تفاصيل ORD-01");

      // Action button works inside card
      await act(async () => {
        fireEvent.click(within(firstCard).getByRole("button", { name: /عرض/ }));
        await Promise.resolve();
      });
      expect(handleView).toHaveBeenCalledWith(UX_ORDERS[0], expect.anything());
    });
  });
});
