"use client";

import { useState, useCallback, useEffect, useMemo } from "react";
import { createClient } from "@/lib/supabase/client";
import type { WhatsAppMessage } from "@/types/database";

export interface Conversation {
  phone: string;
  contactName: string | null;
  leadId: string | null;
  clientId: string | null;
  lastMessage: WhatsAppMessage;
  unreadCount: number;
}

export function useWhatsApp() {
  const [messages, setMessages] = useState<WhatsAppMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  const fetchMessages = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("whatsapp_messages")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);

    if (!error && data) {
      setMessages(data as WhatsAppMessage[]);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  useEffect(() => {
    const channel = supabase
      .channel("whatsapp_realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "whatsapp_messages" },
        () => {
          fetchMessages();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, fetchMessages]);

  const conversations = useMemo<Conversation[]>(() => {
    const byPhone = new Map<string, WhatsAppMessage[]>();
    for (const msg of messages) {
      const existing = byPhone.get(msg.phone) || [];
      existing.push(msg);
      byPhone.set(msg.phone, existing);
    }

    const result: Conversation[] = [];
    for (const [phone, msgs] of byPhone) {
      const sorted = msgs.sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
      const last = sorted[0];
      const incoming = sorted.filter((m) => m.direction === "incoming");
      const contactName =
        (incoming[0]?.metadata as Record<string, unknown>)?.contact_name as string | null;

      result.push({
        phone,
        contactName,
        leadId: last.lead_id,
        clientId: last.client_id,
        lastMessage: last,
        unreadCount: incoming.filter((m) => m.status === "received").length,
      });
    }

    return result.sort(
      (a, b) =>
        new Date(b.lastMessage.created_at).getTime() -
        new Date(a.lastMessage.created_at).getTime()
    );
  }, [messages]);

  function getMessagesForPhone(phone: string): WhatsAppMessage[] {
    return messages
      .filter((m) => m.phone === phone)
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  }

  async function sendMessage(to: string, message: string) {
    const res = await fetch("/api/whatsapp/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to, message }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Erro ao enviar");
    }

    await fetchMessages();
    return data;
  }

  return {
    messages,
    conversations,
    loading,
    fetchMessages,
    getMessagesForPhone,
    sendMessage,
  };
}
