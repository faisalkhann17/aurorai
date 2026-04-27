import { useMemo, useState } from "react";
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ParsedDataset } from "@/lib/analytics/parse";
import { aggregate, histogram, numericColumns, categoricalColumns } from "@/lib/analytics/stats";

type ChartType = "bar" | "line" | "pie" | "histogram";

const COLORS = ["hsl(252 95% 70%)", "hsl(285 95% 65%)", "hsl(220 95% 70%)", "hsl(190 95% 65%)", "hsl(330 90% 65%)", "hsl(45 95% 60%)", "hsl(160 80% 55%)", "hsl(15 90% 65%)"];

const ChartsPanel = ({ dataset }: { dataset: ParsedDataset }) => {
  const numCols = numericColumns(dataset.columns);
  const catCols = categoricalColumns(dataset.columns);

  const [chart, setChart] = useState<ChartType>("bar");
  const [xCol, setXCol] = useState<string>(catCols[0]?.name ?? dataset.columns[0]?.name ?? "");
  const [yCol, setYCol] = useState<string>(numCols[0]?.name ?? "");
  const [agg, setAgg] = useState<"sum" | "mean" | "count">("sum");
  const [histCol, setHistCol] = useState<string>(numCols[0]?.name ?? "");

  const data = useMemo(() => {
    if (chart === "histogram") return histogram(dataset, histCol);
    return aggregate(dataset, xCol, chart === "pie" ? yCol : yCol || null, agg);
  }, [dataset, chart, xCol, yCol, agg, histCol]);

  const tooltipStyle = {
    background: "hsl(var(--popover))",
    border: "1px solid hsl(var(--border))",
    borderRadius: 12,
    fontSize: 12,
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Visualization</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Chart type</label>
            <Select value={chart} onValueChange={(v) => setChart(v as ChartType)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="bar">Bar</SelectItem>
                <SelectItem value="line">Line</SelectItem>
                <SelectItem value="pie">Pie</SelectItem>
                <SelectItem value="histogram">Histogram</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {chart === "histogram" ? (
            <div className="md:col-span-3">
              <label className="mb-1 block text-xs font-medium text-muted-foreground">Numeric column</label>
              <Select value={histCol} onValueChange={setHistCol}>
                <SelectTrigger><SelectValue placeholder="Pick numeric column" /></SelectTrigger>
                <SelectContent>
                  {numCols.map((c) => <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">X / Category</label>
                <Select value={xCol} onValueChange={setXCol}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {dataset.columns.map((c) => <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">Y / Value</label>
                <Select value={yCol || "__count__"} onValueChange={(v) => setYCol(v === "__count__" ? "" : v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__count__">Row count</SelectItem>
                    {numCols.map((c) => <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">Aggregate</label>
                <Select value={agg} onValueChange={(v) => setAgg(v as typeof agg)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sum">Sum</SelectItem>
                    <SelectItem value="mean">Mean</SelectItem>
                    <SelectItem value="count">Count</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </>
          )}
        </div>

        <div className="h-[360px] w-full rounded-xl border border-border/40 bg-background/30 p-3">
          <ResponsiveContainer width="100%" height="100%">
            {chart === "bar" ? (
              <BarChart data={data}>
                <CartesianGrid stroke="hsl(var(--border))" strokeOpacity={0.3} vertical={false} />
                <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="value" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
              </BarChart>
            ) : chart === "line" ? (
              <LineChart data={data}>
                <CartesianGrid stroke="hsl(var(--border))" strokeOpacity={0.3} vertical={false} />
                <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line type="monotone" dataKey="value" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            ) : chart === "pie" ? (
              <PieChart>
                <Pie data={data.slice(0, 8)} dataKey="value" nameKey="name" outerRadius={120} label={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}>
                  {data.slice(0, 8).map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            ) : (
              <BarChart data={data}>
                <CartesianGrid stroke="hsl(var(--border))" strokeOpacity={0.3} vertical={false} />
                <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="value" fill="hsl(var(--accent))" radius={[6, 6, 0, 0]} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
};

export default ChartsPanel;
