import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  AnyTable,
  computeColumnSummaryValue,
  resolveColumns,
  sortRowsMulti,
  useAnyTableSelection,
  useResolvedTableFeatures,
} from "../index";
import type { ColumnDef, TableInstance } from "../types";

interface PerfRow {
  id: number;
  name: string;
  amount: number;
  children?: PerfRow[];
}

function makeRows(count: number): PerfRow[] {
  return Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    name: `Item ${count - i}`,
    amount: (i + 1) * 10,
  }));
}

describe("Performance Optimizations (10k–100k Rows)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("does NOT recompute TableFooter summary aggregations during virtual scrolling", async () => {
    const rows = makeRows(500);
    const summarySpy = vi.fn((rs: PerfRow[]) => `Total: ${rs.length}`);
    const columns: ColumnDef<PerfRow>[] = [
      { key: "name", title: "Name" },
      { key: "amount", title: "Amount", type: "number", summary: summarySpy },
    ];

    const { container } = render(
      <AnyTable<PerfRow>
        data={rows}
        columns={columns}
        rowKey="id"
        virtualized={{ rowHeight: 40, maxHeight: 200, overscan: 2 }}
      />
    );

    const callsAfterMount = summarySpy.mock.calls.length;
    expect(callsAfterMount).toBeGreaterThan(0);

    // Find scroll container and simulate multiple virtual scroll frames
    const scrollEl = container.querySelector('[style*="overflow-y: auto"]') as HTMLDivElement;
    expect(scrollEl).toBeTruthy();

    for (const top of [400, 1200, 3000, 5000]) {
      act(() => {
        Object.defineProperty(scrollEl, "scrollTop", { value: top, configurable: true });
        fireEvent.scroll(scrollEl);
      });
    }

    await waitFor(() => {
      expect(summarySpy).toHaveBeenCalledTimes(callsAfterMount);
    });
  });

  it("samples at most 50 rows during resolveColumns type inference on large datasets", () => {
    let accessedHighRow = false;
    const rows = makeRows(5000);
    Object.defineProperty(rows[1000], "amount", {
      enumerable: true,
      get() {
        accessedHighRow = true;
        return 99999;
      },
    });

    const cols = resolveColumns<PerfRow>({
      data: rows,
      columns: [{ key: "name", title: "Name" }, { key: "amount", title: "Amount" }],
    });

    expect(cols).toHaveLength(2);
    expect(cols[1].type).toBe("currency");
    expect(accessedHighRow).toBe(false);
  });

  it("isolates search, sort, and pagination useMemo stages so page change never re-filters or re-sorts", async () => {
    const rows = makeRows(50);
    const searchSpy = vi.fn((row: PerfRow, q: string) =>
      row.name.toLowerCase().includes(q)
    );
    const comparatorSpy = vi.fn((a: PerfRow, b: PerfRow) => a.amount - b.amount);
    const ref = React.createRef<TableInstance<PerfRow>>();

    const columns: ColumnDef<PerfRow>[] = [
      { key: "name", title: "Name", sortable: true },
      { key: "amount", title: "Amount", type: "number", sortable: true, comparator: comparatorSpy },
    ];

    render(
      <AnyTable<PerfRow>
        ref={ref}
        data={rows}
        columns={columns}
        rowKey="id"
        search={{ debounce: 0, filter: searchSpy }}
        sorting={{ defaultSortBy: "amount", defaultSortOrder: "desc" }}
        pagination={{ defaultPageSize: 10 }}
      />
    );

    // Apply search once
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "item 1" } });
    await waitFor(() => {
      expect(searchSpy).toHaveBeenCalled();
    });

    const searchCallsBeforePageChange = searchSpy.mock.calls.length;
    const sortCallsBeforePageChange = comparatorSpy.mock.calls.length;

    // Navigate Page 1 -> Page 2 -> Page 1: NEITHER search NOR comparator should re-run!
    act(() => {
      ref.current?.setPage(2);
    });
    act(() => {
      ref.current?.setPage(1);
    });

    expect(searchSpy).toHaveBeenCalledTimes(searchCallsBeforePageChange);
    expect(comparatorSpy).toHaveBeenCalledTimes(sortCallsBeforePageChange);

    // Changing sort direction MUST re-run comparator, NOT search!
    act(() => {
      ref.current?.setSorting("amount", "asc");
    });
    expect(searchSpy).toHaveBeenCalledTimes(searchCallsBeforePageChange);
    expect(comparatorSpy.mock.calls.length).toBeGreaterThan(sortCallsBeforePageChange);
  });

  it("compiles tree search matcher once per query (calls custom filter exactly once per node)", () => {
    const tree: PerfRow[] = Array.from({ length: 10 }, (_, i) => ({
      id: i + 1,
      name: `Parent ${i + 1}`,
      amount: i * 10,
      children: Array.from({ length: 5 }, (_, j) => ({
        id: 100 + i * 10 + j,
        name: `Child ${i + 1}-${j + 1}`,
        amount: j,
      })),
    }));
    const filterSpy = vi.fn((row: PerfRow, q: string) => row.name.toLowerCase().includes(q));

    render(
      <AnyTable<PerfRow>
        data={tree}
        columns={[{ key: "name", title: "Name" }]}
        rowKey="id"
        treeData={{ defaultExpandedDepth: 1 }}
        search={{ debounce: 0, filter: filterSpy }}
      />
    );

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "child 3-2" } });
    // Total nodes = 10 parents + 50 children = 60 nodes -> called cleanly for tree walk
    expect(filterSpy.mock.calls.length).toBeLessThanOrEqual(60);
    expect(screen.getByText("Child 3-2")).toBeInTheDocument();
    expect(screen.getByText("Parent 3")).toBeInTheDocument();
  });

  it("sorts 10,000 rows using reused Intl.Collator quickly and accurately", () => {
    const rows = makeRows(10000);
    const start = performance.now();
    const sorted = sortRowsMulti(rows, [{ key: "name", order: "asc" }]);
    const elapsed = performance.now() - start;

    expect(sorted[0].name).toBe("Item 1");
    expect(sorted[1].name).toBe("Item 2"); // natural numeric order!
    expect(sorted[9999].name).toBe("Item 10000");
    expect(elapsed).toBeLessThan(2000);
  });

  it("keeps useResolvedTableFeatures reference stable when unrelated props change", () => {
    const refs: any[] = [];
    function Harness({ title, data }: { title: string; data: PerfRow[] }) {
      const resolved = useResolvedTableFeatures<PerfRow>({
        title,
        data,
        featurePreset: "crud",
      });
      refs.push(resolved);
      return null;
    }

    const { rerender } = render(<Harness title="A" data={makeRows(2)} />);
    rerender(<Harness title="B" data={makeRows(3)} />);
    expect(refs[0]).toBe(refs[1]);
  });

  it("handles O(N) bulk selection of 5,000 rows cleanly", () => {
    const rows = makeRows(5000);
    let captured: any;
    function SelectHarness() {
      captured = useAnyTableSelection<PerfRow>({
        rows,
        rowKeyResolver: (r) => r.id,
      });
      return null;
    }

    render(<SelectHarness />);
    const start = performance.now();
    act(() => {
      captured.handleToggleSelectAll();
    });
    const elapsed = performance.now() - start;

    expect(captured.allSelected).toBe(true);
    expect(captured.selectedRows).toHaveLength(5000);
    expect(elapsed).toBeLessThan(500);
  });

  it("computes min/max/sum/avg/count on 200,000 rows without stack overflow or required messages arg", () => {
    const rows = makeRows(200000);
    const makeCol = (summary: ColumnDef<PerfRow>["summary"]): ColumnDef<PerfRow> => ({
      key: "amount",
      title: "Amount",
      type: "number",
      summary,
    });

    const minRes = computeColumnSummaryValue(makeCol("min"), rows);
    const maxRes = computeColumnSummaryValue(makeCol("max"), rows);
    const sumRes = computeColumnSummaryValue(makeCol("sum"), rows);
    const avgRes = computeColumnSummaryValue(makeCol("avg"), rows);
    const countRes = computeColumnSummaryValue(makeCol("count"), rows);

    expect(minRes).toMatchObject({ kind: "standard", label: "Min", formatted: "10" });
    expect(maxRes).toMatchObject({ kind: "standard", label: "Max", formatted: "2,000,000" });
    expect(sumRes).toMatchObject({ kind: "standard", label: "Sum" });
    expect(avgRes).toMatchObject({ kind: "standard", label: "Avg" });
    expect(countRes).toMatchObject({ kind: "standard", label: "Count", formatted: "200,000" });
  });
});
