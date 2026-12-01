"use client";

import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import type { WhatsAppConversation, WhatsAppMessage, WhatsAppTemplate } from "@/types/database";
import { MATERIALS_SETTINGS_KEY, parseMaterials, type MaterialKey } from "@/lib/whatsapp/materials";

export interface Availability {
  date: string;
  available: boolean;
  conflicts: { type: string; label: string }[];
}

export interface Suggestion {
  text: string;
  note: string;
}

export class InboxError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.code = code;
  }
}

async function requestJson<T>(url: string, body?: unknown, method = "POST"): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new InboxError(data.error || "Erro inesperado", data.code);
  return data as T;
}

export function useWhatsAppInbox() {
  const supabase = useMemo(() => createClient(), []);
  const [conversations, setConversations] = useState<WhatsAppConversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<WhatsAppMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([]);
  const [materials, setMaterials] = useState(parseMaterials(null));
  const selectedRef = useRef<string | null>(null);
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchConversations = useCallback(async () => {
    const { data } = await supabase
      .from("whatsapp_conversations")
      .select("*")
      .order("last_message_at", { ascending: false, nullsFirst: false })
      .limit(300);
    if (data) setConversations(data as WhatsAppConversation[]);
    setLoading(false);
  }, [supabase]);

  const fetchMessages = useCallback(async (conversationId: string) => {
    const { data } = await supabase
      .from("whatsapp_messages")
      .select("*")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .limit(300);
    if (selectedRef.current === conversationId && data) {
      setMessages((data as WhatsAppMessage[]).reverse());
    }
  }, [supabase]);

  useEffect(() => {
    fetchConversations();
    supabase
      .from("whatsapp_templates")
      .select("*")
      .eq("meta_status", "APPROVED")
      .eq("category", "utility")
      .order("label")
      .then(({ data }) => setTemplates((data || []) as WhatsAppTemplate[]));
    supabase
      .from("settings")
      .select("value")
      .eq("key", MATERIALS_SETTINGS_KEY)
      .maybeSingle()
      .then(({ data }) => setMaterials(parseMaterials(data?.value)));
  }, [supabase, fetchConversations]);

  useEffect(() => {
    const channel = supabase
      .channel("whatsapp_inbox")
      .on("postgres_changes", { event: "*", schema: "public", table: "whatsapp_conversations" }, () => {
        if (refreshTimer.current) clearTimeout(refreshTimer.current);
        refreshTimer.current = setTimeout(fetchConversations, 300);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "whatsapp_messages" }, (payload) => {
        const row = (payload.new || payload.old) as Partial<WhatsAppMessage> | undefined;
        if (row?.conversation_id && row.conversation_id === selectedRef.current) {
          fetchMessages(row.conversation_id);
        }
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, fetchConversations, fetchMessages]);

  const selected = conversations.find((c) => c.id === selectedId) || null;

  const updateConversation = useCallback(async (id: string, patch: Record<string, unknown>) => {
    const { conversation } = await requestJson<{ conversation: WhatsAppConversation }>(
      `/api/whatsapp/conversations/${id}`, patch, "PATCH"
    );
    setConversations((prev) => prev.map((c) => (c.id === id ? conversation : c)));
    return conversation;
  }, []);

  const select = useCallback((id: string | null) => {
    selectedRef.current = id;
    setSelectedId(id);
    setMessages([]);
    if (!id) return;
    setMessagesLoading(true);
    fetchMessages(id).finally(() => setMessagesLoading(false));
    const conv = conversations.find((c) => c.id === id);
    if (conv && conv.unread_count > 0) {
      setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, unread_count: 0 } : c)));
      updateConversation(id, { mark_read: true }).catch(() => undefined);
    }
  }, [conversations, fetchMessages, updateConversation]);

  const afterSend = useCallback(async (conversationId: string) => {
    await Promise.all([fetchMessages(conversationId), fetchConversations()]);
  }, [fetchMessages, fetchConversations]);

  const sendText = useCallback(async (text: string) => {
    if (!selectedId) return;
    try {
      await requestJson("/api/whatsapp/send", { conversationId: selectedId, text, idempotencyKey: crypto.randomUUID() });
    } finally {
      await afterSend(selectedId);
    }
  }, [selectedId, afterSend]);

  const sendMaterial = useCallback(async (material: MaterialKey, caption: string) => {
    if (!selectedId) return;
    try {
      await requestJson("/api/whatsapp/send", {
        conversationId: selectedId, material, text: caption, idempotencyKey: crypto.randomUUID(),
      });
    } finally {
      await afterSend(selectedId);
    }
  }, [selectedId, afterSend]);

  const sendTemplate = useCallback(async (templateId: string, variables: string[]) => {
    if (!selectedId) return;
    try {
      await requestJson("/api/whatsapp/send-template", {
        conversationId: selectedId, templateId, variables, idempotencyKey: crypto.randomUUID(),
      });
    } finally {
      await afterSend(selectedId);
    }
  }, [selectedId, afterSend]);

  const retryMessage = useCallback(async (messageId: string) => {
    await requestJson(`/api/whatsapp/messages/${messageId}/retry`);
    if (selectedId) await afterSend(selectedId);
  }, [selectedId, afterSend]);

  const checkAvailability = useCallback(async (date: string, leadId?: string | null, weddingId?: string | null) => {
    const params = new URLSearchParams({ date });
    if (leadId) params.set("leadId", leadId);
    if (weddingId) params.set("weddingId", weddingId);
    return requestJson<Availability>(`/api/whatsapp/availability?${params}`, undefined, "GET");
  }, []);

  const suggest = useCallback(async () => {
    if (!selectedId) return { suggestions: [] as Suggestion[], availability: null as Availability | null };
    const data = await requestJson<{ details: Suggestion[]; availability: Availability | null }>(
      "/api/ai/suggestions", { conversationId: selectedId }
    );
    return { suggestions: data.details || [], availability: data.availability };
  }, [selectedId]);

  return {
    conversations,
    loading,
    selected,
    selectedId,
    select,
    messages,
    messagesLoading,
    templates,
    materials,
    updateConversation,
    sendText,
    sendMaterial,
    sendTemplate,
    retryMessage,
    checkAvailability,
    suggest,
    refresh: fetchConversations,
  };
}
