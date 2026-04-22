import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { rateLimit } from "@/lib/security/rate-limit";
import {
  appendMessageSchema,
  createChatSchema,
  deleteChatSchema,
  formatZodError,
  getChatMessagesSchema,
  renameChatSchema,
  searchChatsSchema,
} from "@/lib/security/validators";
import type { Block, ChatMessage } from "@/lib/client-mocks";

export interface ChatSummary {
  id: string;
  title: string;
  updated_at: string;
  created_at: string;
  preview: string | null;
}

export interface StoredMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export const listChats = createServerFn({ method: "GET" })
  .middleware([
    requireSupabaseAuth,
    rateLimit({ key: "chat:list", limit: 30, windowMs: 60_000, dailyLimit: 500 }),
  ])
  .handler(async ({ context }) => {
    const { data: chats, error } = await context.supabase
      .from("chat_history")
      .select("id, title, updated_at, created_at")
      .eq("user_id", context.userId)
      .order("updated_at", { ascending: false })
      .limit(50);
    if (error) {
      console.error("[server-fn] DB error:", error.message);
      throw new Error("An unexpected error occurred. Please try again.");
    }
    if (!chats?.length) return [] as ChatSummary[];

    const ids = chats.map((c) => c.id);
    const { data: msgs } = await context.supabase
      .from("chat_messages")
      .select("chat_id, content, role, created_at")
      .in("chat_id", ids)
      .eq("role", "user")
      .order("created_at", { ascending: false });
    const previewMap = new Map<string, string>();
    for (const m of msgs ?? []) {
      if (!previewMap.has(m.chat_id as string)) {
        previewMap.set(m.chat_id as string, (m.content as string).slice(0, 120));
      }
    }
    return chats.map((c) => ({
      ...c,
      preview: previewMap.get(c.id) ?? null,
    })) as ChatSummary[];
  });

