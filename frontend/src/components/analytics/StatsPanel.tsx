import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ColumnStats } from "@/lib/analytics/stats";
import { correlationMatrix } from "@/lib/analytics/stats";
import type { ParsedDataset } from "@/lib/analytics/parse";

const fmt = (v?: number) =>
  v === undefined || isNaN(v as number) ? "—" : Math.abs(v) >= 1000 ? v.toFixed(0) : v.toFixed(2);

const corrColor = (v: number) => {
  // -1 → red, 0 → muted, 1 → primary
  const intensity = Math.abs(v);
  if (v >= 0) return `hsl(252 95% 70% / ${0.15 + intensity * 0.55})`;
  return `hsl(0 84% 60% / ${0.15 + intensity * 0.55})`;
};

const StatsPanel = ({ dataset, stats }: { dataset: ParsedDataset; stats: ColumnStats[] }) => {
  const corr = correlationMatrix(dataset);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
      <Card className="lg:col-span-3">
        <CardHeader>
          <CardTitle>Summary statistics</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-hidden rounded-xl border border-border/40">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead>Column</TableHead>
                  <TableHead className="text-right">Count</TableHead>
                  <TableHead className="text-right">Missing</TableHead>
                  <TableHead className="text-right">Unique</TableHead>
                  <TableHead className="text-right">Mean</TableHead>
                  <TableHead className="text-right">Median</TableHead>
                  <TableHead className="text-right">Std</TableHead>
                  <TableHead className="text-right">Min</TableHead>
                  <TableHead className="text-right">Max</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stats.map((s) => (
                  <TableRow key={s.name}>
                    <TableCell className="font-medium">{s.name}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{s.count}</TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      <span className={s.missing > 0 ? "text-destructive" : ""}>{s.missing}</span>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">{s.unique}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{fmt(s.mean)}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{fmt(s.median)}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{fmt(s.std)}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{fmt(s.min)}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{fmt(s.max)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Correlation matrix</CardTitle>
        </CardHeader>
        <CardContent>
          {corr.columns.length < 2 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">
              Need at least two numeric columns.
            </p>
          ) : (
            <div className="overflow-auto scrollbar-thin">
              <table className="w-full border-separate border-spacing-1 text-xs">
                <thead>
                  <tr>
                    <th className="p-1" />
                    {corr.columns.map((c) => (
                      <th key={c} className="p-1 text-left font-medium text-muted-foreground">
                        <div className="max-w-[80px] truncate" title={c}>{c}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {corr.columns.map((row, i) => (
                    <tr key={row}>
                      <th className="p-1 text-left font-medium text-muted-foreground">
                        <div className="max-w-[80px] truncate" title={row}>{row}</div>
                      </th>
                      {corr.columns.map((_, j) => (
                        <td
                          key={j}
                          className="rounded-md px-2 py-1 text-center font-mono"
                          style={{ background: corrColor(corr.matrix[i][j]) }}
                        >
                          {corr.matrix[i][j].toFixed(2)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default StatsPanel;
