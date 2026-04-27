import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, BarChart3, Database, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import ThemeToggle from "@/components/ThemeToggle";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import UploadZone from "@/components/analytics/UploadZone";
import PreviewTable from "@/components/analytics/PreviewTable";
import StatsPanel from "@/components/analytics/StatsPanel";
import ChartsPanel from "@/components/analytics/ChartsPanel";
import InsightsPanel from "@/components/analytics/InsightsPanel";
import HistoryPanel, { DatasetRow } from "@/components/analytics/HistoryPanel";
import { parseDataset, ParsedDataset } from "@/lib/analytics/parse";
import { summarize } from "@/lib/analytics/stats";
import { fastapiEnabled } from "@/lib/analytics/fastapi";

const Analytics = () => {
  const { user } = useAuth();
  const [dataset, setDataset] = useState<ParsedDataset | null>(null);
  const [datasetName, setDatasetName] = useState<string>("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const stats = useMemo(() => (dataset ? summarize(dataset) : []), [dataset]);
  const totalMissing = useMemo(() => stats.reduce((s, c) => s + c.missing, 0), [stats]);

  const handleFile = useCallback(async (file: File) => {
    if (!user) return;
    setBusy(true);
    try {
      const parsed = await parseDataset(file);
      setDataset(parsed);
      setDatasetName(file.name);

      // Upload raw file to private storage
      const path = `${user.id}/${crypto.randomUUID()}-${file.name}`;
      const { error: upErr } = await supabase.storage
        .from("dataset-files")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (upErr) throw upErr;

      // Persist metadata
      const insertRow = {
        user_id: user.id,
        filename: path.split("/").pop() ?? file.name,
        original_name: file.name,
        mime_type: file.type || "application/octet-stream",
        size_bytes: file.size,
        row_count: parsed.rowCount,
        column_count: parsed.columns.length,
        columns: parsed.columns as never,
        storage_path: path,
        source: "browser",
      };
      const { data, error } = await supabase
        .from("datasets")
        .insert([insertRow])
        .select("id")
        .single();
      if (error) throw error;
      setActiveId(data.id);
      setRefreshKey((k) => k + 1);
      toast.success(`Loaded ${parsed.rowCount.toLocaleString()} rows`);
    } catch (e) {
      console.error(e);
      toast.error(e instanceof Error ? e.message : "Couldn't load dataset");
    } finally {
      setBusy(false);
    }
  }, [user]);

  const loadHistorical = useCallback(async (row: DatasetRow) => {
    if (!row.storage_path) { toast.error("File no longer available"); return; }
    setBusy(true);
    try {
      const { data, error } = await supabase.storage.from("dataset-files").download(row.storage_path);
      if (error || !data) throw error ?? new Error("Download failed");
      const file = new File([data], row.original_name, { type: data.type });
      const parsed = await parseDataset(file);
      setDataset(parsed);
      setDatasetName(row.original_name);
      setActiveId(row.id);
    } catch (e) {
      console.error(e);
      toast.error("Couldn't load that dataset");
    } finally {
      setBusy(false);
    }
  }, []);

  return (
    <div className="min-h-screen w-full">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-40 left-1/3 h-[500px] w-[500px] rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute bottom-0 right-1/4 h-[400px] w-[400px] rounded-full bg-accent/10 blur-3xl" />
      </div>

      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border/40 bg-background/40 px-4 py-3 backdrop-blur-xl md:px-8">
        <div className="flex items-center gap-3">
          <Link to="/chat" className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted press">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-primary shadow-glow">
              <BarChart3 className="h-4 w-4 text-primary-foreground" />
            </div>
            <h1 className="text-lg font-semibold tracking-tight">Analytics</h1>
          </div>
        </div>
        <ThemeToggle />
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 md:px-8 md:py-10">
        <div className="mb-8 max-w-2xl animate-fade-in">
          <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
            <span className="text-aurora-gradient">Data analytics</span> dashboard
          </h2>
          <p className="mt-2 text-sm text-muted-foreground md:text-base">
            Upload a CSV or Excel file, explore summary statistics, build charts, and chat with AI for insights.
            {fastapiEnabled() && <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary">FastAPI connected</span>}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Upload dataset</CardTitle>
              </CardHeader>
              <CardContent>
                <UploadZone onFile={handleFile} busy={busy} />
              </CardContent>
            </Card>

            {dataset && (
              <>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <StatTile label="Rows" value={dataset.rowCount.toLocaleString()} icon={<Database className="h-4 w-4" />} />
                  <StatTile label="Columns" value={String(dataset.columns.length)} icon={<BarChart3 className="h-4 w-4" />} />
                  <StatTile label="Numeric" value={String(dataset.columns.filter((c) => c.type === "number").length)} />
                  <StatTile label="Missing" value={totalMissing.toLocaleString()} icon={<AlertTriangle className="h-4 w-4" />} highlight={totalMissing > 0} />
                </div>

                <Tabs defaultValue="preview">
                  <TabsList>
                    <TabsTrigger value="preview">Preview</TabsTrigger>
                    <TabsTrigger value="stats">Statistics</TabsTrigger>
                    <TabsTrigger value="charts">Charts</TabsTrigger>
                  </TabsList>
                  <TabsContent value="preview">
                    <Card>
                      <CardHeader>
                        <CardTitle>First 10 rows · {datasetName}</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <PreviewTable dataset={dataset} />
                      </CardContent>
                    </Card>
                  </TabsContent>
                  <TabsContent value="stats">
                    <StatsPanel dataset={dataset} stats={stats} />
                  </TabsContent>
                  <TabsContent value="charts">
                    <ChartsPanel dataset={dataset} />
                  </TabsContent>
                </Tabs>
              </>
            )}
          </div>

          <aside className="space-y-6">
            {dataset && (
              <InsightsPanel dataset={dataset} stats={stats} datasetName={datasetName} />
            )}
            <HistoryPanel refreshKey={refreshKey} activeId={activeId} onSelect={loadHistorical} />
          </aside>
        </div>
      </main>
    </div>
  );
};

const StatTile = ({ label, value, icon, highlight }: { label: string; value: string; icon?: React.ReactNode; highlight?: boolean }) => (
  <Card className={highlight ? "border-destructive/40" : ""}>
    <CardContent className="flex items-center gap-3 p-4">
      {icon && (
        <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${highlight ? "bg-destructive/15 text-destructive" : "bg-primary/10 text-primary"}`}>
          {icon}
        </div>
      )}
      <div>
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
        <p className="text-lg font-semibold tabular-nums">{value}</p>
      </div>
    </CardContent>
  </Card>
);

export default Analytics;
