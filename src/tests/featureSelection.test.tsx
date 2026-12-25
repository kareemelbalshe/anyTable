import React, { useRef } from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  AnyTable,
  AnyTableConfigProvider,
  createAnyTable,
  TABLE_FEATURE_PRESETS,
  resolveTableFeatures,
  useAnyTable,
} from "../index";
import AnyTableLite from "../entries/lite";
import { useAnyTable as useAnyTableHeadless } from "../entries/headless";
import { generateCsvContent } from "../entries/export";
import { sortRows } from "../entries/adapters";
import type { ColumnDef, TableInstance } from "../types";

interface Item {
  id: number;
  name: string;
  category: string;
  amount: number;
}

const ITEMS: Item[] = [
  { id: 1, name: "Alpha", category: "A", amount: 100 },
  { id: 2, name: "Beta", category: "B", amount: 300 },
  { id: 3, name: "Gamma", category: "A", amount: 200 },
  { id: 4, name: "Delta", category: "B", amount: 400 },
  { id: 5, name: "Epsilon", category: "A", amount: 500 },
  { id: 6, name: "Zeta", category: "B", amount: 600 },
  { id: 7, name: "Eta", category: "A", amount: 700 },
  { id: 8, name: "Theta", category: "B", amount: 800 },
  { id: 9, name: "Iota", category: "A", amount: 900 },
  { id: 10, name: "Kappa", category: "B", amount: 1000 },
  { id: 11, name: "Lambda", category: "A", amount: 1100 },
  { id: 12, name: "Mu", category: "B", amount: 1200 },
];

const COLUMNS: ColumnDef<Item>[] = [
  { key: "name", title: "Name", sortable: true, editable: true },
  { key: "category", title: "Category", sortable: true },
  { key: "amount", title: "Amount", sortable: true, editable: true, summary: "sum" },
];

