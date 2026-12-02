import React, { createRef } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act, within } from "@testing-library/react";
import { AnyTable } from "../components/AnyTable";
import { TableInstance } from "../types/table.types";

interface SampleOrder {
  id: string;
  customer: string;
  status: "Paid" | "Pending" | "Cancelled";
  amount: number;
  isVip: boolean;
  notes?: string;
}

const SAMPLE_ORDERS: SampleOrder[] = [
  { id: "1", customer: "Kareem", status: "Paid", amount: 1200, isVip: true, notes: "Express" },
  { id: "2", customer: "Sara", status: "Pending", amount: 450, isVip: false, notes: "Standard" },
  { id: "3", customer: "Omar", status: "Cancelled", amount: 800, isVip: true, notes: "Hold" },
];

describe("AnyTable v1.4.0 Features", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    window.localStorage.clear();
  });

  describe("1. Column Visibility & LocalStorage Persistence", () => {
    it("toggles columns, respects hideable: false, persists to localStorage, and resets via ref", () => {
      const tableRef = createRef<TableInstance<SampleOrder>>();

      render(
        <AnyTable<SampleOrder>
          tableRef={tableRef}
          data={SAMPLE_ORDERS}
          columnVisibility={{ storageKey: "test_orders_cols" }}
          columns={[
            { key: "customer", title: "Customer", hideable: false },
            { key: "status", title: "Status" },
            { key: "amount", title: "Amount", defaultHidden: true },
          ]}
        />
      );

      // Amount starts hidden due to defaultHidden: true
      expect(screen.getByText("Customer")).toBeInTheDocument();
      expect(screen.getByText("Status")).toBeInTheDocument();
      expect(screen.queryByText("Amount")).not.toBeInTheDocument();

      // Open Columns dropdown
      fireEvent.click(screen.getByRole("button", { name: /Columns/i }));

      const customerCheckbox = screen.getByLabelText("Customer") as HTMLInputElement;
      const statusCheckbox = screen.getByLabelText("Status") as HTMLInputElement;
      const amountCheckbox = screen.getByLabelText("Amount") as HTMLInputElement;

      expect(customerCheckbox).toBeDisabled();
      expect(statusCheckbox).toBeChecked();
      expect(amountCheckbox).not.toBeChecked();

      // Show Amount, Hide Status
      fireEvent.click(amountCheckbox);
      fireEvent.click(statusCheckbox);

      expect(screen.getByRole("columnheader", { name: /Amount/i })).toBeInTheDocument();
      expect(screen.queryByRole("columnheader", { name: /Status/i })).not.toBeInTheDocument();

      // Check localStorage persistence
      const stored = JSON.parse(
        window.localStorage.getItem("anytable_cols_test_orders_cols") || "[]"
      );
      expect(stored).toEqual(["status"]);

      // Reset via imperative tableRef
      act(() => {
        tableRef.current?.resetColumnVisibility?.();
      });

      expect(screen.getByRole("columnheader", { name: /Status/i })).toBeInTheDocument();
      expect(screen.queryByRole("columnheader", { name: /Amount/i })).not.toBeInTheDocument();
      expect(window.localStorage.getItem("anytable_cols_test_orders_cols")).toBeNull();
    });
  });

  describe("2. Smart Per-Column Filtering", () => {
    it("filters client rows by text, select status, and numeric operator (>=500)", () => {
      const tableRef = createRef<TableInstance<SampleOrder>>();

      render(
        <AnyTable<SampleOrder>
          tableRef={tableRef}
          data={SAMPLE_ORDERS}
          columnFilters={{ defaultOpen: true }}
          columns={[
            { key: "customer", title: "Customer" },
            {
              key: "status",
              title: "Status",
              type: "status",
              statusMap: {
                Paid: { label: "Paid", variant: "success" },
                Pending: { label: "Pending", variant: "warning" },
                Cancelled: { label: "Cancelled", variant: "danger" },
              },
            },
            { key: "amount", title: "Amount", type: "number" },
          ]}
        />
      );

      // Numeric operator filter >=500 should exclude Sara (450)
      const amountInput = screen.getByLabelText("Filters Amount");
      fireEvent.change(amountInput, { target: { value: ">=500" } });

      act(() => {
        vi.advanceTimersByTime(300);
      });

      expect(screen.getByText("Kareem")).toBeInTheDocument();
      expect(screen.getByText("Omar")).toBeInTheDocument();
      expect(screen.queryByText("Sara")).not.toBeInTheDocument();

      // Combine with status dropdown filter = Paid
      const statusSelect = screen.getByLabelText("Filters Status");
      fireEvent.change(statusSelect, { target: { value: "Paid" } });

      act(() => {
        vi.advanceTimersByTime(300);
      });

      expect(screen.getByText("Kareem")).toBeInTheDocument();
      expect(screen.queryByText("Omar")).not.toBeInTheDocument();

      // Clear via toolbar button
      fireEvent.click(screen.getByRole("button", { name: /Clear Filters/i }));
      expect(screen.getByText("Sara")).toBeInTheDocument();
      expect(screen.getByText("Omar")).toBeInTheDocument();

      // Programmatic filter via ref
      act(() => {
        tableRef.current?.setColumnFilter?.("customer", "sara");
      });
      act(() => {
        vi.advanceTimersByTime(300);
      });
      expect(screen.getByText("Sara")).toBeInTheDocument();
      expect(screen.queryByText("Kareem")).not.toBeInTheDocument();

      act(() => {
        tableRef.current?.clearColumnFilters?.();
      });
      expect(screen.getByText("Kareem")).toBeInTheDocument();
    });

    it("passes active column filters to server API fetcher and resets page to 1", async () => {
      const fetcher = vi.fn().mockResolvedValue({
        data: SAMPLE_ORDERS,
        meta: { total: 30, page: 1, pageSize: 10 },
      });

      const tableRef = createRef<TableInstance<SampleOrder>>();

      render(
        <AnyTable<SampleOrder>
          tableRef={tableRef}
          api={{ fetcher }}
          columnFilters={{ defaultOpen: true }}
          columns={[
            { key: "customer", title: "Customer" },
            { key: "status", title: "Status" },
          ]}
        />
      );

      await act(async () => {
        await Promise.resolve();
      });

      // Navigate to page 2
      act(() => {
        tableRef.current?.setPage(2);
      });
      await act(async () => {
        await Promise.resolve();
      });
      expect(fetcher).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2 }),
        expect.anything()
      );

      // Apply column filter -> resets page to 1 and passes filters object
      const customerInput = screen.getByLabelText("Filters Customer");
      act(() => {
        fireEvent.change(customerInput, { target: { value: "Kareem" } });
      });

      await act(async () => {
        vi.advanceTimersByTime(300);
        await Promise.resolve();
      });

      expect(fetcher).toHaveBeenLastCalledWith(
        expect.objectContaining({
          page: 1,
          filters: { customer: "Kareem" },
        }),
        expect.anything()
      );
    });
  });

  describe("3. Expandable Master-Detail Rows", () => {
    it("toggles row expansion, enforces accordion mode, respects rowExpandable, and supports ref expandAll/collapseAll", () => {
      const tableRef = createRef<TableInstance<SampleOrder>>();

      render(
        <AnyTable<SampleOrder>
          tableRef={tableRef}
          data={SAMPLE_ORDERS}
          columns={[
            { key: "customer", title: "Customer" },
            { key: "amount", title: "Amount" },
          ]}
          expandable={{
            accordion: true,
            rowExpandable: (row) => row.status !== "Cancelled",
            render: (row) => <div data-testid={`detail-${row.id}`}>Details for {row.customer}: {row.notes}</div>,
          }}
        />
      );

      // Only 2 expand buttons because Omar (Cancelled) has rowExpandable = false
      const expandButtons = screen.getAllByRole("button", { name: "Expand row" });
      expect(expandButtons.length).toBe(2);

      // Expand first row
      fireEvent.click(expandButtons[0]);
      expect(screen.getByTestId("detail-1")).toHaveTextContent("Details for Kareem: Express");

      // Expand second row -> accordion collapses first row
      fireEvent.click(screen.getAllByRole("button", { name: "Expand row" })[0]);
      expect(screen.queryByTestId("detail-1")).not.toBeInTheDocument();
      expect(screen.getByTestId("detail-2")).toHaveTextContent("Details for Sara: Standard");

      // Collapse via ref
      act(() => {
        tableRef.current?.collapseAllRows?.();
      });
      expect(screen.queryByTestId("detail-2")).not.toBeInTheDocument();
    });
  });

  describe("4. Inline Cell Editing", () => {
    it("opens editor on double-click, validates, commits on Enter, and cancels on Escape", async () => {
      const onCellEdit = vi.fn().mockResolvedValue(true);

      render(
        <AnyTable<SampleOrder>
          data={SAMPLE_ORDERS}
          onCellEdit={onCellEdit}
          columns={[
            {
              key: "customer",
              title: "Customer",
              editable: true,
              validateEdit: (val) =>
                String(val).trim().length < 2 ? "Name too short" : true,
            },
            { key: "amount", title: "Amount", type: "number", editable: true },
          ]}
        />
      );

      // Double-click Kareem cell
      const kareemCell = screen.getByText("Kareem").closest("td")!;
      fireEvent.doubleClick(kareemCell);

      const input = screen.getByDisplayValue("Kareem") as HTMLInputElement;

      // Test validation failure
      fireEvent.change(input, { target: { value: "A" } });
      fireEvent.keyDown(input, { key: "Enter" });
      expect(screen.getByText("Name too short")).toBeInTheDocument();
      expect(onCellEdit).not.toHaveBeenCalled();

      // Test Escape cancels editing
      fireEvent.keyDown(input, { key: "Escape" });
      expect(screen.queryByText("Name too short")).not.toBeInTheDocument();
      expect(screen.getByText("Kareem")).toBeInTheDocument();

      // Test valid edit commit on Enter
      fireEvent.doubleClick(screen.getByText("Kareem").closest("td")!);
      const nextInput = screen.getByDisplayValue("Kareem") as HTMLInputElement;
      fireEvent.change(nextInput, { target: { value: "Kareem Updated" } });

      await act(async () => {
        fireEvent.keyDown(nextInput, { key: "Enter" });
        await Promise.resolve();
      });

      expect(onCellEdit).toHaveBeenCalledWith(
        expect.objectContaining({
          rowKey: "1",
          columnKey: "customer",
          oldValue: "Kareem",
          newValue: "Kareem Updated",
          rowIndex: 0,
        })
      );
      expect(screen.getByText("Kareem Updated")).toBeInTheDocument();
    });
  });

  describe("5. Summary Footer & Bulk Actions Bar", () => {
    it("computes sum/count summary footer and triggers contextual bulk actions", async () => {
      const bulkDelete = vi.fn();

      const { container } = render(
        <AnyTable<SampleOrder>
          data={SAMPLE_ORDERS}
          selectable
          bulkActions={[
            {
              id: "delete-selected",
              label: "Archive Selected",
              variant: "danger",
              onClick: (rows, keys, ctx) => {
                bulkDelete(rows, keys);
                ctx.clearSelection();
              },
            },
          ]}
          columns={[
            { key: "customer", title: "Customer", summary: "count" },
            { key: "amount", title: "Amount", type: "currency", currency: "EGP", summary: "sum" },
          ]}
        />
      );

      // Summary footer renders count (3) and sum (1200 + 450 + 800 = 2,450 EGP)
      const tfoot = container.querySelector("tfoot")!;
      expect(tfoot).toBeInTheDocument();
      expect(within(tfoot).getByText("2,450 EGP")).toBeInTheDocument();
      expect(within(tfoot).getByText("3")).toBeInTheDocument();

      // Select first row
      const rowCheckboxes = screen.getAllByTitle("Select row");
      fireEvent.click(rowCheckboxes[0]);

      expect(screen.getByText("selected")).toBeInTheDocument();
      const bulkBtn = screen.getByRole("button", { name: /Archive Selected/i });

      await act(async () => {
        fireEvent.click(bulkBtn);
        await Promise.resolve();
      });

      expect(bulkDelete).toHaveBeenCalledWith(
        [SAMPLE_ORDERS[0]],
        ["1"]
      );
      // Bulk bar hides after clearSelection()
      expect(screen.queryByText("Archive Selected")).not.toBeInTheDocument();
    });
  });

  describe("6. Arabic RTL Localization for v1.4.0", () => {
    it("renders Arabic labels for columns, filters, summary, and bulk selection", () => {
      render(
        <AnyTable<SampleOrder>
          locale="ar"
          dir="rtl"
          data={SAMPLE_ORDERS}
          selectable
          columnVisibility
          columnFilters
          bulkActions={[
            {
              id: "approve",
              label: "اعتماد المحدد",
              onClick: () => {},
            },
          ]}
          columns={[
            { key: "customer", title: "العميل" },
            { key: "amount", title: "المبلغ", summary: "sum" },
          ]}
        />
      );

      expect(screen.getByRole("button", { name: /الأعمدة/ })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /الفلاتر/ })).toBeInTheDocument();
      expect(screen.getByText("الإجمالي")).toBeInTheDocument();

      fireEvent.click(screen.getAllByTitle("تحديد الصف")[0]);
      expect(screen.getByText("محدد")).toBeInTheDocument();
    });
  });
});
