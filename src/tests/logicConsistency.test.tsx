import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { AnyTable, useAnyTable, useAnyTableColumnVisibility } from "../index";
import AnyTableLite from "../entries/lite";
import type { ColumnDef } from "../types";

interface Order {
  id: string;
  customer: { name: string };
  code: string;
  amount: number;
  status: string;
}

const ORDERS: Order[] = Array.from({ length: 12 }, (_, idx) => ({
  id: `ord-${idx + 1}`,
  customer: { name: `Customer ${idx + 1}` },
  code: idx % 2 === 0 ? `VIP-${idx + 1}` : `STD-${idx + 1}`,
  amount: (idx + 1) * 100,
  status: idx % 2 === 0 ? "Paid" : "Pending",
}));

const COLUMNS: ColumnDef<Order>[] = [
  { key: "code", title: "Code", sortable: true, editable: true },
  { key: "customer.name", title: "Customer", sortable: true, editable: true },
  { key: "amount", title: "Amount", type: "number", sortable: true, editable: true },
  { key: "status", title: "Status", sortable: true },
];

describe("Logic Consistency & Alignment Fixes", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it("wires search.filter and search.searchableColumns in AnyTable and AnyTableLite", async () => {
    const customFilter = vi.fn((row: Order, q: string) => row.code.toLowerCase().startsWith(q));

    const { unmount } = render(
      <AnyTable<Order>
        data={ORDERS}
        columns={COLUMNS}
        search={{ debounce: 0, filter: customFilter }}
      />
    );

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "vip" } });
    await waitFor(() => {
      expect(customFilter).toHaveBeenCalled();
      expect(screen.getByText("VIP-1")).toBeInTheDocument();
      expect(screen.queryByText("STD-2")).not.toBeInTheDocument();
    });
    unmount();

    // search.searchableColumns restricts search strictly to specified columns in AnyTableLite
    render(
      <AnyTableLite<Order>
        data={ORDERS}
        columns={COLUMNS}
        search={{ debounce: 0, searchableColumns: ["code"] }}
      />
    );
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Customer 1" } });
    await waitFor(() => {
      expect(screen.queryByText("VIP-1")).not.toBeInTheDocument();
    });
  });

  it("sends custom param names from search/sorting/pagination configs when api.paramNames is omitted", async () => {
    const fetcher = vi.fn(async () => ({
      data: ORDERS.slice(0, 3),
      meta: { total: 3, page: 1, pageSize: 3 },
    }));

    render(
      <AnyTable<Order>
        columns={COLUMNS}
        api={{ fetcher }}
        search={{ debounce: 0, param: "keyword" }}
        sorting={{
          sortByParam: "order_by",
          sortOrderParam: "dir",
          sortsParam: "order_list",
          defaultSortBy: "amount",
          defaultSortOrder: "desc",
        }}
        pagination={{ pageParam: "p", pageSizeParam: "per_page", defaultPageSize: 3 }}
      />
    );

    await waitFor(() => expect(fetcher).toHaveBeenCalled());
    const initialParams = (fetcher.mock.calls[0] as any)[0];
    expect(initialParams.p).toBe(1);
    expect(initialParams.per_page).toBe(3);
    expect(initialParams.order_by).toBe("amount");
    expect(initialParams.dir).toBe("desc");
    expect(initialParams.order_list).toEqual([{ key: "amount", order: "desc" }]);

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "VIP" } });
    await waitFor(() => {
      const latest = (fetcher.mock.calls[fetcher.mock.calls.length - 1] as any)[0];
      expect(latest.keyword).toBe("VIP");
    });
  });

  it("executes search/sorting/columnFilters locally when their mode is 'client' in server mode", async () => {
    const fetcher = vi.fn(async () => ({
      data: ORDERS.slice(0, 4),
      meta: { total: 4, page: 1, pageSize: 10 },
    }));

    render(
      <AnyTable<Order>
        columns={COLUMNS}
        api={{ fetcher }}
        search={{ debounce: 0, mode: "client" }}
        sorting={{ mode: "client", defaultSortBy: "amount", defaultSortOrder: "desc" }}
        columnFilters={{ mode: "client", defaultOpen: true }}
      />
    );

    await waitFor(() => expect(screen.getByText("VIP-1")).toBeInTheDocument());
    const firstParams = (fetcher.mock.calls[0] as any)[0];
    expect(firstParams.sortBy).toBeUndefined();
    expect(firstParams.sorts).toBeUndefined();

    // Sorted locally DESC: amount 400 (STD-4) appears before 100 (VIP-1)
    const rowsBefore = screen.getAllByRole("row");
    expect(rowsBefore[2]).toHaveTextContent("STD-4");

    // Client search filters fetched rows without sending q to server
    const callsBeforeSearch = fetcher.mock.calls.length;
    fireEvent.change(screen.getByPlaceholderText(/Search records/i), { target: { value: "VIP" } });
    await waitFor(() => {
      expect(screen.queryByText("STD-2")).not.toBeInTheDocument();
      expect(screen.getByText("VIP-1")).toBeInTheDocument();
    });
    const lastParams = (fetcher.mock.calls[fetcher.mock.calls.length - 1] as any)[0];
    expect(lastParams.q).toBeUndefined();
    expect(lastParams.search).toBeUndefined();
    expect(fetcher.mock.calls.length).toBeGreaterThanOrEqual(callsBeforeSearch);
  });

  it("persists columnVisibility via fallbackStorageKey when storageKey is set on another feature", () => {
    let captured: any;
    function Harness() {
      captured = useAnyTableColumnVisibility<Order>({
        columns: COLUMNS,
        config: true,
        fallbackStorageKey: "shared_orders_key",
      });
      return null;
    }

    const { unmount } = render(<Harness />);
    act(() => {
      captured.toggleColumnVisibility("status");
    });
    expect(window.localStorage.getItem("anytable_cols_shared_orders_key")).toContain("status");
    unmount();

    render(<Harness />);
    expect(captured.hiddenColumnKeys).toContain("status");
  });

  it("aligns headless useAnyTable with AnyTable (page reset, sharedStorageKey, infinite scroll, savedViews, editHistory, responsive)", async () => {
    const onCellEdit = vi.fn(async () => true);
    let captured: any;

    function Headless() {
      captured = useAnyTable<Order>({
        data: ORDERS,
        columns: COLUMNS,
        search: { debounce: 0 },
        pagination: { defaultPageSize: 5 },
        savedViews: { storageKey: "headless_shared" },
        columnVisibility: true,
        reorderableColumns: true,
        onCellEdit,
        undoRedo: true,
        responsiveMode: "cards",
      });
      return null;
    }

    render(<Headless />);

    // Go to page 2, then search -> must auto-reset to page 1!
    act(() => {
      captured.pagination.setPage(2);
    });
    expect(captured.pagination.page).toBe(2);

    act(() => {
      captured.search.setSearch("VIP");
    });
    await waitFor(() => {
      expect(captured.pagination.page).toBe(1);
    });

    // Shared storageKey persists columnVisibility even when set only on savedViews!
    act(() => {
      captured.columnVisibility.toggleColumnVisibility("status");
    });
    expect(window.localStorage.getItem("anytable_cols_headless_shared")).toContain("status");

    // Saved view snapshot & applyView work out-of-the-box
    let saved: any;
    act(() => {
      saved = captured.savedViews.saveCurrentView("My VIP View");
    });
    expect(saved?.name).toBe("My VIP View");

    act(() => {
      captured.savedViews.applyView(null);
    });
    expect(captured.search.query).toBe("");

    act(() => {
      captured.savedViews.applyView(saved.id);
    });
    expect(captured.search.query).toBe("VIP");

    // Edit history commit + undo + redo work in headless mode
    await act(async () => {
      await captured.editHistory.commitEdit({
        row: ORDERS[0],
        rowKey: "ord-1",
        columnKey: "amount",
        oldValue: 100,
        newValue: 999,
        rowIndex: 0,
      });
    });
    expect(captured.editHistory.canUndo).toBe(true);

    await act(async () => {
      await captured.editHistory.undoEdit();
    });
    expect(onCellEdit).toHaveBeenLastCalledWith(
      expect.objectContaining({ columnKey: "amount", newValue: 100 })
    );
    expect(captured.editHistory.canRedo).toBe(true);
    expect(captured.responsive.mode).toBe("cards");

    // Infinite scroll disables classic pagination in headless mode
    let infCaptured: any;
    function InfHeadless() {
      infCaptured = useAnyTable<Order>({
        data: ORDERS,
        columns: COLUMNS,
        infiniteScroll: { pageSize: 4 },
      });
      return null;
    }
    render(<InfHeadless />);
    expect(infCaptured.pagination.enabled).toBe(false);
    expect(infCaptured.infiniteScroll.enabled).toBe(true);
    expect(infCaptured.rows).toHaveLength(4);
  });

  it("uses shared useInlineCellEdit identically in desktop table and mobile card view (including nested keys)", async () => {
    const onCellEdit = vi.fn(async () => true);

    const { unmount } = render(
      <AnyTable<Order>
        data={ORDERS.slice(0, 2)}
        columns={COLUMNS}
        onCellEdit={onCellEdit}
      />
    );
    fireEvent.doubleClick(screen.getByText("Customer 1"));
    const desktopInput = screen.getByDisplayValue("Customer 1");
    fireEvent.change(desktopInput, { target: { value: "Updated Nested" } });
    fireEvent.keyDown(desktopInput, { key: "Enter" });
    await waitFor(() => {
      expect(screen.getByText("Updated Nested")).toBeInTheDocument();
    });
    expect(onCellEdit).toHaveBeenCalledWith(
      expect.objectContaining({ columnKey: "customer.name", newValue: "Updated Nested" })
    );
    unmount();

    onCellEdit.mockClear();
    render(
      <AnyTable<Order>
        data={ORDERS.slice(0, 2)}
        columns={COLUMNS}
        onCellEdit={onCellEdit}
        responsiveMode={{ mode: "cards", alwaysCards: true }}
      />
    );
    fireEvent.doubleClick(screen.getByText("Customer 1"));
    const cardInput = screen.getByDisplayValue("Customer 1");
    fireEvent.change(cardInput, { target: { value: "Card Nested" } });
    fireEvent.keyDown(cardInput, { key: "Enter" });
    await waitFor(() => {
      expect(screen.getByText("Card Nested")).toBeInTheDocument();
    });
    expect(onCellEdit).toHaveBeenCalledWith(
      expect.objectContaining({ columnKey: "customer.name", newValue: "Card Nested" })
    );
  });
});