describe("Modular Feature Selection System", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it("keeps 100% backward compatibility with default 'standard' preset", () => {
    render(<AnyTable<Item> data={ITEMS} columns={COLUMNS} title="Default Table" />);
    expect(screen.getByText("Default Table")).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toBeInTheDocument(); // search
    expect(screen.getByText(/Rows \/ page/i)).toBeInTheDocument(); // pagination
    expect(screen.getByText(/7,800|7800/)).toBeInTheDocument(); // summary footer sum
    // Analytics/enterprise features are OFF by default
    expect(screen.queryByRole("button", { name: /^Filters$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Columns$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Print$/i })).not.toBeInTheDocument();
  });

  it("disables all optional features with features={false} and featurePreset='bare'", () => {
    const { unmount } = render(
      <AnyTable<Item>
        data={ITEMS}
        columns={COLUMNS}
        title="Bare Table"
        features={false}
        actions={[{ id: "view", label: "Inspect", onClick: () => {} }]}
      />
    );

    expect(screen.queryByText("Bare Table")).not.toBeInTheDocument(); // toolbar off
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument(); // search off
    expect(screen.queryByRole("button", { name: "Inspect" })).not.toBeInTheDocument(); // actions gated off
    expect(screen.queryByText(/7,800|7800/)).not.toBeInTheDocument(); // summary off
    // All 12 items render (pagination off)
    expect(screen.getByText("Lambda")).toBeInTheDocument();
    expect(screen.getByText("Mu")).toBeInTheDocument();

    // Header click does not sort when sorting is off
    const nameHeader = screen.getByText("Name");
    fireEvent.click(nameHeader);
    const firstRow = screen.getAllByRole("row")[1];
    expect(firstRow).toHaveTextContent("Alpha");

    unmount();

    render(
      <AnyTable<Item>
        data={ITEMS}
        columns={COLUMNS}
        title="Preset Bare"
        featurePreset="bare"
        actions={[{ id: "view", label: "Inspect", onClick: () => {} }]}
      />
    );
    expect(screen.queryByText("Preset Bare")).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Inspect" })).not.toBeInTheDocument();
    expect(screen.queryByText(/7,800|7800/)).not.toBeInTheDocument();
  });

  it("allows re-enabling actions on top of bare preset and keeps actions on minimal preset", () => {
    const { unmount } = render(
      <AnyTable<Item>
        data={ITEMS.slice(0, 2)}
        columns={COLUMNS}
        featurePreset="bare"
        features={{ actions: true }}
        actions={[{ id: "view", label: "Inspect", onClick: () => {} }]}
      />
    );
    expect(screen.getAllByRole("button", { name: "Inspect" })).toHaveLength(2);
    unmount();

    render(
      <AnyTable<Item>
        data={ITEMS.slice(0, 2)}
        columns={COLUMNS}
        featurePreset="minimal"
        actions={[{ id: "view", label: "Inspect", onClick: () => {} }]}
      />
    );
    expect(screen.getAllByRole("button", { name: "Inspect" })).toHaveLength(2);
  });

  it("enforces global AnyTableConfigProvider gates for expandable, grouping, actions, inlineEditing, and bulkActions", async () => {
    const onCellEdit = vi.fn();
    const { unmount } = render(
      <AnyTableConfigProvider
        features={{
          expandable: false,
          grouping: false,
          actions: false,
          inlineEditing: false,
          bulkActions: false,
        }}
      >
        <AnyTable<Item>
          data={ITEMS.slice(0, 3)}
          columns={COLUMNS}
          selectable
          actions={[{ id: "del", label: "Delete", onClick: () => {} }]}
          bulkActions={[{ id: "bulk", label: "Bulk Archive", onClick: () => {} }]}
          onCellEdit={onCellEdit}
          expandable={{ render: (row) => <div>Details {row.name}</div> }}
          groupBy="category"
        />
      </AnyTableConfigProvider>
    );

    expect(screen.queryByText("Delete")).not.toBeInTheDocument();
    expect(screen.queryByText("Details Alpha")).not.toBeInTheDocument();
    expect(screen.queryByTestId(/group-header-/)).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("checkbox")[0]);
    expect(screen.queryByText("Bulk Archive")).not.toBeInTheDocument();
    fireEvent.doubleClick(screen.getByText("Alpha"));
    await waitFor(() => {
      expect(screen.queryByDisplayValue("Alpha")).not.toBeInTheDocument();
    });
    expect(onCellEdit).not.toHaveBeenCalled();
    unmount();

    // Global features={false} gates off everything too
    const { unmount: u2 } = render(
      <AnyTableConfigProvider features={false}>
        <AnyTable<Item>
          data={ITEMS.slice(0, 3)}
          columns={COLUMNS}
          actions={[{ id: "del", label: "Delete", onClick: () => {} }]}
          expandable={{ render: (row) => <div>Details {row.name}</div> }}
          groupBy="category"
        />
      </AnyTableConfigProvider>
    );
    expect(screen.queryByText("Delete")).not.toBeInTheDocument();
    expect(screen.queryByTestId(/group-header-/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/expand/i)).not.toBeInTheDocument();
    u2();

    // Local features={{ expandable: true, grouping: true }} cleanly overrides global false gates
    render(
      <AnyTableConfigProvider
        features={{ expandable: false, grouping: false, actions: false }}
      >
        <AnyTable<Item>
          data={ITEMS.slice(0, 3)}
          columns={COLUMNS}
          expandable={{ render: (row) => <div>Details {row.name}</div> }}
          groupBy="category"
          features={{ expandable: true, grouping: true }}
        />
      </AnyTableConfigProvider>
    );
    expect(screen.getByTestId("group-header-A")).toBeInTheDocument();
    expect(screen.getAllByLabelText(/expand row/i).length).toBeGreaterThan(0);
  });

  it("supports tree-shakeable subpath entry points (AnyTableLite, headless, export, adapters)", () => {
    const ref = React.createRef<TableInstance<Item>>();
    render(
      <AnyTableConfigProvider locale="ar" dir="rtl">
        <AnyTableLite<Item>
          ref={ref}
          title="جدول خفيف"
          data={ITEMS}
          columns={COLUMNS}
          actions={[{ id: "view", label: "عرض", onClick: () => {} }]}
        />
      </AnyTableConfigProvider>
    );

    expect(screen.getByText("جدول خفيف")).toBeInTheDocument();
    expect(document.querySelector('[dir="rtl"]')).toBeInTheDocument();
    expect(screen.getByText("Alpha")).toBeInTheDocument();
    expect(screen.queryByText("Lambda")).not.toBeInTheDocument(); // paginated
    expect(screen.getAllByRole("button", { name: "عرض" })).toHaveLength(10);

    fireEvent.click(screen.getByText("Name"));
    expect(ref.current?.getState().sortBy).toBe("name");

    // Verify other subpath exports work standalone
    expect(typeof useAnyTableHeadless).toBe("function");
    const csv = generateCsvContent(ITEMS.slice(0, 2), COLUMNS);
    expect(csv).toContain("Alpha");
    const sorted = sortRows(ITEMS.slice(0, 3), "amount", "desc");
    expect(sorted[0].name).toBe("Beta");
  });

  it("disables actions on AnyTableLite when features={false}", () => {
    render(
      <AnyTableLite<Item>
        data={ITEMS.slice(0, 2)}
        columns={COLUMNS}
        title="Lite Bare"
        features={false}
        actions={[{ id: "view", label: "Inspect", onClick: () => {} }]}
      />
    );
    expect(screen.queryByText("Lite Bare")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Inspect" })).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("applies every preset accurately (including 'basic' disabling multi-sort)", () => {
    // minimal: toolbar visible, no search, no pagination, no summary
    const { unmount: u1 } = render(
      <AnyTable<Item> data={ITEMS} columns={COLUMNS} title="Minimal" featurePreset="minimal" />
    );
    expect(screen.getByText("Minimal")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByText("Mu")).toBeInTheDocument();
    expect(screen.queryByText(/7,800|7800/)).not.toBeInTheDocument();
    u1();

    // basic: single-column sort works, Shift+Click multi-sort is disabled
    const tableRef = React.createRef<TableInstance<Item>>();
    const { unmount: u2 } = render(
      <AnyTable<Item>
        ref={tableRef}
        data={ITEMS}
        columns={COLUMNS}
        title="Basic"
        featurePreset="basic"
      />
    );
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByText("Alpha")).toBeInTheDocument();
    expect(screen.queryByText("Lambda")).not.toBeInTheDocument(); // paginated

    fireEvent.click(screen.getByText("Category"));
    expect(tableRef.current?.getState().sorts).toEqual([{ key: "category", order: "asc" }]);
    fireEvent.click(screen.getByText("Amount"), { shiftKey: true });
    // Because multiSort is false in 'basic', Shift+Click replaces primary sort instead of appending!
    expect(tableRef.current?.getState().sorts).toEqual([{ key: "amount", order: "asc" }]);
    u2();

    // crud: selection + filters + columns + csv export
    const { unmount: u3 } = render(
      <AnyTable<Item> data={ITEMS} columns={COLUMNS} title="CRUD" featurePreset="crud" />
    );
    expect(screen.getAllByRole("checkbox").length).toBeGreaterThan(1);
    expect(screen.getByRole("button", { name: /^Filters$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Columns$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Export CSV|CSV/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Print$/i })).not.toBeInTheDocument();
    u3();

    // analytics: filters + columns + export dropdown + print + saved views
    const { unmount: u4 } = render(
      <AnyTable<Item> data={ITEMS} columns={COLUMNS} title="Analytics" featurePreset="analytics" />
    );
    expect(screen.getByRole("button", { name: /^Filters$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Columns$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Print$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Export/i })).toBeInTheDocument();
    expect(screen.getByText(/Save View|All Records/i)).toBeInTheDocument();
    u4();

    // enterprise: analytics + selection
    render(
      <AnyTable<Item> data={ITEMS} columns={COLUMNS} title="Enterprise" featurePreset="enterprise" />
    );
    expect(screen.getAllByRole("checkbox").length).toBeGreaterThan(1);
    expect(screen.getByRole("button", { name: /^Print$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Filters$/i })).toBeInTheDocument();
  });

  it("supports a-la-carte feature selection mixing old and new features", () => {
    render(
      <AnyTable<Item>
        data={ITEMS}
        columns={COLUMNS}
        title="Custom Combo"
        featurePreset="minimal"
        features={{
          pagination: { defaultPageSize: 5 },
          print: true,
          columnFilters: { defaultOpen: true },
        }}
      />
    );
    // Enabled explicitly
    expect(screen.getByText("Custom Combo")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Print$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Filters$/i })).toBeInTheDocument();
    expect(screen.getByText("Alpha")).toBeInTheDocument();
    expect(screen.queryByText("Zeta")).not.toBeInTheDocument(); // pageSize=5
    // Stayed disabled from minimal
    expect(screen.queryByRole("button", { name: /^Columns$/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/7,800|7800/)).not.toBeInTheDocument();
  });

  it("enforces explicit false gates even when callback/data props are provided", async () => {
    const onCellEdit = vi.fn();
    const onAction = vi.fn();
    const onBulk = vi.fn();

    render(
      <AnyTable<Item>
        data={ITEMS.slice(0, 3)}
        columns={COLUMNS}
        selectable
        onCellEdit={onCellEdit}
        actions={[{ id: "del", label: "Delete", onClick: onAction }]}
        bulkActions={[{ id: "bulk", label: "Bulk Archive", onClick: onBulk }]}
        expandable={{ render: (row) => <div>Details for {row.name}</div> }}
        groupBy="category"
        features={{
          actions: false,
          inlineEditing: false,
          bulkActions: false,
          expandable: false,
          grouping: false,
          summary: false,
          toolbar: false,
          header: false,
        }}
      />
    );

    expect(screen.queryByText("Delete")).not.toBeInTheDocument();
    expect(screen.queryByText("Details for Alpha")).not.toBeInTheDocument();
    expect(screen.queryByText(/Category:/)).not.toBeInTheDocument();
    expect(screen.queryByText("Name")).not.toBeInTheDocument(); // header hidden
    expect(screen.queryByText(/600/)).not.toBeInTheDocument(); // summary hidden

    // Selecting a row should NOT show bulk bar
    const checkboxes = screen.getAllByRole("checkbox");
    fireEvent.click(checkboxes[0]);
    expect(screen.queryByText("Bulk Archive")).not.toBeInTheDocument();

    // Double-clicking cell should NOT trigger inline edit
    fireEvent.doubleClick(screen.getByText("Alpha"));
    await waitFor(() => {
      expect(screen.queryByDisplayValue("Alpha")).not.toBeInTheDocument();
    });
    expect(onCellEdit).not.toHaveBeenCalled();
  });

  it("inherits and overrides defaults cleanly through AnyTableConfigProvider", () => {
    const CustomSearch = () => <input data-testid="global-search" placeholder="Global Search" />;

    render(
      <AnyTableConfigProvider
        featurePreset="minimal"
        features={{ search: true, print: true }}
        locale="ar"
        dir="rtl"
        slots={{ search: CustomSearch }}
      >
        <AnyTableConfigProvider features={{ columnFilters: true }}>
          <AnyTable<Item>
            data={ITEMS.slice(0, 3)}
            columns={COLUMNS}
            title="جدول"
          />
          <AnyTable<Item>
            data={ITEMS.slice(0, 3)}
            columns={COLUMNS}
            title="جدول بدون بحث"
            search={false}
          />
        </AnyTableConfigProvider>
      </AnyTableConfigProvider>
    );

    // Inherited custom search slot (only 1 table has search because second overrode search={false})
    expect(screen.getAllByTestId("global-search")).toHaveLength(1);
    // Inherited RTL direction
    expect(document.querySelector('[dir="rtl"]')).toBeInTheDocument();
    // Inherited merged features from nested providers
    expect(screen.getAllByRole("button", { name: /طباعة/i })).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: /الفلاتر/i })).toHaveLength(2);
  });

  it("creates reusable system-specific tables via createAnyTable factory with working ref", () => {
    const ReportTable = createAnyTable({
      featurePreset: "minimal",
      features: { pagination: true, print: true, summary: true },
      bordered: false,
    });

    function Wrapper() {
      const ref = useRef<TableInstance<Item>>(null);
      return (
        <>
          <button onClick={() => ref.current?.setPage(2)}>Go Page 2</button>
          <ReportTable<Item>
            ref={ref}
            data={ITEMS}
            columns={COLUMNS}
            title="Reports"
            features={{ search: true }}
          />
        </>
      );
    }

    render(<Wrapper />);
    // Kept factory defaults + merged call-site feature
    expect(screen.getByRole("button", { name: /^Print$/i })).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toBeInTheDocument();
    expect(screen.getByText(/7,800|7800/)).toBeInTheDocument();
    expect(screen.getByText("Alpha")).toBeInTheDocument();

    // ForwardRef works cleanly
    fireEvent.click(screen.getByText("Go Page 2"));
    expect(screen.getByText("Lambda")).toBeInTheDocument();
  });

  it("supports featurePreset and features in headless useAnyTable hook", () => {
    let captured: any;
    function Headless() {
      captured = useAnyTable<Item>({
        data: ITEMS,
        columns: COLUMNS,
        featurePreset: "minimal",
        features: { pagination: { defaultPageSize: 4 } },
      });
      return <div data-testid="count">{captured.rows.length}</div>;
    }

    render(<Headless />);
    expect(screen.getByTestId("count")).toHaveTextContent("4");
    expect(captured.search.enabled).toBe(false);
    expect(captured.sorting.enabled).toBe(false);
    expect(captured.pagination.enabled).toBe(true);
    expect(captured.features.printable).toBe(false);
  });

  it("performs zero localStorage.getItem calls when persistence features are disabled", () => {
    const getItemSpy = vi.spyOn(Storage.prototype, "getItem");

    render(
      <AnyTable<Item>
        data={ITEMS.slice(0, 3)}
        columns={COLUMNS}
        featurePreset="bare"
        columnVisibility={{ enabled: false, storageKey: "never_read" }}
        reorderableColumns={{ enabled: false, storageKey: "never_read" }}
        resizableColumns={{ enabled: false, storageKey: "never_read" }}
        savedViews={{ enabled: false, storageKey: "never_read" }}
      />
    );

    expect(getItemSpy).not.toHaveBeenCalled();
  });

  it("exposes resolveTableFeatures helper matching all preset definitions", () => {
    expect(Object.keys(TABLE_FEATURE_PRESETS)).toEqual([
      "bare",
      "minimal",
      "basic",
      "standard",
      "crud",
      "analytics",
      "enterprise",
    ]);

    const virtDefault = resolveTableFeatures({ virtualized: true });
    expect(virtDefault.pagination).toBe(false);

    const virtWithPag = resolveTableFeatures({ virtualized: true, pagination: true });
    expect(virtWithPag.pagination).toBe(true);

    const gatedUndo = resolveTableFeatures({
      features: { inlineEditing: false, undoRedo: true },
    });
    expect(gatedUndo.undoRedo).toBe(false);
  });
});
