import React, { useState, useRef } from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { AnyTable, useAnyTableVirtualizer } from "../index";
import type { ColumnDef, TableInstance } from "../types";

interface Row {
  id: string;
  name: string;
  category: string;
  amount: number;
  children?: Row[];
}

const ROWS: Row[] = Array.from({ length: 20 }, (_, i) => ({
  id: `r-${i + 1}`,
  name: `Row ${i + 1}`,
  category: i % 2 === 0 ? "A" : "B",
  amount: (i + 1) * 10,
}));

const COLUMNS: ColumnDef<Row>[] = [
  { key: "name", title: "Name", sortable: true },
  { key: "category", title: "Category", sortable: true },
  { key: "amount", title: "Amount", type: "number", sortable: true },
];

describe("Reliability, StrictMode & Long-Term Bug Fixes", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it("does NOT reopen/reset column filter row when parent re-renders with inline defaultOpen config", () => {
    function Parent() {
      const [tick, setTick] = useState(0);
      return (
        <div>
          <button onClick={() => setTick((t) => t + 1)}>Rerender {tick}</button>
          <AnyTable<Row>
            data={ROWS.slice(0, 4)}
            columns={COLUMNS}
            columnFilters={{ defaultOpen: true }}
          />
        </div>
      );
    }

    render(<Parent />);
    const toggleBtn = screen.getByRole("button", { name: /^Filters$/i });
    expect(toggleBtn).toHaveAttribute("aria-expanded", "true");

    // User manually closes filter row
    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute("aria-expanded", "false");

    // Parent re-renders with brand-new inline object `{ defaultOpen: true }`
    fireEvent.click(screen.getByText(/Rerender 0/));
    expect(screen.getByText(/Rerender 1/)).toBeInTheDocument();
    expect(toggleBtn).toHaveAttribute("aria-expanded", "false");
  });

  it("accurately updates hasMore in loadMore without hasNextPage/nextCursor and prevents stale race appending", async () => {
    const ref = React.createRef<TableInstance<Row>>();
    let resolveLoadMore: ((val: any) => void) | null = null;
    let callNum = 0;

    const fetcher = vi.fn((params: any, signal?: AbortSignal) => {
      callNum += 1;
      if (params.q === "fresh") {
        return Promise.resolve({
          data: [{ id: "f-1", name: "Fresh Match", category: "A", amount: 999 }],
          meta: { total: 1, page: 1, pageSize: 2 },
        });
      }
      if (params.page === 1) {
        return Promise.resolve({
          data: ROWS.slice(0, 2),
          meta: { total: 4, page: 1, pageSize: 2 },
        });
      }
      // Deferred page 2 loadMore to simulate race condition
      return new Promise((resolve, reject) => {
        resolveLoadMore = resolve;
        signal?.addEventListener("abort", () => {
          const err = new Error("Aborted");
          err.name = "AbortError";
          reject(err);
        });
      });
    });

    render(
      <AnyTable<Row>
        ref={ref}
        columns={COLUMNS}
        rowKey="id"
        search={{ debounce: 0 }}
        infiniteScroll={{ pageSize: 2 }}
        api={{ fetcher }}
      />
    );

    await waitFor(() => expect(screen.getByText("Row 1")).toBeInTheDocument());
    expect(ref.current?.getState().hasMore).toBe(true);

    // Start loadMore (page 2)
    let loadPromise: Promise<void> | undefined;
    act(() => {
      loadPromise = ref.current?.loadMore?.();
    });

    // Finish loadMore cleanly first -> total is 4, loaded is 4 -> hasMore MUST become false!
    await act(async () => {
      resolveLoadMore?.({
        data: ROWS.slice(2, 4),
        meta: { total: 4, page: 2, pageSize: 2 },
      });
      await loadPromise;
    });

    await waitFor(() => {
      expect(screen.getByText("Row 4")).toBeInTheDocument();
      expect(ref.current?.getState().hasMore).toBe(false);
    });

    // Reset via search race test: trigger fresh query while stale loadMore is in-flight
    const staleFetcher = vi.fn((params: any, signal?: AbortSignal) => {
      if (params.q === "fresh") {
        return Promise.resolve({
          data: [{ id: "new-1", name: "New Search Item", category: "A", amount: 50 }],
          meta: { total: 1, page: 1, pageSize: 2 },
        });
      }
      if (params.page === 1) {
        return Promise.resolve({
          data: ROWS.slice(0, 2),
          meta: { total: 10, page: 1, pageSize: 2 },
        });
      }
      return new Promise((resolve) => {
        resolveLoadMore = resolve;
        void signal;
      });
    });

    const ref2 = React.createRef<TableInstance<Row>>();
    render(
      <AnyTable<Row>
        ref={ref2}
        columns={COLUMNS}
        rowKey="id"
        search={{ debounce: 0 }}
        infiniteScroll={{ pageSize: 2 }}
        api={{ fetcher: staleFetcher }}
      />
    );

    await waitFor(() => expect(ref2.current?.getState().data.length).toBe(2));
    act(() => {
      ref2.current?.loadMore?.();
    });
    // Now fire a new search BEFORE stale loadMore resolves
    act(() => {
      ref2.current?.setSearch("fresh");
    });
    await waitFor(() => expect(screen.getByText("New Search Item")).toBeInTheDocument());

    // Now stale loadMore resolves late — it MUST be ignored!
    await act(async () => {
      resolveLoadMore?.({
        data: [{ id: "stale-99", name: "STALE GHOST ROW", category: "B", amount: 1 }],
        meta: { total: 10, page: 2, pageSize: 2 },
      });
    });
    expect(screen.queryByText("STALE GHOST ROW")).not.toBeInTheDocument();
    expect(ref2.current?.getState().data).toHaveLength(1);
    expect(callNum).toBeGreaterThanOrEqual(2);
  });

  it("computes Select All accurately per page across pagination without wiping other pages", () => {
    const onSelectionChange = vi.fn();
    const ref = React.createRef<TableInstance<Row>>();

    render(
      <AnyTable<Row>
        ref={ref}
        data={ROWS.slice(0, 6)}
        columns={COLUMNS}
        rowKey="id"
        selectable
        pagination={{ defaultPageSize: 3 }}
        onSelectionChange={onSelectionChange}
      />
    );

    // Select all 3 rows on Page 1
    const getHeaderCheckbox = () =>
      screen.getByLabelText(/Select All/i) as HTMLInputElement;

    fireEvent.click(getHeaderCheckbox());
    expect(getHeaderCheckbox().checked).toBe(true);
    expect(ref.current?.getSelectedRows()).toHaveLength(3);

    // Move to Page 2 (3 different rows!) -> header checkbox MUST be unchecked!
    act(() => {
      ref.current?.setPage(2);
    });
    expect(screen.getByText("Row 4")).toBeInTheDocument();
    expect(getHeaderCheckbox().checked).toBe(false);
    expect(getHeaderCheckbox().indeterminate).toBe(false);

    // Select 1 row on Page 2 -> header checkbox MUST become indeterminate
    const page2RowCheckboxes = screen.getAllByLabelText(/Select Row/i) as HTMLInputElement[];
    fireEvent.click(page2RowCheckboxes[0]);
    expect(getHeaderCheckbox().checked).toBe(false);
    expect(getHeaderCheckbox().indeterminate).toBe(true);
    expect(ref.current?.getSelectedRows()).toHaveLength(4);

    // Click Select All on Page 2 -> selects all 3 on Page 2 (total 6)
    fireEvent.click(getHeaderCheckbox());
    expect(getHeaderCheckbox().checked).toBe(true);
    expect(ref.current?.getSelectedRows()).toHaveLength(6);

    // Click Select All again on Page 2 -> deselects ONLY Page 2 (Page 1's 3 stay selected!)
    fireEvent.click(getHeaderCheckbox());
    expect(getHeaderCheckbox().checked).toBe(false);
    expect(ref.current?.getSelectedRows()).toHaveLength(3);
  });

  it("keeps callbacks StrictMode-clean (single call, no React render-phase state error)", () => {
    const onSelectionChange = vi.fn();
    const onSortChange = vi.fn();
    const onExpandChange = vi.fn();
    const onVisibilityChange = vi.fn();
    const onGroupCollapseChange = vi.fn();
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    function StrictParent() {
      const [, setSelectedCount] = useState(0);
      const [, setExpandedCount] = useState(0);
      const [, setHiddenCount] = useState(0);

      return (
        <React.StrictMode>
          <AnyTable<Row>
            data={ROWS.slice(0, 4)}
            columns={COLUMNS}
            rowKey="id"
            selectable
            groupBy={{
              key: "category",
              onGroupCollapseChange: (keys) => {
                onGroupCollapseChange(keys);
                setSelectedCount((c) => c + 0);
              },
            }}
            expandable={{
              render: (row) => <div>Expanded {row.name}</div>,
              onExpandChange: (keys) => {
                onExpandChange(keys);
                setExpandedCount(keys.length);
              },
            }}
            onSelectionChange={(rows) => {
              onSelectionChange(rows.length);
              setSelectedCount(rows.length);
            }}
            sorting={{ multi: true }}
            columnVisibility={{
              onVisibilityChange: (hidden) => {
                onVisibilityChange(hidden);
                setHiddenCount(hidden.length);
              },
            }}
          />
        </React.StrictMode>
      );
    }

    render(<StrictParent />);

    fireEvent.click(screen.getAllByLabelText(/Select Row/i)[0]);
    expect(onSelectionChange).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId("group-header-A").querySelector("button")!);
    expect(onGroupCollapseChange).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getAllByLabelText(/Expand row/i)[0]);
    expect(onExpandChange).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /^Columns$/i }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Category/i }));
    expect(onVisibilityChange).toHaveBeenCalledTimes(1);

    // Zero "Cannot update a component while rendering a different component" errors
    const badCalls = consoleErrorSpy.mock.calls.filter((args) =>
      String(args[0]).includes("Cannot update a component")
    );
    expect(badCalls).toHaveLength(0);
    expect(onSortChange).toHaveBeenCalledTimes(0);
  });

  it("cleans up document mousemove/mouseup resize listeners when unmounted mid-drag", () => {
    const onResizeChange = vi.fn();
    const { unmount } = render(
      <AnyTable<Row>
        data={ROWS.slice(0, 3)}
        columns={COLUMNS}
        resizableColumns={{ onResizeChange }}
      />
    );

    const handles = screen.getAllByRole("separator");
    fireEvent.mouseDown(handles[0], { clientX: 100 });
    unmount();

    fireEvent.mouseMove(document, { clientX: 250 });
    fireEvent.mouseUp(document);
    expect(onResizeChange).not.toHaveBeenCalled();
  });

  it("supports variable-height virtualizer offsets for expanded rows and custom estimators", () => {
    const scrollToMock = vi.fn();
    let captured: any;

    function VirtHarness({ expanded }: { expanded: number }) {
      const containerRef = useRef<HTMLDivElement | null>(null);
      captured = useAnyTableVirtualizer({
        config: { rowHeight: 48, maxHeight: 200, overscan: 1 },
        totalCount: 10,
        scrollContainerRef: containerRef,
        estimateRowHeight: (idx) => (idx === expanded ? 268 : 48),
        heightVersion: expanded,
      });

      return (
        <div
          ref={(el) => {
            containerRef.current = el;
            if (el) {
              Object.defineProperty(el, "clientHeight", { value: 200, configurable: true });
              el.scrollTo = scrollToMock;
            }
          }}
        />
      );
    }

    const { rerender } = render(<VirtHarness expanded={-1} />);
    expect(captured.totalHeight).toBe(480); // 10 * 48

    rerender(<VirtHarness expanded={1} />);
    expect(captured.totalHeight).toBe(700); // 9 * 48 + 268

    act(() => {
      captured.scrollToIndex(3, "start");
    });
    // Row 0 (48) + Row 1 expanded (268) + Row 2 (48) = 364!
    expect(scrollToMock).toHaveBeenCalledWith({ top: 364, behavior: "smooth" });
  });
});
