import { useCallback, useState } from "react";
import { UploadCloud, FileSpreadsheet, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  onFile: (file: File) => Promise<void>;
  busy?: boolean;
}

const MAX_BYTES = 50 * 1024 * 1024;
const ACCEPT = ".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel";

const UploadZone = ({ onFile, busy }: Props) => {
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handle = useCallback(async (f: File) => {
    setError(null);
    if (f.size > MAX_BYTES) { setError("File exceeds 50MB limit"); return; }
    try { await onFile(f); }
    catch (e) { setError(e instanceof Error ? e.message : "Failed to read file"); }
  }, [onFile]);

  return (
    <div>
      <label
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault(); setDrag(false);
          const f = e.dataTransfer.files?.[0];
          if (f) handle(f);
        }}
        className={cn(
          "group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-10 text-center transition-all",
          drag ? "border-primary bg-primary/5" : "border-border/60 hover:border-primary/60 hover:bg-muted/30",
          busy && "pointer-events-none opacity-70",
        )}
      >
        <input
          type="file"
          accept={ACCEPT}
          className="sr-only"
          disabled={busy}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) handle(f); e.target.value = ""; }}
        />
        <div className="halo mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-primary shadow-glow">
          {busy ? <Loader2 className="h-7 w-7 animate-spin text-primary-foreground" /> : <UploadCloud className="h-7 w-7 text-primary-foreground" />}
        </div>
        <p className="text-base font-semibold">{busy ? "Reading dataset…" : "Drop a CSV or Excel file"}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          or <span className="text-primary underline-offset-4 group-hover:underline">browse from your device</span>
        </p>
        <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
          <FileSpreadsheet className="h-3.5 w-3.5" />
          .csv · .xlsx · .xls · up to 50MB
        </div>
      </label>
      {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
    </div>
  );
};

export default UploadZone;
