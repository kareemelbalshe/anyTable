import React, { createRef } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act, within } from "@testing-library/react";
import { AnyTable } from "../components/AnyTable";
import { TableInstance } from "../types/table.types";

interface EntOrder {
  id: string;
  orderNumber: string;
  customer: string;
  status: "Paid" | "Pending" | "Cancelled";
  amount: number;
  vip?: boolean;
}

const ENT_ORDERS: EntOrder[] = [
  { id: "1", orderNumber: "ORD-1", customer: "Ahmed", status: "Paid", amount: 1000, vip: true },
  { id: "2", orderNumber: "ORD-2", customer: "Sara", status: "Pending", amount: 400, vip: false },
  { id: "3", orderNumber: "ORD-3", customer: "Omar", status: "Paid", amount: 500, vip: true },
  { id: "4", orderNumber: "ORD-4", customer: "Laila", status: "Pending", amount: 600, vip: true },
];

interface TreeNode {
  id: string;
  name: string;
  budget: number;
  children?: TreeNode[];
}

const TREE_DATA: TreeNode[] = [
  {
    id: "dept-1",
    name: "Engineering",
    budget: 500000,
    children: [
      {
        id: "team-1",
        name: "Frontend",
        budget: 200000,
        children: [{ id: "task-1", name: "AnyTable Virtualizer", budget: 50000 }],
      },
      { id: "team-2", name: "Backend", budget: 300000 },
    ],
  },
  {
    id: "dept-2",
    name: "Design",
    budget: 120000,
    children: [{ id: "team-3", name: "UI Systems", budget: 120000 }],
  },
];

