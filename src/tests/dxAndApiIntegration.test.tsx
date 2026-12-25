import React, { createRef } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { AnyTable } from "../components/AnyTable";
import { TableInstance } from "../types/table.types";
import {
  generateExcelXmlContent,
  generatePrintHtml,
} from "../export/exportEngine";
import { enMessages, arMessages } from "../i18n/messages";

interface DxRow {
  id: string;
  name: string;
  status: string;
  amount: number;
}

const DX_ROWS: DxRow[] = [
  { id: "1", name: "Kareem", status: "Paid", amount: 1500 },
  { id: "2", name: "Sara", status: "Pending", amount: 850 },
  { id: "3", name: "Omar", status: "Paid", amount: 2200 },
];

describe("AnyTable DX, Productivity & Server API Integration Suite", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  describe("1. Keyboard Navigation & Copy Cell", () => {
    it("navigates with arrow keys (LTR & RTL), Space selects row, Enter opens edit, and Ctrl+C copies cell", async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText },
      });

      const onCopyCell = vi.fn();
      const onCellEdit = vi.fn().mockResolvedValue(true);
      const onSelectionChange = vi.fn();

      const { container, rerender } = render(
        <AnyTable<DxRow>
          data={DX_ROWS}
          selectable
          onSelectionChange={onSelectionChange}
          onCellEdit={onCellEdit}
          keyboardNavigation={{ onCopyCell }}
          columns={[
            { key: "name", title: "Name", editable: true },
            { key: "amount", title: "Amount", type: "number" },
          ]}
        />
      );

      const cell00 = container.querySelector('td[data-nav-cell="0-0"]') as HTMLElement;
      const cell10 = container.querySelector('td[data-nav-cell="1-0"]') as HTMLElement;
      const cell11 = container.querySelector('td[data-nav-cell="1-1"]') as HTMLElement;

      act(() => {
        cell00.focus();
      });
      fireEvent.keyDown(cell00, { key: "ArrowDown" });
      expect(document.activeElement).toBe(cell10);

      fireEvent.keyDown(cell10, { key: "ArrowRight" });
      expect(document.activeElement).toBe(cell11);

      // Ctrl+C copies "850"
      fireEvent.keyDown(cell11, { key: "c", ctrlKey: true });
      expect(writeText).toHaveBeenCalledWith("850");
      expect(onCopyCell).toHaveBeenCalledWith(
        expect.objectContaining({ text: "850", columnKey: "amount", rowIndex: 1 })
      );
      expect(screen.getByTestId("copied-badge")).toBeInTheDocument();

      // Space selects row 1 (Sara)
      fireEvent.keyDown(cell11, { key: " " });
      expect(onSelectionChange).toHaveBeenCalledWith([DX_ROWS[1]], ["2"]);

      // ArrowLeft back to editable cell (Sara) -> Enter opens inline input
      fireEvent.keyDown(cell11, { key: "ArrowLeft" });
      expect(document.activeElement).toBe(cell10);
      fireEvent.keyDown(cell10, { key: "Enter" });
      expect(screen.getByDisplayValue("Sara")).toBeInTheDocument();
      fireEvent.keyDown(screen.getByDisplayValue("Sara"), { key: "Escape" });

      // RTL reverses horizontal arrows (ArrowLeft advances to col 1)
      rerender(
        <AnyTable<DxRow>
          dir="rtl"
          locale="ar"
          data={DX_ROWS}
          keyboardNavigation
          columns={[
            { key: "name", title: "الاسم" },
            { key: "amount", title: "المبلغ", type: "number" },
          ]}
        />
      );
      const rtl00 = container.querySelector('td[data-nav-cell="0-0"]') as HTMLElement;
      const rtl01 = container.querySelector('td[data-nav-cell="0-1"]') as HTMLElement;
      act(() => {
        rtl00.focus();
      });
      fireEvent.keyDown(rtl00, { key: "ArrowLeft" });
      expect(document.activeElement).toBe(rtl01);
    });
  });

  describe("2. Styled Excel (.xls) & Formatted Print View", () => {
    it("generates valid SpreadsheetML XML with RTL & numeric types, and clean printable HTML with summary", () => {
      const cols = [
        { key: "name", title: "العميل" },
        { key: "amount", title: "المبلغ", type: "currency" as const, currency: "EGP", summary: "sum" as const },
        { key: "secret", title: "Hidden", exportable: false },
      ];

      const xml = generateExcelXmlContent(DX_ROWS, cols, {
        sheetName: "Orders",
        dir: "rtl",
      });
      expect(xml).toContain('<?mso-application progid="Excel.Sheet"?>');
      expect(xml).toContain('ss:RightToLeft="1"');
      expect(xml).toContain('<Data ss:Type="Number">1500</Data>');
      expect(xml).not.toContain("Hidden");

      const html = generatePrintHtml(DX_ROWS, cols, {
        title: "تقرير الطلبات",
        dir: "rtl",
        locale: "ar",
      });
      expect(html).toContain('dir="rtl"');
      expect(html).toContain("تقرير الطلبات");
      expect(html).toContain("4,550 EGP");
      expect(html).not.toContain("Hidden");
    });

    it("triggers Server Mode fetchAllRows for both Excel export and Print View with active filters & sorts", async () => {
      const mockPrintWin = {
        document: { open: vi.fn(), write: vi.fn(), close: vi.fn() },
        focus: vi.fn(),
        print: vi.fn(),
      };
      vi.spyOn(window, "open").mockReturnValue(mockPrintWin as any);
      const originalCreateObjectURL = (URL as any).createObjectURL;
      const originalRevokeObjectURL = (URL as any).revokeObjectURL;
      (URL as any).createObjectURL = vi.fn().mockReturnValue("blob:mock");
      (URL as any).revokeObjectURL = vi.fn();
      const anchorClickSpy = vi
        .spyOn(HTMLAnchorElement.prototype, "click")
        .mockImplementation(() => {});

      const fetchAllRows = vi.fn().mockResolvedValue(DX_ROWS);
      const fetcher = vi.fn().mockResolvedValue({
        data: DX_ROWS.slice(0, 1),
        meta: { total: 3, page: 1, pageSize: 1 },
      });

      const tableRef = createRef<TableInstance<DxRow>>();

      render(
        <AnyTable<DxRow>
          tableRef={tableRef}
          title="Server Report"
          api={{ fetcher }}
          exportable={{ csv: true, excel: true, print: true, fetchAllRows }}
          columnFilters={{ defaultOpen: true }}
          sorting={{ multi: true, defaultSorts: [{ key: "amount", order: "desc" }] }}
          columns={[
            { key: "name", title: "Name" },
            { key: "amount", title: "Amount", type: "number" },
          ]}
        />
      );

      await act(async () => {
        await Promise.resolve();
      });

      // Click Print button -> calls fetchAllRows with active sorts
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: /Print/i }));
        await Promise.resolve();
      });

      expect(fetchAllRows).toHaveBeenCalledWith(
        expect.objectContaining({
          all: true,
          sorts: [{ key: "amount", order: "desc" }],
        })
      );
      expect(mockPrintWin.print).toHaveBeenCalled();

      // Trigger Excel export via tableRef
      await act(async () => {
        await tableRef.current?.exportData?.("excel", "server-report");
      });
      expect(fetchAllRows).toHaveBeenCalledTimes(2);
      expect((URL as any).createObjectURL).toHaveBeenCalled();
      expect(anchorClickSpy).toHaveBeenCalled();

      (URL as any).createObjectURL = originalCreateObjectURL;
      (URL as any).revokeObjectURL = originalRevokeObjectURL;
    });
  });

  describe("3. Inline Edit Undo / Redo (Ctrl+Z / Ctrl+Y + API Rollback)", () => {
    it("commits inline edit, flashes highlight, undoes via Ctrl+Z calling onCellEdit with reversed values, and redoes via button", async () => {
      const onCellEdit = vi.fn().mockResolvedValue(true);
      const tableRef = createRef<TableInstance<DxRow>>();

      const { container } = render(
        <AnyTable<DxRow>
          tableRef={tableRef}
          data={DX_ROWS}
          onCellEdit={onCellEdit}
          undoRedo={{ highlightDuration: 5000 }}
          columns={[
            { key: "name", title: "Name", editable: true },
            { key: "amount", title: "Amount", type: "number", editable: true },
          ]}
        />
      );

      // Edit Kareem -> Kareem Pro
      fireEvent.doubleClick(screen.getByText("Kareem").closest("td")!);
      const input = screen.getByDisplayValue("Kareem");
      fireEvent.change(input, { target: { value: "Kareem Pro" } });
      await act(async () => {
        fireEvent.keyDown(input, { key: "Enter" });
        await Promise.resolve();
      });

      expect(screen.getByText("Kareem Pro")).toBeInTheDocument();
      expect(tableRef.current?.getState().canUndo).toBe(true);
      expect(tableRef.current?.getState().canRedo).toBe(false);

      // Cell flash highlight active
      const editedTd = screen.getByText("Kareem Pro").closest("td")!;
      expect(editedTd.className).toContain("bg-emerald-500/15");

      // Undo via Ctrl+Z on wrapper -> reverts to Kareem and fires symmetric PATCH callback
      const wrapper = container.querySelector(".any-table-wrapper")!;
      await act(async () => {
        fireEvent.keyDown(wrapper, { key: "z", ctrlKey: true });
        await Promise.resolve();
      });

      expect(screen.getByText("Kareem")).toBeInTheDocument();
      expect(onCellEdit).toHaveBeenLastCalledWith(
        expect.objectContaining({
          rowKey: "1",
          columnKey: "name",
          oldValue: "Kareem Pro",
          newValue: "Kareem",
        })
      );
      expect(tableRef.current?.getState().canUndo).toBe(false);
      expect(tableRef.current?.getState().canRedo).toBe(true);

      // Redo via toolbar button
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Redo" }));
        await Promise.resolve();
      });

      expect(screen.getByText("Kareem Pro")).toBeInTheDocument();
      expect(onCellEdit).toHaveBeenLastCalledWith(
        expect.objectContaining({
          rowKey: "1",
          columnKey: "name",
          oldValue: "Kareem",
          newValue: "Kareem Pro",
        })
      );
    });
  });

  describe("4. Custom Slots Overrides (slots)", () => {
    it("replaces internal search, pagination, and emptyState components while preserving full table logic", () => {
      vi.useFakeTimers();

      const CustomSearch = ({ value, onChange }: any) => (
        <input
          data-testid="custom-slot-search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      );
      const CustomPagination = ({ page, totalPages, onPageChange }: any) => (
        <div data-testid="custom-slot-pagination">
          <span>{`P${page}/${totalPages}`}</span>
          <button type="button" onClick={() => onPageChange(2)}>
            Go Page 2
          </button>
        </div>
      );
      const CustomEmpty = ({ colSpan }: any) => (
        <tbody>
          <tr>
            <td colSpan={colSpan} data-testid="custom-slot-empty">
              Nothing Matched Custom Slot
            </td>
          </tr>
        </tbody>
      );

      render(
        <AnyTable<DxRow>
          data={DX_ROWS}
          pagination={{ defaultPageSize: 2 }}
          slots={{
            search: CustomSearch,
            pagination: CustomPagination,
            emptyState: CustomEmpty,
          }}
          columns={[
            { key: "name", title: "Name" },
            { key: "amount", title: "Amount" },
          ]}
        />
      );

      // Custom pagination works
      expect(screen.getByTestId("custom-slot-pagination")).toHaveTextContent("P1/2");
      fireEvent.click(screen.getByRole("button", { name: "Go Page 2" }));
      expect(screen.getByText("Omar")).toBeInTheDocument();
      expect(screen.queryByText("Kareem")).not.toBeInTheDocument();

      // Custom search filters to empty -> custom empty state renders
      fireEvent.change(screen.getByTestId("custom-slot-search"), {
        target: { value: "zzzzzz" },
      });
      act(() => {
        vi.advanceTimersByTime(400);
      });
      expect(screen.getByTestId("custom-slot-empty")).toHaveTextContent(
        "Nothing Matched Custom Slot"
      );

      vi.useRealTimers();
    });
  });

  describe("5. Full Cross-Group Server API Integration (Groups 1 + 2 + 3)", () => {
    it("respects api.immediate=false and sends combined filters + sorts + search when Saved View is applied", async () => {
      const fetcher = vi.fn().mockResolvedValue({
        data: DX_ROWS,
        meta: { total: 3, page: 1, pageSize: 10 },
      });

      const tableRef = createRef<TableInstance<DxRow>>();

      render(
        <AnyTable<DxRow>
          tableRef={tableRef}
          api={{ fetcher, immediate: false }}
          columnFilters
          sorting={{ multi: true }}
          savedViews={{
            presets: [
              {
                id: "vip-view",
                name: "VIP Filter",
                state: {
                  filters: { status: "Paid" },
                  sorts: [
                    { key: "status", order: "asc" },
                    { key: "amount", order: "desc" },
                  ],
                },
              },
            ],
          }}
          columns={[
            { key: "name", title: "Name" },
            { key: "status", title: "Status", type: "status" },
            { key: "amount", title: "Amount", type: "number" },
          ]}
        />
      );

      // immediate: false prevented auto-fetch on mount
      expect(fetcher).not.toHaveBeenCalled();

      // Clicking Saved View triggers server fetch with filters + multi-sorts atomically
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "VIP Filter" }));
        await Promise.resolve();
      });

      expect(fetcher).toHaveBeenLastCalledWith(
        expect.objectContaining({
          page: 1,
          filters: { status: "Paid" },
          sortBy: "status",
          sortOrder: "asc",
          sorts: [
            { key: "status", order: "asc" },
            { key: "amount", order: "desc" },
          ],
        }),
        expect.anything()
      );
    });
  });

  describe("6. Full Arabic / English i18n Parity", () => {
    it("has 100% key parity between enMessages and arMessages with non-empty Arabic strings", () => {
      const enKeys = Object.keys(enMessages).sort();
      const arKeys = Object.keys(arMessages).sort();
      expect(arKeys).toEqual(enKeys);
      for (const key of arKeys as Array<keyof typeof arMessages>) {
        expect(typeof arMessages[key]).toBe("string");
        expect(arMessages[key].trim().length).toBeGreaterThan(0);
      }
    });

    it("renders localized Arabic labels for print, undo/redo, copy badge, and inline edit validation", async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText },
      });

      const onCellEdit = vi.fn().mockResolvedValue(true);

      const { container } = render(
        <AnyTable<DxRow>
          dir="rtl"
          locale="ar"
          data={DX_ROWS}
          printable
          undoRedo
          keyboardNavigation
          onCellEdit={onCellEdit}
          columns={[
            {
              key: "name",
              title: "الاسم",
              editable: true,
              validateEdit: (val) => String(val).trim().length >= 3,
            },
            { key: "amount", title: "المبلغ", type: "number" },
          ]}
        />
      );

      // Toolbar print label in Arabic
      expect(screen.getByRole("button", { name: /طباعة/ })).toBeInTheDocument();

      // Copy cell badge in Arabic
      const cell01 = container.querySelector('td[data-nav-cell="0-1"]') as HTMLElement;
      act(() => {
        cell01.focus();
      });
      fireEvent.keyDown(cell01, { key: "c", ctrlKey: true });
      expect(screen.getByTestId("copied-badge")).toHaveTextContent("تم النسخ");

      // Inline edit validation error in Arabic
      fireEvent.doubleClick(screen.getByText("Kareem").closest("td")!);
      const input = screen.getByDisplayValue("Kareem");
      fireEvent.change(input, { target: { value: "A" } });
      await act(async () => {
        fireEvent.keyDown(input, { key: "Enter" });
        await Promise.resolve();
      });
      expect(screen.getByText("قيمة غير صالحة")).toBeInTheDocument();

      // Valid edit reveals Undo / Redo toolbar buttons in Arabic
      fireEvent.change(input, { target: { value: "Kareem AR" } });
      await act(async () => {
        fireEvent.keyDown(input, { key: "Enter" });
        await Promise.resolve();
      });
      expect(screen.getByRole("button", { name: "تراجع" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "إعادة" })).toBeInTheDocument();
    });
  });
});
