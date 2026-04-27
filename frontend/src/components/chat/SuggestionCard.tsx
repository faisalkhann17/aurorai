import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  icon: LucideIcon;
  title: string;
  prompt: string;
  onSelect: (prompt: string) => void;
  accent?: string;
}

const SuggestionCard = ({ icon: Icon, title, prompt, onSelect, accent }: Props) => {
  return (
    <button
      onClick={() => onSelect(prompt)}
      className={cn(
        "group relative overflow-hidden rounded-2xl border border-border/50 bg-card/40 p-4 text-left",
        "backdrop-blur-xl transition-all duration-300 press",
        "hover:-translate-y-0.5 hover:border-primary/40 hover:bg-card/70 hover:shadow-glow"
      )}
    >
      {/* hover glow */}
      <span className="pointer-events-none absolute inset-0 -z-10 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: `radial-gradient(circle at 20% 0%, ${accent ?? "hsl(var(--primary) / 0.18)"}, transparent 60%)` }}
      />
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-primary/10 ring-1 ring-primary/20 transition-transform duration-300 group-hover:scale-110">
          <Icon className="h-4 w-4 text-primary" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground">{title}</p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{prompt}</p>
        </div>
      </div>
    </button>
  );
};

export default SuggestionCard;
