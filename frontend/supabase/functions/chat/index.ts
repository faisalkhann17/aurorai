import { corsHeaders } from "https://esm.sh/@supabase/supabase-js@2.95.0/cors";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.95.0";

interface Attachment {
  path: string;          // storage path inside chat-attachments
  name: string;
  mime: string;
  size: number;
}

interface ChatRequest {
  chatId: string;
  message: string;
  attachments?: Attachment[];
}

const ATTACHMENT_DELIM = "\n\n[[ATTACHMENTS]]";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing auth" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: userErr } = await supabase.auth.getUser();
    if (userErr || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = (await req.json()) as ChatRequest;
    const attachments = (body.attachments ?? []).slice(0, 5);
    if (!body.chatId || (body.message.length === 0 && attachments.length === 0) || body.message.length > 4000) {
      return new Response(JSON.stringify({ error: "Invalid input" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: chat, error: chatErr } = await supabase
      .from("chats").select("id,title").eq("id", body.chatId).single();
    if (chatErr || !chat) {
      return new Response(JSON.stringify({ error: "Chat not found" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Enforce subscription message limit (atomic increment + monthly reset)
    const { data: usage, error: usageErr } = await supabase
      .rpc("increment_message_usage", { _user_id: user.id });
    if (usageErr) {
      console.error("usage rpc error", usageErr);
      return new Response(JSON.stringify({ error: "Could not check usage" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const usageRow = Array.isArray(usage) ? usage[0] : usage;
    if (usageRow?.limit_reached) {
      return new Response(JSON.stringify({ error: "limit_reached", tier: usageRow.tier }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Persist user message (with attachment metadata appended for later rendering)
    let storedContent = body.message;
    if (attachments.length > 0) {
      storedContent += ATTACHMENT_DELIM + JSON.stringify(attachments);
    }
    await supabase.from("messages").insert({
      chat_id: body.chatId, user_id: user.id, role: "user", content: storedContent,
    });

    // Build context from history (strip attachment metadata from prior turns for brevity)
    const { data: history } = await supabase
      .from("messages")
      .select("role,content")
      .eq("chat_id", body.chatId)
      .order("created_at", { ascending: true })
      .limit(30);

    const cleanedHistory = (history ?? []).map((m) => {
      const idx = m.content.indexOf(ATTACHMENT_DELIM);
      return { role: m.role, content: idx === -1 ? m.content : m.content.slice(0, idx) };
    });

    // For the LATEST user turn, attach images using multimodal content if any are images.
    // Generate signed URLs for the AI gateway to fetch.
    const images: { type: "image_url"; image_url: { url: string } }[] = [];
    const textNotes: string[] = [];
    for (const a of attachments) {
      if (a.mime.startsWith("image/")) {
        const { data: signed } = await supabase.storage
          .from("chat-attachments")
          .createSignedUrl(a.path, 60 * 10);
        if (signed?.signedUrl) {
          images.push({ type: "image_url", image_url: { url: signed.signedUrl } });
        }
      } else {
        textNotes.push(`- ${a.name} (${a.mime}, ${(a.size / 1024).toFixed(1)} KB)`);
      }
    }

    // Replace the last history entry (just inserted) with the multimodal version
    const messages: Array<Record<string, unknown>> = [
      { role: "system", content: "You are Aurora, a thoughtful, concise AI assistant. Use markdown when helpful. If the user shares images, look at them carefully and reference them naturally in your reply." },
      ...cleanedHistory.slice(0, -1).map((m) => ({ role: m.role, content: m.content })),
    ];

    const lastText = body.message + (textNotes.length ? `\n\nAttached files:\n${textNotes.join("\n")}` : "");
    if (images.length > 0) {
      messages.push({
        role: "user",
        content: [
          { type: "text", text: lastText || "Please look at the attached image(s)." },
          ...images,
        ],
      });
    } else {
      messages.push({ role: "user", content: lastText });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY missing");

    const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash", // multimodal-capable
        messages,
        stream: true,
      }),
    });

    if (!aiResp.ok) {
      if (aiResp.status === 429)
        return new Response(JSON.stringify({ error: "Rate limit reached. Please try again shortly." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      if (aiResp.status === 402)
        return new Response(JSON.stringify({ error: "AI credits exhausted. Add funds in Settings → Workspace → Usage." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      const t = await aiResp.text();
      console.error("AI error", aiResp.status, t);
      return new Response(JSON.stringify({ error: "AI gateway error" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let assistantText = "";
    const reader = aiResp.body!.getReader();
    const decoder = new TextDecoder();
    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        let buf = "";
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            const chunk = decoder.decode(value, { stream: true });
            controller.enqueue(encoder.encode(chunk));
            buf += chunk;
            let nl: number;
            while ((nl = buf.indexOf("\n")) !== -1) {
              let line = buf.slice(0, nl);
              buf = buf.slice(nl + 1);
              if (line.endsWith("\r")) line = line.slice(0, -1);
              if (!line.startsWith("data: ")) continue;
              const j = line.slice(6).trim();
              if (j === "[DONE]") continue;
              try {
                const parsed = JSON.parse(j);
                const c = parsed.choices?.[0]?.delta?.content;
                if (c) assistantText += c;
              } catch { /* partial */ }
            }
          }
        } catch (e) {
          console.error("stream err", e);
        } finally {
          controller.close();
          if (assistantText) {
            await supabase.from("messages").insert({
              chat_id: body.chatId, user_id: user.id, role: "assistant", content: assistantText,
            });
            if (chat.title === "New chat") {
              const title = (body.message || attachments[0]?.name || "Attachment").slice(0, 60).replace(/\s+/g, " ").trim();
              await supabase.from("chats").update({ title, updated_at: new Date().toISOString() }).eq("id", body.chatId);
            } else {
              await supabase.from("chats").update({ updated_at: new Date().toISOString() }).eq("id", body.chatId);
            }
          }
        }
      },
    });

    return new Response(stream, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("chat fn error", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
