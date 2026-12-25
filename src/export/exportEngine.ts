import { ColumnDef } from "../types/column.types";
import { getNestedValue } from "../adapters/objectUtils";
import { computeColumnSummaryValue } from "../adapters/summaryUtils";
import { TableMessages, enMessages } from "../i18n";

export interface ExportOptions<TData = any> {
  filename?: string;
  columns?: ColumnDef<TData>[];
  includeHidden?: boolean;
  sheetName?: string;
  dir?: "ltr" | "rtl";
}

export interface PrintOptions {
  title?: string;
  subtitle?: string;
  dir?: "ltr" | "rtl";
  locale?: string;
  messages?: TableMessages;
}

/**
 * Escapes a cell string for safe CSV inclusion (RFC 4180 standard).
 */
export function escapeCsvValue(val: any): string {
  if (val === null || val === undefined) return "";
  const str = String(val);
  if (
    str.includes(",") ||
    str.includes('"') ||
    str.includes("\n") ||
    str.includes("\r")
  ) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Escapes XML special characters for SpreadsheetML output.
 */
export function escapeXml(val: any): string {
  if (val === null || val === undefined) return "";
  return String(val)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Escapes HTML special characters for print preview documents.
 */
export function escapeHtml(val: any): string {
  if (val === null || val === undefined) return "";
  return String(val)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Resolves a cell's export value consistently across CSV, Excel (.xls), and Print views.
 */
export function formatExportCellValue<TData = any>(
  row: TData,
  col: ColumnDef<TData>,
  rowIndex: number
): string | number {
  const rawVal = getNestedValue(row, String(col.key));
  let cellVal: any = rawVal;

  if (typeof col.exportFormatter === "function") {
    cellVal = col.exportFormatter(rawVal, row, rowIndex);
  } else if (typeof col.formatter === "function") {
    const formatted = col.formatter(rawVal, row, rowIndex);
    if (typeof formatted === "string" || typeof formatted === "number") {
      cellVal = formatted;
    }
  }

  if (cellVal === null || cellVal === undefined) return "";
  if (typeof cellVal === "number" && isFinite(cellVal)) return cellVal;
  if (typeof cellVal === "object") {
    try {
      return JSON.stringify(cellVal);
    } catch {
      return "";
    }
  }
  return String(cellVal);
}

/**
 * Converts table data rows and columns definition into RFC 4180 compliant CSV string with UTF-8 BOM.
 */
export function generateCsvContent<TData = any>(
  data: TData[],
  columns: ColumnDef<TData>[]
): string {
  const exportCols = columns.filter(
    (col) => !col.hidden && col.key && col.exportable !== false
  );

  // Headers line
  const headers = exportCols.map((col) => {
    const title = typeof col.title === "string" ? col.title : String(col.key);
    return escapeCsvValue(title);
  });

  const lines: string[] = [headers.join(",")];

  // Data rows
  for (let i = 0; i < data.length; i++) {
    const row = data[i];
    const rowValues = exportCols.map((col) => {
      const formatted = formatExportCellValue(row, col, i);
      return formatted === "" ? "" : escapeCsvValue(formatted);
    });
    lines.push(rowValues.join(","));
  }

  // Prepend UTF-8 BOM (\uFEFF) to guarantee Excel Arabic/international characters support
  return "\uFEFF" + lines.join("\r\n");
}

/**
 * Generates zero-dependency styled Excel SpreadsheetML (.xls) XML with RTL & numeric type support.
 */
export function generateExcelXmlContent<TData = any>(
  data: TData[],
  columns: ColumnDef<TData>[],
  options: { sheetName?: string; dir?: "ltr" | "rtl" } = {}
): string {
  const exportCols = columns.filter(
    (col) => !col.hidden && col.key && col.exportable !== false
  );
  const sheetName = escapeXml((options.sheetName || "Sheet1").slice(0, 31));
  const rtlAttr = options.dir === "rtl" ? ' ss:RightToLeft="1"' : "";

  const headerCells = exportCols
    .map((col) => {
      const title = typeof col.title === "string" ? col.title : String(col.key);
      return `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(title)}</Data></Cell>`;
    })
    .join("");

  const bodyRows = data
    .map((row, rowIdx) => {
      const styleId = rowIdx % 2 === 1 ? "Zebra" : "Cell";
      const cells = exportCols
        .map((col) => {
          const val = formatExportCellValue(row, col, rowIdx);
          const isNumeric =
            typeof val === "number" ||
            ((col.type === "number" || col.type === "currency") &&
              val !== "" &&
              !isNaN(Number(val)) &&
              isFinite(Number(val)));

          if (isNumeric && val !== "") {
            return `<Cell ss:StyleID="${styleId}"><Data ss:Type="Number">${Number(val)}</Data></Cell>`;
          }
          return `<Cell ss:StyleID="${styleId}"><Data ss:Type="String">${escapeXml(val)}</Data></Cell>`;
        })
        .join("");
      return `<Row>${cells}</Row>`;
    })
    .join("\n      ");

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Default" ss:Name="Normal">
      <Font ss:FontName="Calibri" ss:Size="11"/>
    </Style>
    <Style ss:ID="Header">
      <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#2667EC" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#1E54C6"/>
      </Borders>
    </Style>
    <Style ss:ID="Cell">
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
      </Borders>
    </Style>
    <Style ss:ID="Zebra">
      <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
      </Borders>
    </Style>
  </Styles>
  <Worksheet ss:Name="${sheetName}"${rtlAttr}>
    <Table>
      <Row>${headerCells}</Row>
      ${bodyRows}
    </Table>
  </Worksheet>
</Workbook>`;
}

/**
 * Generates a clean, self-contained HTML5 printable report document with RTL & summary row support.
 */
export function generatePrintHtml<TData = any>(
  data: TData[],
  columns: ColumnDef<TData>[],
  options: PrintOptions = {}
): string {
  const {
    title = "AnyTable Report",
    subtitle = "",
    dir = "ltr",
    locale = "en",
    messages = enMessages,
  } = options;

  const exportCols = columns.filter(
    (col) => !col.hidden && col.key && col.exportable !== false
  );
  const textAlign = dir === "rtl" ? "right" : "left";
  const hasSummary = exportCols.some((c) => Boolean(c.summary));
  const timestamp = new Date().toLocaleString(locale === "ar" ? "ar-EG" : "en-US");

  const theadCells = exportCols
    .map((col) => {
      const colTitle = typeof col.title === "string" ? col.title : String(col.key);
      return `<th>${escapeHtml(colTitle)}</th>`;
    })
    .join("");

  const tbodyRows = data
    .map((row, rowIdx) => {
      const cells = exportCols
        .map((col) => {
          const val = formatExportCellValue(row, col, rowIdx);
          return `<td>${escapeHtml(val)}</td>`;
        })
        .join("");
      return `<tr>${cells}</tr>`;
    })
    .join("\n        ");

  let tfootHtml = "";
  if (hasSummary && data.length > 0) {
    const summaryCells = exportCols
      .map((col, idx) => {
        const computed = computeColumnSummaryValue(col, data, messages);
        if (!computed) {
          return idx === 0 ? `<td><strong>${escapeHtml(messages.summaryTotal)}</strong></td>` : "<td></td>";
        }
        if (computed.kind === "custom") {
          return "<td></td>";
        }
        return `<td><strong>${escapeHtml(computed.label)}:</strong> ${escapeHtml(computed.formatted)}</td>`;
      })
      .join("");
    tfootHtml = `<tfoot><tr>${summaryCells}</tr></tfoot>`;
  }

  return `<!DOCTYPE html>
<html lang="${escapeHtml(locale)}" dir="${dir}">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      color: #0f172a;
      margin: 24px;
      background: #fff;
    }
    .report-header {
      margin-bottom: 18px;
      padding-bottom: 12px;
      border-bottom: 2px solid #2667ec;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
    }
    .report-title { font-size: 20px; font-weight: 800; margin: 0; }
    .report-subtitle { font-size: 12px; color: #475569; margin: 4px 0 0; }
    .report-meta { font-size: 11px; color: #64748b; white-space: nowrap; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 8px 10px;
      text-align: ${textAlign};
    }
    thead th {
      background: #f1f5f9;
      font-weight: 700;
      text-transform: uppercase;
      font-size: 11px;
    }
    tbody tr:nth-child(even) { background: #f8fafc; }
    tfoot td { background: #eef2ff; font-weight: 700; border-top: 2px solid #2667ec; }
    @media print {
      body { margin: 8px; }
      tr { page-break-inside: avoid; }
      thead { display: table-header-group; }
    }
  </style>
</head>
<body>
  <div class="report-header">
    <div>
      <h1 class="report-title">${escapeHtml(title)}</h1>
      ${subtitle ? `<p class="report-subtitle">${escapeHtml(subtitle)}</p>` : ""}
    </div>
    <div class="report-meta">${escapeHtml(messages.printedAt)}: ${escapeHtml(timestamp)}</div>
  </div>
  <table>
    <thead><tr>${theadCells}</tr></thead>
    <tbody>
      ${tbodyRows}
    </tbody>
    ${tfootHtml}
  </table>
</body>
</html>`;
}

/**
 * Triggers a native browser file download using a Blob and anchor element.
 */
export function triggerDownload(
  content: string | Blob,
  filename: string,
  mimeType: string
): void {
  if (
    typeof window === "undefined" ||
    typeof document === "undefined" ||
    typeof URL === "undefined" ||
    typeof URL.createObjectURL !== "function"
  ) {
    return;
  }

  const blob =
    content instanceof Blob
      ? content
      : new Blob([content], { type: mimeType });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => {
    if (typeof URL.revokeObjectURL === "function") {
      URL.revokeObjectURL(url);
    }
  }, 1000);
}

/**
 * Exports table data to CSV file with UTF-8 BOM.
 */
export function exportToCsv<TData = any>(
  data: TData[],
  columns: ColumnDef<TData>[],
  filename: string = "table-export"
): void {
  const csv = generateCsvContent(data, columns);
  const safeFilename = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  triggerDownload(csv, safeFilename, "text/csv;charset=utf-8;");
}

/**
 * Exports table data to styled Excel SpreadsheetML (.xls) file with RTL & numeric cell types.
 */
export function exportToExcel<TData = any>(
  data: TData[],
  columns: ColumnDef<TData>[],
  filename: string = "table-export",
  options: { sheetName?: string; dir?: "ltr" | "rtl" } = {}
): void {
  const xml = generateExcelXmlContent(data, columns, options);
  const safeFilename = filename.endsWith(".xls") ? filename : `${filename}.xls`;
  triggerDownload(xml, safeFilename, "application/vnd.ms-excel;charset=utf-8;");
}

/**
 * Exports table data to formatted JSON file.
 */
export function exportToJson<TData = any>(
  data: TData[],
  filename: string = "table-export"
): void {
  const json = JSON.stringify(data, null, 2);
  const safeFilename = filename.endsWith(".json") ? filename : `${filename}.json`;
  triggerDownload(json, safeFilename, "application/json;charset=utf-8;");
}

/**
 * Opens a clean formatted print preview window for the provided rows and visible columns.
 * Returns the generated HTML string for testability.
 */
export function printTableData<TData = any>(
  data: TData[],
  columns: ColumnDef<TData>[],
  options: PrintOptions = {}
): string {
  const html = generatePrintHtml(data, columns, options);
  if (typeof window !== "undefined" && typeof window.open === "function") {
    const printWindow = window.open("", "_blank", "width=1024,height=720");
    if (printWindow) {
      printWindow.document.open();
      printWindow.document.write(html);
      printWindow.document.close();
      printWindow.focus();
      printWindow.print();
    }
  }
  return html;
}
