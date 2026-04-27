import { Sparkles } from "lucide-react";
import { useSubscription } from "@/hooks/useSubscription";
import { PLANS, formatNumber } from "@/lib/plans";
import { cn } from "@/lib/utils";

interface Props {
  onUpgrade?: () => void;
  compact?: boolean;
}

const UsageBar = ({ onUpgrade, compact }: Props) => {
  const { tier, messagesUsed, limit, pct, loading } = useSubscription();
  if (loading) return null;
  const plan = PLANS[tier];
  const danger = pct >= 100;
  const warn = pct >= 80 && !danger;

  const barColor = danger
    ? "bg-destructive"
    : warn
    ? "bg-[hsl(38_95%_55%)]"
    : "bg-gradient-primary";

  return (
    <div className={cn("rounded-xl border border-border/40 bg-background/40 p-3", compact && "p-2.5")}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs">
          <Sparkles className={cn("h-3 w-3", danger ? "text-destructive" : "text-primary")} />
          <span className="font-medium capitalize">{plan.name} plan</span>
        </div>
        {tier !== "pro" && onUpgrade && (
          <button
            onClick={onUpgrade}
            className="text-[11px] font-medium text-primary hover:underline"
          >
            Upgrade
          </button>
        )}
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted/60">
        <div
          className={cn("h-full rounded-full transition-all duration-500", barColor)}
          style={{ width: `${Math.max(2, pct)}%` }}
        />
      </div>
      <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
        <span>
          {formatNumber(messagesUsed)} / {formatNumber(limit)}
        </span>
        <span className={cn(danger && "text-destructive font-medium", warn && "text-[hsl(38_95%_55%)] font-medium")}>
          {danger ? "Limit reached" : `${formatNumber(limit - messagesUsed)} left`}
        </span>
      </div>
    </div>
  );
};

export default UsageBar;
