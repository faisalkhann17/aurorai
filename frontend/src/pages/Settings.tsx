import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Loader2, Eye, EyeOff, Check, Sparkles, Zap, Crown } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import Aurora from "@/components/Aurora";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import ThemeToggle from "@/components/ThemeToggle";
import { useAuth } from "@/hooks/useAuth";
import { useSubscription } from "@/hooks/useSubscription";
import { supabase } from "@/integrations/supabase/client";
import { DOODLES, dataUri, findDoodle } from "@/lib/doodles";
import { PLANS, TIER_ORDER, Tier, formatNumber } from "@/lib/plans";
import { cn } from "@/lib/utils";

const passSchema = z.object({
  password: z.string().min(6, "At least 6 characters").max(72),
  confirm: z.string(),
}).refine((d) => d.password === d.confirm, { message: "Passwords don't match", path: ["confirm"] });

const TIER_ICONS: Record<Tier, typeof Sparkles> = { free: Sparkles, plus: Zap, pro: Crown };

const Settings = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { tier, messagesUsed, limit, pct, setTier, loading: subLoading } = useSubscription();
  const [switchingTier, setSwitchingTier] = useState<Tier | null>(null);

  const switchPlan = async (t: Tier) => {
    if (t === tier) return;
    setSwitchingTier(t);
    await setTier(t);
    setSwitchingTier(null);
    toast.success(`Switched to ${PLANS[t].name} plan`);
  };

  const [name, setName] = useState("");
  const [avatarId, setAvatarId] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);

  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("display_name,avatar_url").eq("id", user.id).single()
      .then(({ data }) => {
        setName(data?.display_name || (user.user_metadata?.display_name as string) || "");
        setAvatarId(data?.avatar_url || null);
        setLoadingProfile(false);
      });
  }, [user]);

  const saveProfile = async () => {
    if (!user) return;
    if (!name.trim()) { toast.error("Name can't be empty"); return; }
    setSavingProfile(true);
    const { error } = await supabase.from("profiles")
      .update({ display_name: name.trim(), avatar_url: avatarId })
      .eq("id", user.id);
    if (!error) {
      await supabase.auth.updateUser({ data: { display_name: name.trim(), avatar_url: avatarId } });
    }
    setSavingProfile(false);
    if (error) toast.error(error.message); else toast.success("Profile updated");
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = passSchema.safeParse({ password: pw, confirm });
    if (!parsed.success) { toast.error(parsed.error.issues[0].message); return; }
    setSavingPw(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setSavingPw(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Password updated");
    setPw(""); setConfirm("");
  };

  const currentDoodle = findDoodle(avatarId);
  const initial = (name || user?.email || "?").slice(0, 1).toUpperCase();

  return (
    <div className="relative min-h-screen">
      <Aurora />
      <header className="sticky top-0 z-10 border-b border-border/50 bg-background/40 backdrop-blur-xl">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3 md:px-6">
          <Link to="/chat" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back to chat
          </Link>
          <div className="flex items-center gap-2 font-sans text-lg font-semibold">
            <Sparkles className="h-4 w-4 text-primary" /> Settings
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10 md:px-6">
        {/* Profile */}
        <section className="glass mb-6 rounded-3xl p-6 md:p-8 animate-fade-in">
          <h2 className="font-sans text-2xl font-semibold">Profile</h2>
          <p className="text-sm text-muted-foreground">How you appear in Aurora.</p>

          {loadingProfile ? (
            <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
          ) : (
            <>
              <div className="mt-6 flex items-center gap-4">
                <div className="h-16 w-16 overflow-hidden rounded-full bg-gradient-primary text-primary-foreground shadow-glow">
                  {currentDoodle ? (
                    <img src={dataUri(currentDoodle.svg)} alt="Avatar" className="h-full w-full" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xl font-semibold">{initial}</div>
                  )}
                </div>
                <div>
                  <p className="text-sm font-medium">{name || "Unnamed"}</p>
                  <p className="text-xs text-muted-foreground">{user?.email}</p>
                </div>
              </div>

              <div className="mt-6">
                <Label htmlFor="name">Display name</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)}
                  className="mt-1.5 max-w-sm bg-background/40" placeholder="Your name" />
              </div>

              <div className="mt-6">
                <Label>Avatar</Label>
                <p className="mb-3 text-xs text-muted-foreground">Pick a doodle that feels like you.</p>
                <div className="grid grid-cols-5 gap-3 sm:grid-cols-5 md:grid-cols-10">
                  {DOODLES.map((d) => {
                    const selected = avatarId === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setAvatarId(d.id)}
                        title={d.name}
                        className={cn(
                          "group relative aspect-square overflow-hidden rounded-2xl border-2 transition hover:-translate-y-0.5",
                          selected ? "border-primary shadow-glow" : "border-transparent hover:border-border"
                        )}
                      >
                        <img src={dataUri(d.svg)} alt={d.name} className="h-full w-full" />
                        {selected && (
                          <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-6 flex justify-end">
                <Button onClick={saveProfile} disabled={savingProfile}
                  className="bg-gradient-primary text-primary-foreground shadow-glow">
                  {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save profile"}
                </Button>
              </div>
            </>
          )}
        </section>

        {/* Plan & Usage */}
        <section className="glass mb-6 rounded-3xl p-6 md:p-8 animate-fade-in">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-sans text-2xl font-semibold">Plan & usage</h2>
              <p className="text-sm text-muted-foreground">Track your monthly messages and switch plans any time.</p>
            </div>
            <span className="rounded-full border border-border/60 bg-background/40 px-2.5 py-1 text-xs font-medium capitalize">
              {PLANS[tier].name}
            </span>
          </div>

          {!subLoading && (
            <div className="mt-5 rounded-2xl border border-border/40 bg-background/40 p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">Messages this month</span>
                <span className="text-muted-foreground">
                  {formatNumber(messagesUsed)} / {formatNumber(limit)}
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted/60">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-500",
                    pct >= 100 ? "bg-destructive" : pct >= 80 ? "bg-[hsl(38_95%_55%)]" : "bg-gradient-primary"
                  )}
                  style={{ width: `${Math.max(2, pct)}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {pct >= 100
                  ? "You've used your full monthly quota. Upgrade for more messages."
                  : `${formatNumber(limit - messagesUsed)} messages remaining this billing period.`}
              </p>
            </div>
          )}

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {TIER_ORDER.map((t) => {
              const p = PLANS[t];
              const Icon = TIER_ICONS[t];
              const current = tier === t;
              return (
                <div
                  key={t}
                  className={cn(
                    "relative flex flex-col rounded-2xl border bg-background/40 p-4 transition",
                    p.highlight ? "border-primary/60" : "border-border/60",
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
                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="font-sans text-2xl font-semibold">{p.price}</span>
                    <span className="text-xs text-muted-foreground">/ mo</span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatNumber(p.limit)} messages
                  </p>
                  <ul className="mt-3 flex-1 space-y-1.5 text-xs">
                    {p.features.map((f) => (
                      <li key={f} className="flex items-start gap-1.5">
                        <Check className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                  <Button
                    size="sm"
                    variant={current ? "secondary" : p.highlight ? "default" : "outline"}
                    onClick={() => switchPlan(t)}
                    disabled={current || switchingTier !== null}
                    className={cn(
                      "mt-4 w-full",
                      p.highlight && !current && "bg-gradient-primary text-primary-foreground shadow-glow"
                    )}
                  >
                    {current ? "Current" : switchingTier === t ? "Switching…" : `Switch to ${p.name}`}
                  </Button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Appearance */}
        <section className="glass mb-6 rounded-3xl p-6 md:p-8 animate-fade-in">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-sans text-2xl font-semibold">Appearance</h2>
              <p className="text-sm text-muted-foreground">Switch between dark and light mode.</p>
            </div>
            <ThemeToggle />
          </div>
        </section>

        {/* Password */}
        <section className="glass rounded-3xl p-6 md:p-8 animate-fade-in">
          <h2 className="font-sans text-2xl font-semibold">Password</h2>
          <p className="text-sm text-muted-foreground">Update your password. Use at least 6 characters.</p>

          <form onSubmit={savePassword} className="mt-6 max-w-sm space-y-4">
            <div>
              <Label htmlFor="new-pw">New password</Label>
              <div className="relative mt-1.5">
                <Input id="new-pw" type={showPw ? "text" : "password"} value={pw}
                  onChange={(e) => setPw(e.target.value)} className="bg-background/40 pr-10" />
                <button type="button" onClick={() => setShowPw((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label={showPw ? "Hide" : "Show"}>
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div>
              <Label htmlFor="confirm-pw">Confirm password</Label>
              <Input id="confirm-pw" type={showPw ? "text" : "password"} value={confirm}
                onChange={(e) => setConfirm(e.target.value)} className="mt-1.5 bg-background/40" />
            </div>
            <Button type="submit" disabled={savingPw}
              className="bg-gradient-primary text-primary-foreground shadow-glow">
              {savingPw ? <Loader2 className="h-4 w-4 animate-spin" /> : "Update password"}
            </Button>
          </form>
        </section>
      </main>
    </div>
  );
};

export default Settings;
