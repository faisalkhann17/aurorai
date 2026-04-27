import { useEffect, useState } from "react";
import { File as FileIcon, X, Loader2 } from "lucide-react";
import { Attachment, getSignedUrl } from "@/lib/attachments";
import { cn } from "@/lib/utils";

interface Props {
  attachment: Attachment;
  onRemove?: () => void;
  uploading?: boolean;
  variant?: "composer" | "bubble";
}

const AttachmentChip = ({ attachment, onRemove, uploading, variant = "composer" }: Props) => {
  const isImage = attachment.mime.startsWith("image/");
  const [url, setUrl] = useState<string | null>(attachment.previewUrl ?? null);

  useEffect(() => {
    if (attachment.previewUrl || !isImage) return;
    let cancelled = false;
    getSignedUrl(attachment.path).then((u) => { if (!cancelled) setUrl(u); });
    return () => { cancelled = true; };
  }, [attachment.path, attachment.previewUrl, isImage]);

  if (isImage && variant === "bubble") {
    return (
      <a href={url ?? "#"} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl ring-1 ring-border/40">
        {url ? (
          <img src={url} alt={attachment.name} className="max-h-72 w-auto object-cover" />
        ) : (
          <div className="flex h-32 w-48 items-center justify-center bg-muted"><Loader2 className="h-4 w-4 animate-spin opacity-60" /></div>
        )}
      </a>
    );
  }

  return (
    <div className={cn(
      "group/chip relative flex items-center gap-2 rounded-xl border border-border/50 bg-card/60 px-2 py-1.5 text-xs backdrop-blur-md",
      variant === "composer" && "max-w-[180px]"
    )}>
      {isImage && url ? (
        <img src={url} alt="" className="h-8 w-8 shrink-0 rounded-md object-cover" />
      ) : (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
          <FileIcon className="h-3.5 w-3.5" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-foreground">{attachment.name}</p>
        <p className="truncate text-[10px] text-muted-foreground">
          {uploading ? "Uploading…" : `${(attachment.size / 1024).toFixed(0)} KB`}
        </p>
      </div>
      {uploading && <Loader2 className="h-3 w-3 shrink-0 animate-spin text-muted-foreground" />}
      {onRemove && !uploading && (
        <button
          onClick={onRemove}
          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-background/80 text-muted-foreground opacity-0 transition group-hover/chip:opacity-100 hover:bg-destructive hover:text-destructive-foreground"
          aria-label="Remove attachment"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );
};

export default AttachmentChip;
