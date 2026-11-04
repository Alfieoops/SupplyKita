export interface CsvColumn { key: string; label: string }
type Cell = string | number | null | undefined;

// Text starting with these is run as a formula by spreadsheet apps (CSV injection).
const FORMULA_START = /^[=+\-@\t\r]/;

// Formats one CSV cell: quotes it when needed and stops spreadsheet formulas from running.
function cell(value: Cell): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return String(value);
  const text = FORMULA_START.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// RFC 4180 CSV with a UTF-8 byte-order mark so Excel shows non-English names correctly.
export function toCsv(rows: Record<string, Cell>[], columns: CsvColumn[]): string {
  const lines = [columns.map(c => cell(c.label)).join(","), ...rows.map(r => columns.map(c => cell(r[c.key])).join(","))];
  return "﻿" + lines.join("\r\n");
}

// "Download CSV" button: saves the CSV text as a file on the user's computer.
export function downloadCsv(filename: string, csv: string): void {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
