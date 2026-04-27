import Papa from "papaparse";
import * as XLSX from "xlsx";

export type ColumnType = "number" | "string" | "date" | "boolean";

export interface ColumnMeta {
  name: string;
  type: ColumnType;
  missing: number;
  unique: number;
}

export interface ParsedDataset {
  columns: ColumnMeta[];
  rows: Record<string, unknown>[];
  rowCount: number;
}

const detectType = (values: unknown[]): ColumnType => {
  const sample = values.filter((v) => v !== null && v !== undefined && v !== "").slice(0, 50);
  if (sample.length === 0) return "string";
  if (sample.every((v) => typeof v === "boolean" || v === "true" || v === "false")) return "boolean";
  if (sample.every((v) => typeof v === "number" || (!isNaN(Number(v)) && v !== ""))) return "number";
  if (sample.every((v) => !isNaN(Date.parse(String(v))))) return "date";
  return "string";
};

const buildMeta = (rows: Record<string, unknown>[], headers: string[]): ColumnMeta[] => {
  return headers.map((h) => {
    const values = rows.map((r) => r[h]);
    const type = detectType(values);
    const missing = values.filter((v) => v === null || v === undefined || v === "").length;
    const unique = new Set(values.map((v) => String(v))).size;
    return { name: h, type, missing, unique };
  });
};

const coerceRow = (row: Record<string, unknown>, meta: ColumnMeta[]): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  for (const c of meta) {
    const v = row[c.name];
    if (v === null || v === undefined || v === "") { out[c.name] = null; continue; }
    if (c.type === "number") {
      const n = Number(v);
      out[c.name] = isNaN(n) ? null : n;
    } else if (c.type === "boolean") {
      out[c.name] = v === true || v === "true";
    } else {
      out[c.name] = v;
    }
  }
  return out;
};

export const parseCSV = (file: File): Promise<ParsedDataset> => {
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, unknown>>(file, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: false,
      complete: (results) => {
        const headers = results.meta.fields ?? [];
        const rawRows = results.data as Record<string, unknown>[];
        const meta = buildMeta(rawRows, headers);
        const rows = rawRows.map((r) => coerceRow(r, meta));
        resolve({ columns: meta, rows, rowCount: rows.length });
      },
      error: (err) => reject(err),
    });
  });
};

export const parseExcel = async (file: File): Promise<ParsedDataset> => {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: null });
  const headers = rawRows.length > 0 ? Object.keys(rawRows[0]) : [];
  const meta = buildMeta(rawRows, headers);
  const rows = rawRows.map((r) => coerceRow(r, meta));
  return { columns: meta, rows, rowCount: rows.length };
};

export const parseDataset = (file: File): Promise<ParsedDataset> => {
  const name = file.name.toLowerCase();
  if (name.endsWith(".csv") || file.type === "text/csv") return parseCSV(file);
  if (name.endsWith(".xlsx") || name.endsWith(".xls")) return parseExcel(file);
  throw new Error("Unsupported file type. Upload a .csv, .xlsx, or .xls file.");
};
