import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ParsedDataset } from "@/lib/analytics/parse";

const formatCell = (v: unknown): string => {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "number") return Number.isInteger(v) ? v.toLocaleString() : v.toFixed(3);
  return String(v);
};

const PreviewTable = ({ dataset }: { dataset: ParsedDataset }) => {
  const rows = dataset.rows.slice(0, 10);
  return (
    <div className="overflow-hidden rounded-xl border border-border/40">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/40">
            {dataset.columns.map((c) => (
              <TableHead key={c.name} className="whitespace-nowrap">
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs font-semibold normal-case tracking-normal text-foreground">{c.name}</span>
                  <span className="text-[10px] font-normal text-muted-foreground">{c.type}</span>
                </div>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r, i) => (
            <TableRow key={i}>
              {dataset.columns.map((c) => (
                <TableCell key={c.name} className="whitespace-nowrap font-mono text-xs">
                  {formatCell(r[c.name])}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

export default PreviewTable;
