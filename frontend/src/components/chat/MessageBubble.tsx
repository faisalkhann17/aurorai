import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { Sparkles, Copy, Check, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { dataUri, findDoodle } from "@/lib/doodles";
import { useAuth } from "@/hooks/useAuth";
import { Attachment } from "@/lib/attachments";
import AttachmentChip from "./AttachmentChip";

interface Props {
  role: "user" | "assistant";
  content: string;
  timestamp?: string;
  streaming?: boolean;
  onRegenerate?: () => void;
  attachments?: Attachment[];
}

const formatTime = (iso?: string) => {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch { return ""; }
};

const MessageBubble = ({ role, content, timestamp, streaming, onRegenerate, attachments = [] }: Props) => {
  const isUser = role === "user";
  const [copied, setCopied] = useState(false);
  const { user } = useAuth();
  const doodle = findDoodle(user?.user_metadata?.avatar_url as string | undefined);
  const initial = ((user?.user_metadata?.display_name as string) || user?.email || "?").slice(0, 1).toUpperCase();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopied(false), 1500);
    } catch { toast.error("Couldn't copy"); }
  };

  const images = attachments.filter((a) => a.mime.startsWith("image/"));
  const others = attachments.filter((a) => !a.mime.startsWith("image/"));

  return (
    <div className={cn("group flex w-full gap-3 animate-fade-in", isUser ? "justify-end" : "justify-start")}>
      {!isUser && (
        <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-primary shadow-glow">
          <Sparkles className="h-4 w-4 text-primary-foreground" />
        </div>
      )}
      <div className={cn("flex max-w-[85%] flex-col md:max-w-[75%]", isUser ? "items-end" : "items-start")}>
        {/* Attachments above bubble */}
        {attachments.length > 0 && (
          <div className={cn("mb-1.5 flex max-w-full flex-wrap gap-1.5", isUser ? "justify-end" : "justify-start")}>
            {images.map((a) => (
              <AttachmentChip key={a.path} attachment={a} variant="bubble" />
            ))}
            {others.map((a) => (
              <AttachmentChip key={a.path} attachment={a} />
            ))}
          </div>
        )}

        {(content || !isUser) && (
          <div
            className={cn(
              "rounded-2xl px-4 py-3 text-[15px] leading-relaxed transition-shadow duration-300",
              isUser
                ? "rounded-br-md bg-gradient-primary text-primary-foreground shadow-glow"
                : "rounded-bl-md glass text-foreground"
            )}
          >
            {isUser ? (
              <p className="whitespace-pre-wrap">{content}</p>
            ) : (
              <div className="prose prose-sm dark:prose-invert max-w-none prose-p:my-2 prose-pre:bg-background/60 prose-pre:border prose-pre:border-border prose-code:text-primary">
                <ReactMarkdown>{content || "…"}</ReactMarkdown>
                {streaming && (
                  <span className="ml-1 inline-flex items-center gap-0.5 align-middle">
                    <span className="h-1.5 w-1.5 animate-blink rounded-full bg-primary" />
                    <span className="h-1.5 w-1.5 animate-blink rounded-full bg-primary [animation-delay:200ms]" />
                    <span className="h-1.5 w-1.5 animate-blink rounded-full bg-primary [animation-delay:400ms]" />
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        <div className={cn(
          "mt-1 flex items-center gap-2 text-[10px] text-muted-foreground",
          isUser ? "flex-row-reverse" : "flex-row"
        )}>
          {timestamp && <span>{formatTime(timestamp)}</span>}
          {!isUser && !streaming && content && (
            <div className="flex items-center gap-1 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
              <button
                onClick={copy}
                className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-muted hover:text-foreground press"
                aria-label="Copy message"
                title="Copy"
              >
                {copied ? <Check className="h-3 w-3 text-primary" /> : <Copy className="h-3 w-3" />}
              </button>
              {onRegenerate && (
                <button
                  onClick={onRegenerate}
                  className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-muted hover:text-foreground press"
                  aria-label="Regenerate response"
                  title="Regenerate"
                >
                  <RefreshCw className="h-3 w-3" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      {isUser && (
        <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-primary text-xs font-semibold text-primary-foreground">
          {doodle ? <img src={dataUri(doodle.svg)} alt="You" className="h-full w-full" /> : initial}
        </div>
      )}
    </div>
  );
};

export default MessageBubble;
