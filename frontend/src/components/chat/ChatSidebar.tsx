import { useMemo, useState } from "react";
import { Plus, MessageSquare, LogOut, Sparkles, Trash2, X, Settings as SettingsIcon, Search, BarChart3 } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { useSubscription } from "@/hooks/useSubscription";
import { dataUri, findDoodle } from "@/lib/doodles";
import UsageBar from "@/components/subscription/UsageBar";
import UpgradeDialog from "@/components/subscription/UpgradeDialog";
import { PLANS } from "@/lib/plans";

export interface ChatSummary {
  id: string;
  title: string;
  updated_at: string;
}

interface Props {
  chats: ChatSummary[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  open: boolean;
  onClose: () => void;
}

const groupChats = (chats: ChatSummary[]) => {
  const today: ChatSummary[] = [];
  const week: ChatSummary[] = [];
  const older: ChatSummary[] = [];
  const now = Date.now();
  for (const c of chats) {
    const t = new Date(c.updated_at).getTime();
    const diff = (now - t) / (1000 * 60 * 60 * 24);
    if (diff < 1) today.push(c);
    else if (diff < 7) week.push(c);
    else older.push(c);
  }
  return { today, week, older };
};

const ChatSidebar = ({ chats, activeId, onSelect, onNew, onDelete, open, onClose }: Props) => {
  const { user, signOut } = useAuth();
  const { tier } = useSubscription();
  const [query, setQuery] = useState("");
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const displayName = (user?.user_metadata?.display_name as string) || user?.email?.split("@")[0] || "";
  const initial = (displayName || "?").slice(0, 1).toUpperCase();
  const doodle = findDoodle(user?.user_metadata?.avatar_url as string | undefined);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter((c) => c.title.toLowerCase().includes(q));
  }, [chats, query]);

  const { today, week, older } = useMemo(() => groupChats(filtered), [filtered]);

  const Section = ({ label, items }: { label: string; items: ChatSummary[] }) => {
    if (items.length === 0) return null;
    return (
      <div className="mb-3">
        <p className="px-3 pb-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground/80">{label}</p>
        <ul className="space-y-0.5">
          {items.map((c) => (
            <li key={c.id}>
              <div
                className={cn(
                  "group/item relative flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm transition-all duration-200",
                  activeId === c.id
                    ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
                    : "text-sidebar-foreground hover:bg-sidebar-accent/50"
                )}
              >
                {activeId === c.id && (
                  <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r-full bg-gradient-primary" />
                )}
                <button onClick={() => onSelect(c.id)} className="flex flex-1 items-center gap-2 truncate text-left">
                  <MessageSquare className={cn("h-3.5 w-3.5 shrink-0", activeId === c.id ? "text-primary" : "opacity-60")} />
                  <span className="truncate">{c.title}</span>
                </button>
                <button
                  onClick={() => onDelete(c.id)}
                  className="opacity-0 transition group-hover/item:opacity-100 hover:scale-110"
                  aria-label="Delete chat"
                >
                  <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    );
  };

  return (
    <>
      {/* Mobile backdrop */}
      <div
        onClick={onClose}
        className={cn(
          "fixed inset-0 z-30 bg-background/60 backdrop-blur-sm md:hidden",
          open ? "block" : "hidden"
        )}
      />
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-border/40 transition-transform md:static md:translate-x-0",
          "bg-sidebar/70 backdrop-blur-2xl",
          open ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-2 font-serif text-lg">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-primary shadow-glow">
              <Sparkles className="h-3.5 w-3.5 text-primary-foreground" />
            </div>
            Aurora
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-muted-foreground hover:bg-muted md:hidden" aria-label="Close sidebar">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* New chat */}
        <div className="space-y-1.5 px-3">
          <Button onClick={onNew} className="w-full justify-start gap-2 rounded-xl bg-gradient-primary text-primary-foreground shadow-glow press">
            <Plus className="h-4 w-4" /> New chat
          </Button>
          <Link
            to="/analytics"
            className="flex w-full items-center gap-2 rounded-xl border border-border/40 bg-background/40 px-3 py-2 text-sm text-sidebar-foreground transition hover:border-primary/40 hover:bg-sidebar-accent/60"
          >
            <BarChart3 className="h-4 w-4 text-primary" /> Analytics
          </Link>
        </div>

        {/* Search */}
        <div className="relative mt-3 px-3">
          <Search className="pointer-events-none absolute left-5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search chats…"
            className="h-9 rounded-xl border-border/40 bg-background/40 pl-8 text-sm placeholder:text-muted-foreground/60 focus-visible:ring-1 focus-visible:ring-primary/40"
          />
        </div>

        {/* Chats list */}
        <div className="mt-3 flex-1 overflow-y-auto scrollbar-thin px-2 pb-2">
          {filtered.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-muted-foreground">
              {query ? "No matches found." : "No chats yet — start one above."}
            </p>
          ) : (
            <>
              <Section label="Today" items={today} />
              <Section label="Previous 7 days" items={week} />
              <Section label="Older" items={older} />
            </>
          )}
        </div>

        {/* Usage */}
        <div className="px-3 pb-2">
          <UsageBar onUpgrade={() => setUpgradeOpen(true)} compact />
        </div>

        {/* Footer / profile */}
        <div className="border-t border-border/40 p-3">
          <div className="flex items-center gap-1">
            <Link to="/settings" className="flex flex-1 items-center gap-3 rounded-xl p-1.5 transition hover:bg-sidebar-accent/60">
              <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-gradient-primary text-sm font-semibold text-primary-foreground ring-2 ring-primary/20">
                {doodle ? <img src={dataUri(doodle.svg)} alt="Avatar" className="h-full w-full" /> : initial}
              </div>
              <div className="min-w-0 flex-1 text-left">
                <p className="truncate text-sm font-medium">{displayName}</p>
                <p className="truncate text-xs text-muted-foreground">{PLANS[tier].name} plan</p>
              </div>
            </Link>
            <Link to="/settings" className="rounded-lg p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground" aria-label="Settings">
              <SettingsIcon className="h-4 w-4" />
            </Link>
            <button onClick={signOut} className="rounded-lg p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground" aria-label="Sign out">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>
      <UpgradeDialog open={upgradeOpen} onOpenChange={setUpgradeOpen} />
    </>
  );
};

export default ChatSidebar;
