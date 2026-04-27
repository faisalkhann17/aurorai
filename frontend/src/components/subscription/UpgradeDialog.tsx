import { Check, Sparkles, Zap, Crown } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useSubscription } from "@/hooks/useSubscription";
import { PLANS, TIER_ORDER, Tier, formatNumber } from "@/lib/plans";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useState } from "react";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}

const ICONS: Record<Tier, typeof Sparkles> = {
  free: Sparkles,
  plus: Zap,
  pro: Crown,
};

const UpgradeDialog = ({ open, onOpenChange }: Props) => {
  const { tier, setTier } = useSubscription();
  const [busy, setBusy] = useState<Tier | null>(null);

  const choose = async (t: Tier) => {
    if (t === tier) return;
    setBusy(t);
    await setTier(t);
    setBusy(null);
    toast.success(`Switched to ${PLANS[t].name} plan`);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="font-sans text-2xl font-semibold">Choose your plan</DialogTitle>
          <DialogDescription>
            Pick the plan that fits how often you chat with Aurora. Switch any time.
          </DialogDescription>
        </DialogHeader>
        <div className="mt-3 grid gap-4 md:grid-cols-3">
          {TIER_ORDER.map((t) => {
            const p = PLANS[t];
            const Icon = ICONS[t];
            const current = tier === t;
            return (
              <div
                key={t}
                className={cn(
                  "relative flex flex-col rounded-2xl border p-5 transition",
                  p.highlight ? "border-primary/60 shadow-glow" : "border-border/60",
                  current && "ring-2 ring-primary/40"
                )}
              >
                {p.highlight && (
                  <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full bg-gradient-primary px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-primary-foreground shadow-glow">
                    Popular
                  </span>
                )}
                <div className="flex items-center gap-2">
                  <div className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-lg",
                    p.highlight ? "bg-gradient-primary text-primary-foreground" : "bg-muted text-foreground"
                  )}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="font-sans text-lg font-semibold">{p.name}</h3>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{p.tagline}</p>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="font-sans text-3xl font-semibold">{p.price}</span>
                  <span className="text-xs text-muted-foreground">/ month</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatNumber(p.limit)} messages included
                </p>
                <ul className="mt-4 space-y-1.5 text-sm">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <Button
                  onClick={() => choose(t)}
                  disabled={current || busy !== null}
                  className={cn(
                    "mt-5 w-full",
                    p.highlight && !current
                      ? "bg-gradient-primary text-primary-foreground shadow-glow"
                      : ""
                  )}
                  variant={p.highlight && !current ? "default" : current ? "secondary" : "outline"}
                >
                  {current ? "Current plan" : busy === t ? "Switching…" : `Switch to ${p.name}`}
                </Button>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default UpgradeDialog;