describe("AnyTable Enterprise & Dashboard Suite", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  describe("1. Row Grouping + Subtotals (groupBy)", () => {
    it("groups rows, displays counts and per-group subtotals, collapses/expands, and works with ref controls & virtualization", () => {
      const tableRef = createRef<TableInstance<EntOrder>>();

      render(
        <AnyTable<EntOrder>
          tableRef={tableRef}
          data={ENT_ORDERS}
          groupBy={{ key: "status", label: "Status" }}
          virtualized={{ rowHeight: 48, maxHeight: 420 }}
          columns={[
            { key: "orderNumber", title: "Order #" },
            { key: "customer", title: "Customer" },
            { key: "amount", title: "Amount", type: "currency", currency: "EGP", summary: "sum" },
          ]}
        />
      );

      const paidHeader = screen.getByTestId("group-header-Paid");
      const pendingHeader = screen.getByTestId("group-header-Pending");

      // Paid: ORD-1 (1000) + ORD-3 (500) = 1,500 EGP (2 items)
      expect(paidHeader).toHaveTextContent("Paid");
      expect(paidHeader).toHaveTextContent("2 items");
      expect(paidHeader).toHaveTextContent("1,500 EGP");

      // Pending: ORD-2 (400) + ORD-4 (600) = 1,000 EGP (2 items)
      expect(pendingHeader).toHaveTextContent("Pending");
      expect(pendingHeader).toHaveTextContent("1,000 EGP");

      // Member rows visible initially
      expect(screen.getByText("Ahmed")).toBeInTheDocument();
      expect(screen.getByText("Sara")).toBeInTheDocument();

      // Collapse Paid group
      fireEvent.click(within(paidHeader).getByRole("button", { name: "Collapse group" }));
      expect(screen.queryByText("Ahmed")).not.toBeInTheDocument();
      expect(screen.queryByText("Omar")).not.toBeInTheDocument();
      expect(screen.getByText("Sara")).toBeInTheDocument();

      // Expand all via ref
      act(() => {
        tableRef.current?.expandAllGroups?.();
      });
      expect(screen.getByText("Ahmed")).toBeInTheDocument();

      // Collapse all via ref
      act(() => {
        tableRef.current?.collapseAllGroups?.();
      });
      expect(screen.queryByText("Ahmed")).not.toBeInTheDocument();
      expect(screen.queryByText("Sara")).not.toBeInTheDocument();
    });
  });

  describe("2. Saved Views / Presets (savedViews)", () => {
    it("applies preset views atomically, saves custom views to localStorage, restores on remount, and deletes custom views", () => {
      const tableRef = createRef<TableInstance<EntOrder>>();

      const props = {
        tableRef,
        data: ENT_ORDERS,
        columnFilters: true,
        columnVisibility: { storageKey: "sv_test_cols" },
        savedViews: {
          storageKey: "sv_test_views",
          presets: [
            {
              id: "preset-paid",
              name: "Paid Only",
              icon: "✅",
              state: {
                filters: { status: "Paid" },
                sorts: [{ key: "amount", order: "desc" as const }],
                hiddenColumns: ["customer"],
              },
            },
          ],
        },
        columns: [
          { key: "orderNumber", title: "Order #" },
          { key: "customer", title: "Customer" },
          { key: "status", title: "Status", type: "status" as const },
          { key: "amount", title: "Amount", type: "number" as const },
        ],
      };

      const { unmount } = render(<AnyTable<EntOrder> {...props} />);

      // Preset pill has no delete button
      expect(screen.queryByRole("button", { name: /Delete view Paid Only/i })).not.toBeInTheDocument();

      // Click preset -> applies filter (Paid only), sort (amount desc), hiddenColumns (customer hidden)
      fireEvent.click(screen.getByRole("button", { name: /Paid Only/i }));
      expect(screen.getByText("ORD-1")).toBeInTheDocument();
      expect(screen.getByText("ORD-3")).toBeInTheDocument();
      expect(screen.queryByText("ORD-2")).not.toBeInTheDocument();
      expect(screen.queryByRole("columnheader", { name: /Customer/i })).not.toBeInTheDocument();

      // Save current state as a custom view
      fireEvent.click(screen.getByRole("button", { name: /Save View/i }));
      const nameInput = screen.getByLabelText("View name...");
      fireEvent.change(nameInput, { target: { value: "My Paid View" } });
      fireEvent.keyDown(nameInput, { key: "Enter" });

      expect(screen.getByRole("button", { name: "My Paid View" })).toBeInTheDocument();
      const storedViews = JSON.parse(
        window.localStorage.getItem("anytable_views_sv_test_views") || "[]"
      );
      expect(storedViews).toHaveLength(1);
      expect(storedViews[0].name).toBe("My Paid View");

      // Switch to All -> resets filter & shows all orders
      fireEvent.click(screen.getByRole("button", { name: "All" }));
      expect(screen.getByText("ORD-2")).toBeInTheDocument();

      // Remount verifies persistence
      unmount();
      render(<AnyTable<EntOrder> {...props} />);
      expect(screen.getByRole("button", { name: "My Paid View" })).toBeInTheDocument();

      // Delete custom view
      fireEvent.click(screen.getByRole("button", { name: /Delete view My Paid View/i }));
      expect(screen.queryByRole("button", { name: "My Paid View" })).not.toBeInTheDocument();
      expect(window.localStorage.getItem("anytable_views_sv_test_views")).toBeNull();
    });
  });

  describe("3. Infinite Scroll + Cursor Pagination (infiniteScroll)", () => {
    it("loads server cursor pages sequentially, deduplicates rows, stops at null cursor, and resets cleanly", async () => {
      const batch1 = [
        { id: "1", orderNumber: "ORD-1", customer: "Ahmed", status: "Paid", amount: 100 },
        { id: "2", orderNumber: "ORD-2", customer: "Sara", status: "Pending", amount: 200 },
      ];
      const batch2 = [
        { id: "2", orderNumber: "ORD-2", customer: "Sara", status: "Pending", amount: 200 }, // duplicate check
        { id: "3", orderNumber: "ORD-3", customer: "Omar", status: "Paid", amount: 300 },
      ];

      const fetcher = vi.fn().mockImplementation(async (params: any) => {
        if (!params.cursor) {
          return {
            data: batch1,
            meta: { total: 3, page: 1, pageSize: 2, nextCursor: "cur_2", hasNextPage: true },
          };
        }
        return {
          data: batch2,
          meta: { total: 3, page: 2, pageSize: 2, nextCursor: null, hasNextPage: false },
        };
      });

      const tableRef = createRef<TableInstance<EntOrder>>();

      render(
        <AnyTable<EntOrder>
          tableRef={tableRef}
          api={{ fetcher }}
          infiniteScroll={{ pageSize: 2, maxHeight: 300 }}
          virtualized={{ rowHeight: 48, maxHeight: 300 }}
          columns={[
            { key: "orderNumber", title: "Order #" },
            { key: "customer", title: "Customer" },
          ]}
        />
      );

      await act(async () => {
        await Promise.resolve();
      });

      expect(screen.getByText("ORD-1")).toBeInTheDocument();
      expect(screen.getByText("ORD-2")).toBeInTheDocument();
      expect(screen.queryByText("ORD-3")).not.toBeInTheDocument();
      expect(tableRef.current?.getState().hasMore).toBe(true);
      expect(tableRef.current?.getState().nextCursor).toBe("cur_2");

      // Load next cursor page via Load More button
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Load More" }));
        await Promise.resolve();
      });

      expect(fetcher).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2, cursor: "cur_2" }),
        expect.any(AbortSignal)
      );
      expect(screen.getByText("ORD-1")).toBeInTheDocument();
      expect(screen.getByText("ORD-3")).toBeInTheDocument();
      // Duplicate ORD-2 was deduplicated
      expect(screen.getAllByText("ORD-2")).toHaveLength(1);
      expect(tableRef.current?.getState().hasMore).toBe(false);
      expect(screen.getByTestId("infinite-scroll-footer")).toHaveTextContent(
        "All records loaded (3)"
      );
    });

    it("progressively reveals batches in client mode infiniteScroll", () => {
      const localRows = Array.from({ length: 5 }, (_, i) => ({
        id: String(i + 1),
        orderNumber: `ROW-${i + 1}`,
        customer: `User ${i + 1}`,
        status: "Paid" as const,
        amount: 100 * (i + 1),
      }));

      render(
        <AnyTable<EntOrder>
          data={localRows}
          infiniteScroll={{ pageSize: 2 }}
          columns={[
            { key: "orderNumber", title: "Order #" },
            { key: "customer", title: "Customer" },
          ]}
        />
      );

      expect(screen.getByText("ROW-1")).toBeInTheDocument();
      expect(screen.getByText("ROW-2")).toBeInTheDocument();
      expect(screen.queryByText("ROW-3")).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Load More" }));
      expect(screen.getByText("ROW-3")).toBeInTheDocument();
      expect(screen.getByText("ROW-4")).toBeInTheDocument();
      expect(screen.queryByText("ROW-5")).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Load More" }));
      expect(screen.getByText("ROW-5")).toBeInTheDocument();
      expect(screen.getByTestId("infinite-scroll-footer")).toHaveTextContent(
        "All records loaded (5)"
      );
    });
  });

  describe("4. Hierarchical Tree Data (treeData)", () => {
    it("expands nested children & grandchildren, preserves ancestor path on search, and supports ref expandAll/collapseAll", () => {
      vi.useFakeTimers();
      const tableRef = createRef<TableInstance<TreeNode>>();

      render(
        <AnyTable<TreeNode>
          tableRef={tableRef}
          data={TREE_DATA}
          treeData={{ indentSize: 24, defaultExpandedDepth: 0 }}
          columns={[
            { key: "name", title: "Name" },
            { key: "budget", title: "Budget", type: "number" },
          ]}
        />
      );

      // Initially only roots visible
      expect(screen.getByText("Engineering")).toBeInTheDocument();
      expect(screen.getByText("Design")).toBeInTheDocument();
      expect(screen.queryByText("Frontend")).not.toBeInTheDocument();

      // Expand Engineering
      const engRow = screen.getByText("Engineering").closest("tr")!;
      fireEvent.click(within(engRow).getByRole("button", { name: "Expand row" }));
      expect(screen.getByText("Frontend")).toBeInTheDocument();
      expect(screen.getByText("Backend")).toBeInTheDocument();
      expect(screen.queryByText("AnyTable Virtualizer")).not.toBeInTheDocument();

      // Expand Frontend -> grandchild visible with depth=2
      const feRow = screen.getByText("Frontend").closest("tr")!;
      fireEvent.click(within(feRow).getByRole("button", { name: "Expand row" }));
      const taskRow = screen.getByText("AnyTable Virtualizer").closest("tr")!;
      expect(taskRow.getAttribute("data-tree-depth")).toBe("2");

      // Expand/Collapse all via ref
      act(() => {
        tableRef.current?.collapseAllTreeRows?.();
      });
      expect(screen.queryByText("Frontend")).not.toBeInTheDocument();

      act(() => {
        tableRef.current?.expandAllTreeRows?.();
      });
      expect(screen.getByText("UI Systems")).toBeInTheDocument();
      expect(screen.getByText("AnyTable Virtualizer")).toBeInTheDocument();

      // Search for deeply nested grandchild keeps ancestor path
      const searchInput = screen.getByPlaceholderText("Search records...");
      fireEvent.change(searchInput, { target: { value: "Virtualizer" } });
      act(() => {
        vi.advanceTimersByTime(400);
      });
      expect(screen.getByText("Engineering")).toBeInTheDocument();
      expect(screen.getByText("Frontend")).toBeInTheDocument();
      expect(screen.getByText("AnyTable Virtualizer")).toBeInTheDocument();
      expect(screen.queryByText("Design")).not.toBeInTheDocument();

      vi.useRealTimers();
    });

    it("supports async lazy loading of tree children via onLoadChildren", async () => {
      const lazyRoots: TreeNode[] = [
        { id: "root-a", name: "Lazy Dept", budget: 1000 },
      ];
      const onLoadChildren = vi.fn().mockResolvedValue([
        { id: "child-a1", name: "Loaded Team", budget: 500 },
      ]);

      render(
        <AnyTable<TreeNode>
          data={lazyRoots}
          treeData={{
            hasChildren: (row) => row.id === "root-a",
            onLoadChildren,
          }}
          columns={[
            { key: "name", title: "Name" },
            { key: "budget", title: "Budget" },
          ]}
        />
      );

      expect(screen.queryByText("Loaded Team")).not.toBeInTheDocument();
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Expand row" }));
        await Promise.resolve();
      });

      expect(onLoadChildren).toHaveBeenCalledWith(lazyRoots[0]);
      expect(screen.getByText("Loaded Team")).toBeInTheDocument();
    });

    it("renders Arabic RTL labels for saved views, grouping, and infinite scroll", () => {
      render(
        <AnyTable<EntOrder>
          locale="ar"
          dir="rtl"
          data={ENT_ORDERS}
          groupBy="status"
          savedViews={{ storageKey: "ar_views_test" }}
          infiniteScroll={{ pageSize: 2 }}
          columns={[
            { key: "orderNumber", title: "رقم الطلب" },
            { key: "amount", title: "المبلغ", summary: "sum" },
          ]}
        />
      );

      expect(screen.getByText("العروض:")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /حفظ العرض/ })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "تحميل المزيد" })).toBeInTheDocument();
      expect(screen.getAllByText(/عنصر/).length).toBeGreaterThan(0);
    });
  });
});
