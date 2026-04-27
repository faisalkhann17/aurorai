import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { Menu, Sparkles, Loader2, Atom, MapPinned, Code2, FileText, Lightbulb, PenLine } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import ChatSidebar, { ChatSummary } from "@/components/chat/ChatSidebar";
import MessageBubble from "@/components/chat/MessageBubble";
import SuggestionCard from "@/components/chat/SuggestionCard";
import Composer from "@/components/chat/Composer";
import { Attachment, splitAttachments, uploadAttachment } from "@/lib/attachments";
import { useSubscription } from "@/hooks/useSubscription";
import UpgradeDialog from "@/components/subscription/UpgradeDialog";

interface RawMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at?: string;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at?: string;
  attachments?: Attachment[];
}

const SUGGESTIONS = [
  { icon: Atom, title: "Explain a concept", prompt: "Explain quantum entanglement in simple terms", accent: "hsl(252 95% 60% / 0.22)" },
  { icon: MapPinned, title: "Plan a trip", prompt: "Plan a 3-day itinerary in Lisbon", accent: "hsl(285 95% 60% / 0.22)" },
  { icon: Code2, title: "Debug my code", prompt: "Help me debug a TypeScript generic that won't infer", accent: "hsl(220 95% 65% / 0.22)" },
  { icon: FileText, title: "Summarize", prompt: "Summarize this article in 5 bullet points: ", accent: "hsl(190 95% 60% / 0.22)" },
  { icon: Lightbulb, title: "Brainstorm", prompt: "Brainstorm 10 startup ideas in climate tech", accent: "hsl(45 95% 60% / 0.22)" },
  { icon: PenLine, title: "Write something", prompt: "Write a haiku about morning coffee", accent: "hsl(330 90% 65% / 0.22)" },
];

const hydrate = (raw: RawMessage): Message => {
  const { text, attachments } = splitAttachments(raw.content);
  return { ...raw, content: text, attachments };
};

