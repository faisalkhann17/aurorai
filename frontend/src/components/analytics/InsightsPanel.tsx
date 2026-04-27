import { useState, useRef, useEffect } from "react";
import { Sparkles, Send, Loader2 } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import type { ParsedDataset } from "@/lib/analytics/parse";
import type { ColumnStats } from "@/lib/analytics/stats";

interface Msg { role: "user" | "assistant"; content: string; }

interface Props {
  dataset: ParsedDataset;
  stats: ColumnStats[];
  datasetName: string;
}

const InsightsPanel = ({ dataset, stats, datasetName }: Props) => {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  // Reset chat when dataset changes
  useEffect(() => { setMessages([]); }, [datasetName]);

  const ask = async (question?: string) => {
    if (busy) return;
    const q = question ?? input.trim();
    if (!q && messages.length > 0) return;
    if (q) setMessages((m) => [...m, { role: "user", content: q }]);
    setInput("");
    setBusy(true);
    setMessages((m) => [...m, { role: "assistant", content: "" }]);

    try {
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/analytics-insights`;
      const resp = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({
          summary: stats,
          sample: dataset.rows.slice(0, 10),
          userQuestion: q || undefined,
          datasetName,
        }),
      });
      if (!resp.ok || !resp.body) {
        const j = await resp.json().catch(() => ({}));
        if (resp.status === 429) toast.error("Rate limit reached. Try again shortly.");
        else if (resp.status === 402) toast.error("AI credits exhausted. Top up in Settings → Workspace → Usage.");
        else toast.error(j.error || "Couldn't generate insights");
        setMessages((m) => m.slice(0, -1));
        setBusy(false);
        return;
      }
      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buf = ""; let acc = ""; let done = false;
      while (!done) {
        const { done: d, value } = await reader.read();
        if (d) break;
        buf += decoder.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf("\n")) !== -1) {
          let line = buf.slice(0, nl);
          buf = buf.slice(nl + 1);
          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (!line.startsWith("data: ")) continue;
          const j = line.slice(6).trim();
          if (j === "[DONE]") { done = true; break; }
          try {
            const parsed = JSON.parse(j);
            const c = parsed.choices?.[0]?.delta?.content;
            if (c) {
              acc += c;
              setMessages((m) => m.map((x, i) => i === m.length - 1 ? { ...x, content: acc } : x));
            }
          } catch { buf = line + "\n" + buf; break; }
        }
      }
    } catch (e) {
      console.error(e);
      toast.error("Network error");
      setMessages((m) => m.slice(0, -1));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="flex h-[560px] flex-col">
      <CardHeader className="flex-row items-center gap-3 space-y-0">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-primary shadow-glow">
          <Sparkles className="h-4 w-4 text-primary-foreground" />
        </div>
        <CardTitle>AI insights</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3 overflow-hidden">
        <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto scrollbar-thin pr-1">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
              <p className="max-w-xs text-sm text-muted-foreground">
                Ask a question about your dataset, or generate an automatic overview.
              </p>
              <Button
                onClick={() => ask("Please share the most useful insights you can find in this dataset.")}
                disabled={busy}
                className="bg-gradient-primary text-primary-foreground shadow-glow press"
              >
                <Sparkles className="h-4 w-4" />
                Generate overview
              </Button>
            </div>
          ) : messages.map((m, i) => (
            <div key={i} className={m.role === "user" ? "ml-auto max-w-[85%] rounded-2xl bg-primary/15 px-3.5 py-2 text-sm" : "max-w-full rounded-2xl border border-border/40 bg-muted/30 px-3.5 py-2.5 text-sm"}>
              {m.role === "assistant" ? (
                <div className="prose prose-sm prose-invert max-w-none prose-p:my-1.5 prose-headings:mt-2 prose-headings:mb-1 prose-li:my-0.5">
                  {m.content ? <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown> : <Loader2 className="h-3.5 w-3.5 animate-spin opacity-60" />}
                </div>
              ) : (
                m.content
              )}
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => { e.preventDefault(); ask(); }}
          className="composer-focus flex items-end gap-2 rounded-xl border border-border/50 bg-background/40 p-2 backdrop-blur-md"
        >
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(); } }}
            placeholder="Ask about your data…"
            rows={1}
            className="min-h-[36px] resize-none border-0 bg-transparent px-2 py-1.5 focus-visible:ring-0 focus-visible:ring-offset-0"
            disabled={busy}
          />
          <Button type="submit" size="icon" disabled={busy || !input.trim()} className="press shrink-0 bg-gradient-primary text-primary-foreground">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
};

export default InsightsPanel;
