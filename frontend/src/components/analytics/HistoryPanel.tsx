import { useEffect, useState } from "react";
import { Trash2, History, FileSpreadsheet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Row {
  id: string;
  original_name: string;
  size_bytes: number;
  row_count: number;
  column_count: number;
  created_at: string;
  storage_path: string | null;
}

interface Props {
  refreshKey: number;
  activeId: string | null;
  onSelect: (row: Row) => void;
}

const fmtSize = (b: number) => b < 1024 ? `${b} B` : b < 1024 * 1024 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`;

const HistoryPanel = ({ refreshKey, activeId, onSelect }: Props) => {
  const { user } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    supabase
      .from("datasets")
      .select("id,original_name,size_bytes,row_count,column_count,created_at,storage_path")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setRows((data as Row[]) ?? []);
        setLoading(false);
      });
  }, [user, refreshKey]);

  const remove = async (row: Row) => {
    const prev = rows;
    setRows((r) => r.filter((x) => x.id !== row.id));
    if (row.storage_path) {
      await supabase.storage.from("dataset-files").remove([row.storage_path]);
    }
    const { error } = await supabase.from("datasets").delete().eq("id", row.id);
    if (error) { toast.error("Couldn't delete"); setRows(prev); }
  };

  return (
    <Card>
      <CardHeader className="flex-row items-center gap-2 space-y-0">
        <History className="h-4 w-4 text-muted-foreground" />
        <CardTitle>Past datasets</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Nothing here yet — upload a file to get started.</p>
        ) : (
          <ul className="space-y-1.5">
            {rows.map((r) => (
              <li
                key={r.id}
                className={cn(
                  "group flex items-center gap-3 rounded-xl border border-transparent px-3 py-2 transition-colors hover:border-border/60 hover:bg-muted/40",
                  activeId === r.id && "border-primary/40 bg-primary/5",
                )}
              >
                <button onClick={() => onSelect(r)} className="flex flex-1 items-center gap-3 text-left">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <FileSpreadsheet className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{r.original_name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {r.row_count.toLocaleString()} rows · {r.column_count} cols · {fmtSize(r.size_bytes)}
                    </p>
                  </div>
                </button>
                <button
                  onClick={() => remove(r)}
                  className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground opacity-0 transition group-hover:opacity-100 hover:bg-destructive/15 hover:text-destructive"
                  aria-label="Delete dataset"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
};

export type { Row as DatasetRow };
export default HistoryPanel;
