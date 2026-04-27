import { mean, median, standardDeviation, min, max, sampleCorrelation } from "simple-statistics";
import type { ColumnMeta, ParsedDataset } from "./parse";

export interface ColumnStats {
  name: string;
  count: number;
  missing: number;
  mean?: number;
  median?: number;
  std?: number;
  min?: number;
  max?: number;
  unique: number;
}

export const summarize = (ds: ParsedDataset): ColumnStats[] => {
  return ds.columns.map((c) => {
    const all = ds.rows.map((r) => r[c.name]);
    const present = all.filter((v) => v !== null && v !== undefined && v !== "");
    const stats: ColumnStats = {
      name: c.name,
      count: present.length,
      missing: c.missing,
      unique: c.unique,
    };
    if (c.type === "number" && present.length > 0) {
      const nums = present.map((v) => Number(v)).filter((n) => !isNaN(n));
      if (nums.length > 0) {
        stats.mean = mean(nums);
        stats.median = median(nums);
        stats.std = nums.length > 1 ? standardDeviation(nums) : 0;
        stats.min = min(nums);
        stats.max = max(nums);
      }
    }
    return stats;
  });
};

export const correlationMatrix = (ds: ParsedDataset): { columns: string[]; matrix: number[][] } => {
  const numCols = ds.columns.filter((c) => c.type === "number").map((c) => c.name);
  const series = numCols.map((name) =>
    ds.rows.map((r) => Number(r[name])).filter((n) => !isNaN(n)),
  );
  // Pairwise on shared row indices
  const matrix: number[][] = numCols.map(() => numCols.map(() => 0));
  for (let i = 0; i < numCols.length; i++) {
    for (let j = 0; j < numCols.length; j++) {
      if (i === j) { matrix[i][j] = 1; continue; }
      const xs: number[] = [];
      const ys: number[] = [];
      for (const r of ds.rows) {
        const a = Number(r[numCols[i]]);
        const b = Number(r[numCols[j]]);
        if (!isNaN(a) && !isNaN(b)) { xs.push(a); ys.push(b); }
      }
      try {
        matrix[i][j] = xs.length > 1 ? sampleCorrelation(xs, ys) : 0;
      } catch { matrix[i][j] = 0; }
    }
  }
  return { columns: numCols, matrix };
};

export const aggregate = (
  ds: ParsedDataset,
  xCol: string,
  yCol: string | null,
  agg: "sum" | "mean" | "count" = "sum",
): { name: string; value: number }[] => {
  const groups = new Map<string, number[]>();
  for (const r of ds.rows) {
    const key = String(r[xCol] ?? "—");
    if (!groups.has(key)) groups.set(key, []);
    if (yCol) {
      const n = Number(r[yCol]);
      if (!isNaN(n)) groups.get(key)!.push(n);
    } else {
      groups.get(key)!.push(1);
    }
  }
  const result = Array.from(groups.entries()).map(([name, values]) => {
    let value = 0;
    if (agg === "count") value = values.length;
    else if (agg === "sum") value = values.reduce((a, b) => a + b, 0);
    else value = values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : 0;
    return { name, value };
  });
  // Sort and cap to 30 categories for readability
  result.sort((a, b) => b.value - a.value);
  return result.slice(0, 30);
};

export const histogram = (
  ds: ParsedDataset,
  col: string,
  bins = 12,
): { name: string; value: number }[] => {
  const nums = ds.rows.map((r) => Number(r[col])).filter((n) => !isNaN(n));
  if (nums.length === 0) return [];
  const lo = Math.min(...nums);
  const hi = Math.max(...nums);
  if (lo === hi) return [{ name: lo.toFixed(2), value: nums.length }];
  const width = (hi - lo) / bins;
  const counts = Array(bins).fill(0);
  for (const n of nums) {
    let idx = Math.floor((n - lo) / width);
    if (idx >= bins) idx = bins - 1;
    counts[idx]++;
  }
  return counts.map((c, i) => ({
    name: `${(lo + i * width).toFixed(1)}`,
    value: c,
  }));
};

export const numericColumns = (cols: ColumnMeta[]) => cols.filter((c) => c.type === "number");
export const categoricalColumns = (cols: ColumnMeta[]) => cols.filter((c) => c.type !== "number");
