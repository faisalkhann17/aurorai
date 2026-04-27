/**
 * FastAPI client for the optional Python backend.
 *
 * Set VITE_FASTAPI_URL in your .env to enable. When unset, the analytics
 * page falls back to in-browser parsing (Papa/SheetJS + simple-statistics).
 */
import { supabase } from "@/integrations/supabase/client";

export const FASTAPI_URL: string = (import.meta.env.VITE_FASTAPI_URL as string) || "";
export const fastapiEnabled = (): boolean => !!FASTAPI_URL;

const authHeaders = async (): Promise<Record<string, string>> => {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export interface FastApiPreview {
  columns: { name: string; dtype: string; missing: number }[];
  rows: Record<string, unknown>[];
  row_count: number;
}

export interface FastApiSummary {
  stats: Record<string, { count: number; mean?: number; median?: number; std?: number; min?: number; max?: number; missing: number; unique: number }>;
  correlation?: { columns: string[]; matrix: number[][] };
}

export const fastapiUpload = async (file: File): Promise<{ dataset_id: string }> => {
  const fd = new FormData();
  fd.append("file", file);
  const r = await fetch(`${FASTAPI_URL}/data/upload`, {
    method: "POST",
    headers: await authHeaders(),
    body: fd,
  });
  if (!r.ok) throw new Error(`Upload failed (${r.status})`);
  return r.json();
};

export const fastapiPreview = async (datasetId: string): Promise<FastApiPreview> => {
  const r = await fetch(`${FASTAPI_URL}/data/preview?dataset_id=${datasetId}`, {
    headers: await authHeaders(),
  });
  if (!r.ok) throw new Error(`Preview failed (${r.status})`);
  return r.json();
};

export const fastapiSummary = async (datasetId: string): Promise<FastApiSummary> => {
  const r = await fetch(`${FASTAPI_URL}/data/summary?dataset_id=${datasetId}`, {
    headers: await authHeaders(),
  });
  if (!r.ok) throw new Error(`Summary failed (${r.status})`);
  return r.json();
};

export const fastapiVisualize = async (
  datasetId: string,
  params: { x?: string; y?: string; chart: string; agg?: string },
): Promise<{ data: { name: string; value: number }[] }> => {
  const qs = new URLSearchParams({ dataset_id: datasetId, ...params } as Record<string, string>);
  const r = await fetch(`${FASTAPI_URL}/data/visualize?${qs.toString()}`, {
    headers: await authHeaders(),
  });
  if (!r.ok) throw new Error(`Visualize failed (${r.status})`);
  return r.json();
};
