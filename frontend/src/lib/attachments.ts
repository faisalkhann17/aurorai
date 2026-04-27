import { supabase } from "@/integrations/supabase/client";

export interface Attachment {
  path: string;
  name: string;
  mime: string;
  size: number;
  // local-only preview while the message is rendering
  previewUrl?: string;
}

export const ATTACHMENT_DELIM = "\n\n[[ATTACHMENTS]]";

export const splitAttachments = (raw: string): { text: string; attachments: Attachment[] } => {
  const idx = raw.indexOf(ATTACHMENT_DELIM);
  if (idx === -1) return { text: raw, attachments: [] };
  try {
    const meta = JSON.parse(raw.slice(idx + ATTACHMENT_DELIM.length)) as Attachment[];
    return { text: raw.slice(0, idx), attachments: meta };
  } catch {
    return { text: raw, attachments: [] };
  }
};

export const MAX_FILES = 5;
export const MAX_SIZE = 20 * 1024 * 1024;
export const ACCEPT = "image/png,image/jpeg,image/webp,image/gif,application/pdf,text/plain,text/csv,text/markdown,application/json";

export const uploadAttachment = async (file: File, userId: string): Promise<Attachment> => {
  if (file.size > MAX_SIZE) throw new Error(`${file.name} is over 20MB`);
  const ext = file.name.split(".").pop()?.toLowerCase() || "bin";
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from("chat-attachments")
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return { path, name: file.name, mime: file.type, size: file.size };
};

export const getSignedUrl = async (path: string): Promise<string | null> => {
  const { data } = await supabase.storage
    .from("chat-attachments")
    .createSignedUrl(path, 60 * 60);
  return data?.signedUrl ?? null;
};