export const searchChats = createServerFn({ method: "POST" })
  .middleware([
    requireSupabaseAuth,
    rateLimit({ key: "chat:search", limit: 30, windowMs: 60_000, dailyLimit: 300 }),
  ])
  .inputValidator((data) => {
    const parsed = searchChatsSchema.safeParse(data);
    if (!parsed.success) throw new Error(formatZodError(parsed.error));
    return parsed.data;
  })
  .handler(async ({ data, context }) => {
    const q = data.q.trim();
    if (!q) return [] as ChatSummary[];
    const like = `%${q.replace(/[%_]/g, "\\$&")}%`;

    const [{ data: byTitle }, { data: byMsg }] = await Promise.all([
      context.supabase
        .from("chat_history")
        .select("id, title, updated_at, created_at")
        .eq("user_id", context.userId)
        .ilike("title", like)
        .order("updated_at", { ascending: false })
        .limit(50),
      context.supabase
        .from("chat_messages")
        .select(
          "chat_id, content, created_at, chat_history!inner(id, title, updated_at, created_at, user_id)",
        )
        .eq("user_id", context.userId)
        .ilike("content", like)
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

    const map = new Map<string, ChatSummary>();
    for (const c of byTitle ?? []) {
      map.set(c.id, { ...c, preview: null } as ChatSummary);
    }
    for (const m of byMsg ?? []) {
      const h = (
        m as { chat_history: { id: string; title: string; updated_at: string; created_at: string } }
      ).chat_history;
      if (!h) continue;
      if (!map.has(h.id)) {
        map.set(h.id, {
          id: h.id,
          title: h.title,
          updated_at: h.updated_at,
          created_at: h.created_at,
          preview: (m.content as string).slice(0, 140),
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1));
  });

export const getChatMessages = createServerFn({ method: "POST" })
  .middleware([
    requireSupabaseAuth,
    rateLimit({ key: "chat:messages", limit: 60, windowMs: 60_000, dailyLimit: 1_000 }),
  ])
  .inputValidator((data) => {
    const parsed = getChatMessagesSchema.safeParse(data);
    if (!parsed.success) throw new Error(formatZodError(parsed.error));
    return parsed.data;
  })
  .handler(async ({ data, context }) => {
    const { data: chat } = await context.supabase
      .from("chat_history")
      .select("id, title")
      .eq("id", data.chatId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!chat) throw new Error("Chat not found");

    const { data: rows, error } = await context.supabase
      .from("chat_messages")
      .select("id, role, content, metadata, created_at")
      .eq("chat_id", data.chatId)
      .order("created_at", { ascending: true });
    if (error) {
      console.error("[server-fn] DB error:", error.message);
      throw new Error("An unexpected error occurred. Please try again.");
    }

    const messages: ChatMessage[] = (rows ?? []).map((r) => {
      if (r.role === "user") {
        const meta =
          (r.metadata as { attachments?: { name: string; kind: "image" | "pdf" }[] } | null) ??
          null;
        return {
          id: r.id as string,
          role: "user" as const,
          text: r.content as string,
          attachments: meta?.attachments,
        };
      }
      const meta = (r.metadata as { blocks?: Block[] } | null) ?? null;
      const blocks: Block[] = meta?.blocks ?? [{ kind: "markdown", text: r.content as string }];
      return { id: r.id as string, role: "assistant" as const, blocks };
    });
    return { chat: { id: chat.id as string, title: chat.title as string }, messages };
  });

export const createChat = createServerFn({ method: "POST" })
  .middleware([
    requireSupabaseAuth,
    rateLimit({ key: "chat:create", limit: 20, windowMs: 60_000, dailyLimit: 100 }),
  ])
  .inputValidator((data) => {
    const parsed = createChatSchema.safeParse(data);
    if (!parsed.success) throw new Error(formatZodError(parsed.error));
    return parsed.data;
  })
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("chat_history")
      .insert({ user_id: context.userId, title: data.title?.slice(0, 80) || "New chat" })
      .select("id, title, created_at, updated_at")
      .single();
    if (error) {
      console.error("[server-fn] DB error:", error.message);
      throw new Error("An unexpected error occurred. Please try again.");
    }
    return row as { id: string; title: string; created_at: string; updated_at: string };
  });

export const appendMessage = createServerFn({ method: "POST" })
  .middleware([
    requireSupabaseAuth,
    rateLimit({ key: "chat:append", limit: 60, windowMs: 60_000, dailyLimit: 1_000 }),
  ])
  .inputValidator((data) => {
    const parsed = appendMessageSchema.safeParse(data);
    if (!parsed.success) throw new Error(formatZodError(parsed.error));
    return parsed.data;
  })
  .handler(async ({ data, context }) => {
    const { data: chat } = await context.supabase
      .from("chat_history")
      .select("id")
      .eq("id", data.chatId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!chat) throw new Error("Chat not found");

    const { data: row, error } = await context.supabase
      .from("chat_messages")
      .insert({
        chat_id: data.chatId,
        user_id: context.userId,
        role: data.role,
        content: data.content,
        metadata: (data.metadata ?? null) as never,
      })
      .select("id, created_at")
      .single();
    if (error) {
      console.error("[server-fn] DB error:", error.message);
      throw new Error("An unexpected error occurred. Please try again.");
    }

    await context.supabase
      .from("chat_history")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", data.chatId)
      .eq("user_id", context.userId);

    return row as { id: string; created_at: string };
  });

export const renameChat = createServerFn({ method: "POST" })
  .middleware([
    requireSupabaseAuth,
    rateLimit({ key: "chat:rename", limit: 20, windowMs: 60_000, dailyLimit: 100 }),
  ])
  .inputValidator((data) => {
    const parsed = renameChatSchema.safeParse(data);
    if (!parsed.success) throw new Error(formatZodError(parsed.error));
    return parsed.data;
  })
  .handler(async ({ data, context }) => {
    const title = data.title.trim().slice(0, 80) || "New chat";
    const { error } = await context.supabase
      .from("chat_history")
      .update({ title })
      .eq("id", data.chatId)
      .eq("user_id", context.userId);
    if (error) {
      console.error("[server-fn] DB error:", error.message);
      throw new Error("An unexpected error occurred. Please try again.");
    }
    return { ok: true, title };
  });

export const deleteChat = createServerFn({ method: "POST" })
  .middleware([
    requireSupabaseAuth,
    rateLimit({ key: "chat:delete", limit: 20, windowMs: 60_000, dailyLimit: 100 }),
  ])
  .inputValidator((data) => {
    const parsed = deleteChatSchema.safeParse(data);
    if (!parsed.success) throw new Error(formatZodError(parsed.error));
    return parsed.data;
  })
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("chat_history")
      .delete()
      .eq("id", data.chatId)
      .eq("user_id", context.userId);
    if (error) {
      console.error("[server-fn] DB error:", error.message);
      throw new Error("An unexpected error occurred. Please try again.");
    }
    return { ok: true };
  });