const Chat = () => {
  const { user, session } = useAuth();
  const { remaining, refresh: refreshSub } = useSubscription();
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingChat, setLoadingChat] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<Attachment[]>([]);
  const [uploadingNames, setUploadingNames] = useState<string[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  const firstName = useMemo(() => {
    const dn = (user?.user_metadata?.display_name as string) || user?.email?.split("@")[0] || "";
    return dn.split(" ")[0] || "there";
  }, [user]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("chats")
      .select("id,title,updated_at")
      .order("updated_at", { ascending: false })
      .then(({ data, error }) => {
        if (error) return;
        setChats(data || []);
        if (data && data.length > 0 && !activeId) setActiveId(data[0].id);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    if (!activeId) { setMessages([]); return; }
    setLoadingChat(true);
    supabase
      .from("messages")
      .select("id,role,content,created_at")
      .eq("chat_id", activeId)
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        const rows = (data as RawMessage[]) || [];
        setMessages(rows.map(hydrate));
        setLoadingChat(false);
      });
  }, [activeId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, sending]);

  const newChat = useCallback(async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from("chats")
      .insert({ user_id: user.id, title: "New chat" })
      .select("id,title,updated_at")
      .single();
    if (error) { toast.error("Couldn't create chat"); return; }
    setChats((c) => [data!, ...c]);
    setActiveId(data!.id);
    setMessages([]);
    setPendingAttachments([]);
    setSidebarOpen(false);
  }, [user]);

  const deleteChat = useCallback(async (id: string) => {
    const prev = chats;
    setChats((c) => c.filter((x) => x.id !== id));
    if (activeId === id) {
      const next = prev.find((c) => c.id !== id);
      setActiveId(next?.id ?? null);
    }
    const { error } = await supabase.from("chats").delete().eq("id", id);
    if (error) { toast.error("Couldn't delete"); setChats(prev); }
  }, [chats, activeId]);

  const handlePickFiles = useCallback(async (files: File[]) => {
    if (!user) return;
    const names = files.map((f) => f.name);
    setUploadingNames((n) => [...n, ...names]);
    for (const file of files) {
      try {
        const att = await uploadAttachment(file, user.id);
        if (file.type.startsWith("image/")) att.previewUrl = URL.createObjectURL(file);
        setPendingAttachments((a) => [...a, att]);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : `Failed to upload ${file.name}`);
      } finally {
        setUploadingNames((n) => {
          const i = n.indexOf(file.name);
          if (i === -1) return n;
          return [...n.slice(0, i), ...n.slice(i + 1)];
        });
      }
    }
  }, [user]);

  const removeAttachment = (path: string) => {
    setPendingAttachments((a) => a.filter((x) => x.path !== path));
    supabase.storage.from("chat-attachments").remove([path]);
  };

  const sendMessage = async (text: string, attachments: Attachment[]) => {
    if ((!text && attachments.length === 0) || sending || !user || !session) return;
    if (remaining <= 0) {
      setUpgradeOpen(true);
      toast.error("You've reached your monthly message limit. Upgrade to keep chatting.");
      return;
    }

    let chatId = activeId;
    if (!chatId) {
      const { data, error } = await supabase
        .from("chats")
        .insert({ user_id: user.id, title: "New chat" })
        .select("id,title,updated_at")
        .single();
      if (error || !data) { toast.error("Couldn't start chat"); return; }
      setChats((c) => [data, ...c]);
      chatId = data.id;
      setActiveId(chatId);
    }

    const userMsg: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: text,
      created_at: new Date().toISOString(),
      attachments,
    };
    setMessages((m) => [...m, userMsg]);
    setSending(true);

    const assistantId = crypto.randomUUID();
    setMessages((m) => [...m, { id: assistantId, role: "assistant", content: "", created_at: new Date().toISOString() }]);

    try {
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat`;
      const resp = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          chatId,
          message: text,
          attachments: attachments.map(({ path, name, mime, size }) => ({ path, name, mime, size })),
        }),
      });

      if (!resp.ok || !resp.body) {
        const j = await resp.json().catch(() => ({}));
        if (resp.status === 429) toast.error("Rate limit reached. Try again shortly.");
        else if (resp.status === 402) toast.error("AI credits exhausted. Top up in Settings → Workspace → Usage.");
        else if (resp.status === 403 && j.error === "limit_reached") {
          toast.error("You've reached your monthly message limit. Upgrade to keep chatting.");
          setUpgradeOpen(true);
          await refreshSub();
        }
        else toast.error(j.error || "Something went wrong");
        setMessages((m) => m.filter((x) => x.id !== assistantId));
        setSending(false);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let acc = "";
      let done = false;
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
              setMessages((m) => m.map((x) => x.id === assistantId ? { ...x, content: acc } : x));
            }
          } catch { buf = line + "\n" + buf; break; }
        }
      }

      supabase
        .from("chats")
        .select("id,title,updated_at")
        .order("updated_at", { ascending: false })
        .then(({ data }) => data && setChats(data));
      refreshSub();
    } catch (e) {
      console.error(e);
      toast.error("Network error");
      setMessages((m) => m.filter((x) => x.id !== assistantId));
    } finally {
      setSending(false);
    }
  };

  const send = () => {
    const text = input.trim();
    if (!text && pendingAttachments.length === 0) return;
    const attachments = pendingAttachments;
    setInput("");
    setPendingAttachments([]);
    sendMessage(text, attachments);
  };

  const regenerate = () => {
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    if (!lastUser) return;
    setMessages((m) => {
      const idx = m.map((x) => x.id).lastIndexOf(lastUser.id);
      return m.slice(0, idx + 1);
    });
    sendMessage(lastUser.content, lastUser.attachments ?? []);
  };

  const activeTitle = chats.find((c) => c.id === activeId)?.title;

  return (
    <div className="flex h-screen w-full overflow-hidden">
      <ChatSidebar
        chats={chats}
        activeId={activeId}
        onSelect={(id) => { setActiveId(id); setSidebarOpen(false); }}
        onNew={newChat}
        onDelete={deleteChat}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="relative flex flex-1 flex-col">
        <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute -top-40 left-1/3 h-[500px] w-[500px] rounded-full bg-primary/10 blur-3xl" />
          <div className="absolute bottom-0 right-1/4 h-[400px] w-[400px] rounded-full bg-accent/10 blur-3xl" />
        </div>

        <header className="flex items-center justify-between border-b border-border/40 px-4 py-3 backdrop-blur-xl md:px-6">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-md p-2 text-muted-foreground hover:bg-muted md:hidden press"
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate font-sans text-lg font-semibold">{activeTitle || "Aurora"}</h1>
          </div>
          <ThemeToggle />
        </header>

        <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-thin">
          <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8 md:px-6">
            {loadingChat ? (
              <div className="flex justify-center py-20">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : messages.length === 0 ? (
              <div className="mt-10 flex flex-col items-center text-center animate-fade-in">
                <div className="halo mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-primary shadow-glow">
                  <Sparkles className="h-7 w-7 text-primary-foreground" />
                </div>
                <h2 className="font-serif text-4xl tracking-tight md:text-5xl">
                  Hi <span className="text-aurora-gradient">{firstName}</span>,
                </h2>
                <h3 className="mt-1 font-serif text-2xl text-muted-foreground md:text-3xl">
                  what would you like to explore today?
                </h3>
                <p className="mt-3 max-w-md text-sm text-muted-foreground">
                  Pick a starter below, attach an image, or just start typing — Aurora remembers your conversation.
                </p>
                <div className="mt-10 grid w-full max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
                  {SUGGESTIONS.map((s) => (
                    <SuggestionCard
                      key={s.title}
                      icon={s.icon}
                      title={s.title}
                      prompt={s.prompt}
                      accent={s.accent}
                      onSelect={(p) => setInput(p)}
                    />
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, i) => {
                const isLastAssistant = i === messages.length - 1 && m.role === "assistant";
                return (
                  <MessageBubble
                    key={m.id}
                    role={m.role}
                    content={m.content}
                    timestamp={m.created_at}
                    streaming={sending && isLastAssistant}
                    onRegenerate={isLastAssistant && !sending ? regenerate : undefined}
                    attachments={m.attachments}
                  />
                );
              })
            )}
          </div>
        </div>

        <div className="border-t border-border/40 bg-background/40 px-4 py-4 backdrop-blur-xl md:px-6">
          <Composer
            value={input}
            onChange={setInput}
            onSend={send}
            sending={sending}
            attachments={pendingAttachments}
            uploadingNames={uploadingNames}
            onPickFiles={handlePickFiles}
            onRemoveAttachment={removeAttachment}
          />
        </div>
      </main>
      <UpgradeDialog open={upgradeOpen} onOpenChange={setUpgradeOpen} />
    </div>
  );
};

export default Chat;
