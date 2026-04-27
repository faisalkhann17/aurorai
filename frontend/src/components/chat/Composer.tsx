import { useRef, useEffect } from "react";
import { Paperclip, Mic, Loader2, ArrowUp } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Attachment, ACCEPT, MAX_FILES } from "@/lib/attachments";
import AttachmentChip from "./AttachmentChip";

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  sending: boolean;
  attachments: Attachment[];
  uploadingNames: string[];
  onPickFiles: (files: File[]) => void;
  onRemoveAttachment: (path: string) => void;
}

const Composer = ({
  value, onChange, onSend, sending,
  attachments, uploadingNames, onPickFiles, onRemoveAttachment,
}: Props) => {
  const taRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = Math.min(el.scrollHeight, 200) + "px";
  }, [value]);

  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSend();
    }
  };

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const total = attachments.length + uploadingNames.length + files.length;
    if (total > MAX_FILES) {
      toast.error(`You can attach up to ${MAX_FILES} files per message`);
      return;
    }
    onPickFiles(Array.from(files));
  };

  const onPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const files = Array.from(e.clipboardData.files || []);
    if (files.length > 0) {
      e.preventDefault();
      handleFiles(e.clipboardData.files);
    }
  };

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    handleFiles(e.dataTransfer.files);
  };

  const canSend = (!!value.trim() || attachments.length > 0) && !sending && uploadingNames.length === 0;
  const hasAttachments = attachments.length > 0 || uploadingNames.length > 0;

  return (
    <div className="mx-auto w-full max-w-3xl">
      <input
        ref={fileRef}
        type="file"
        accept={ACCEPT}
        multiple
        className="hidden"
        onChange={(e) => { handleFiles(e.target.files); e.target.value = ""; }}
      />
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={onDrop}
        className={cn(
          "composer-focus group flex flex-col gap-2 rounded-3xl border border-border/60 bg-card/60 p-2 backdrop-blur-xl shadow-soft transition-all duration-300"
        )}
      >
        {hasAttachments && (
          <div className="flex flex-wrap gap-1.5 px-2 pt-1">
            {attachments.map((a) => (
              <AttachmentChip
                key={a.path}
                attachment={a}
                onRemove={() => onRemoveAttachment(a.path)}
              />
            ))}
            {uploadingNames.map((n) => (
              <AttachmentChip
                key={`up-${n}`}
                attachment={{ path: n, name: n, mime: "", size: 0 }}
                uploading
              />
            ))}
          </div>
        )}

        <div className="flex items-end gap-1 pr-1">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground press"
            aria-label="Attach file"
            title="Attach file (image, PDF, text)"
          >
            <Paperclip className="h-4 w-4" />
          </button>

          <Textarea
            ref={taRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={onKey}
            onPaste={onPaste}
            placeholder="Ask anything…"
            rows={1}
            className="max-h-[200px] min-h-[36px] flex-1 resize-none border-0 bg-transparent px-2 py-2 text-[15px] leading-6 placeholder:text-muted-foreground/70 focus-visible:ring-0"
          />

          <button
            type="button"
            onClick={() => toast("Voice input coming soon 🎙️")}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground press"
            aria-label="Voice input"
            title="Voice input"
          >
            <Mic className="h-4 w-4" />
          </button>

          <Button
            onClick={onSend}
            disabled={!canSend}
            size="icon"
            className={cn(
              "h-9 w-9 shrink-0 rounded-full bg-gradient-primary text-primary-foreground shadow-glow transition-all duration-300 press",
              !canSend && "opacity-40 shadow-none"
            )}
            aria-label="Send message"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
          </Button>
        </div>
      </div>
      <p className="mt-2 text-center text-[10px] text-muted-foreground">
        Attach images or PDFs · <kbd className="rounded border border-border/60 px-1 py-0.5 text-[9px]">Enter</kbd> to send · <kbd className="rounded border border-border/60 px-1 py-0.5 text-[9px]">Shift+Enter</kbd> new line
      </p>
    </div>
  );
};

export default Composer;
