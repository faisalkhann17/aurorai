import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { PLANS, Tier } from "@/lib/plans";

interface SubscriptionState {
  tier: Tier;
  messagesUsed: number;
  limit: number;
  remaining: number;
  pct: number;
  loading: boolean;
  refresh: () => Promise<void>;
  setTier: (t: Tier) => Promise<void>;
}

const Ctx = createContext<SubscriptionState | undefined>(undefined);

export const SubscriptionProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const [tier, setTierState] = useState<Tier>("free");
  const [messagesUsed, setMessagesUsed] = useState(0);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    const { data } = await supabase
      .from("subscriptions")
      .select("tier,messages_used,period_start")
      .eq("user_id", user.id)
      .maybeSingle();
    if (data) {
      // Local monthly reset display (server is source of truth)
      const periodStart = new Date(data.period_start);
      const now = new Date();
      const sameMonth =
        periodStart.getUTCFullYear() === now.getUTCFullYear() &&
        periodStart.getUTCMonth() === now.getUTCMonth();
      setTierState(data.tier as Tier);
      setMessagesUsed(sameMonth ? data.messages_used : 0);
    } else if (user) {
      // First-time row insertion fallback (trigger should have done it)
      await supabase.from("subscriptions").insert({ user_id: user.id, tier: "free" });
      setTierState("free");
      setMessagesUsed(0);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => { refresh(); }, [refresh]);

  // Realtime: refresh when our row changes (e.g. after sending a message)
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`sub:${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "subscriptions", filter: `user_id=eq.${user.id}` },
        (payload) => {
          const row = payload.new as { tier: Tier; messages_used: number; period_start: string } | undefined;
          if (!row) return;
          const periodStart = new Date(row.period_start);
          const now = new Date();
          const sameMonth =
            periodStart.getUTCFullYear() === now.getUTCFullYear() &&
            periodStart.getUTCMonth() === now.getUTCMonth();
          setTierState(row.tier);
          setMessagesUsed(sameMonth ? row.messages_used : 0);
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user]);

  const setTier = useCallback(async (t: Tier) => {
    if (!user) return;
    const { error } = await supabase
      .from("subscriptions")
      .update({ tier: t })
      .eq("user_id", user.id);
    if (!error) setTierState(t);
  }, [user]);

  const limit = PLANS[tier].limit;
  const remaining = Math.max(0, limit - messagesUsed);
  const pct = Math.min(100, Math.round((messagesUsed / limit) * 100));

  return (
    <Ctx.Provider value={{ tier, messagesUsed, limit, remaining, pct, loading, refresh, setTier }}>
      {children}
    </Ctx.Provider>
  );
};

export const useSubscription = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSubscription must be used inside SubscriptionProvider");
  return v;
};
