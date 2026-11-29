"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { ResponseSuggestions } from "@/components/ai/response-suggestions";
import { useWhatsApp, type Conversation } from "@/hooks/use-whatsapp";
import { useLeads } from "@/hooks/use-leads";
import { useClients } from "@/hooks/use-clients";
import { cn, formatDate } from "@/lib/utils";
import {
  MessageCircle,
  Send,
  ArrowLeft,
  User,
  Clock,
  CheckCheck,
  Check,
  AlertTriangle,
  Search,
} from "lucide-react";
import type { WhatsAppMessage } from "@/types/database";

function formatTime(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function StatusIcon({ status }: { status: WhatsAppMessage["status"] }) {
  switch (status) {
    case "sent":
      return <Check className="h-3 w-3 text-neutral-400" />;
    case "delivered":
      return <CheckCheck className="h-3 w-3 text-neutral-400" />;
    case "read":
      return <CheckCheck className="h-3 w-3 text-blue-500" />;
    case "failed":
      return <AlertTriangle className="h-3 w-3 text-red-500" />;
    default:
      return null;
  }
}

function MissingConfigBanner() {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-600 shrink-0" />
        <div className="text-sm text-amber-800">
          <p className="font-medium">WhatsApp não configurado</p>
          <p className="mt-1">
            Para usar o WhatsApp, configure as variáveis de ambiente no Netlify:
          </p>
          <ul className="mt-2 list-disc pl-5 space-y-1">
            <li><code className="rounded bg-amber-100 px-1">WHATSAPP_PHONE_NUMBER_ID</code></li>
            <li><code className="rounded bg-amber-100 px-1">WHATSAPP_ACCESS_TOKEN</code></li>
            <li><code className="rounded bg-amber-100 px-1">WHATSAPP_VERIFY_TOKEN</code></li>
            <li><code className="rounded bg-amber-100 px-1">META_APP_SECRET</code></li>
            <li><code className="rounded bg-amber-100 px-1">SUPABASE_SERVICE_ROLE_KEY</code></li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export default function WhatsAppPage() {
  const { conversations, loading, getMessagesForPhone, sendMessage } = useWhatsApp();
  const { leads } = useLeads();
  const { clients } = useClients();

  const [selectedPhone, setSelectedPhone] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [configError, setConfigError] = useState(false);
  const [search, setSearch] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const selectedConversation = conversations.find((c) => c.phone === selectedPhone) || null;
  const threadMessages = selectedPhone ? getMessagesForPhone(selectedPhone) : [];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [threadMessages.length]);

  function getContactName(conv: Conversation) {
    if (conv.clientId) {
      const client = clients.find((c) => c.id === conv.clientId);
      if (client) return client.name;
    }
    if (conv.leadId) {
      const lead = leads.find((l) => l.id === conv.leadId);
      if (lead) return lead.name;
    }
    return conv.contactName || conv.phone;
  }

  function getContactContext(conv: Conversation) {
    if (conv.leadId) {
      const lead = leads.find((l) => l.id === conv.leadId);
      if (lead) return { name: lead.name, notes: lead.notes || undefined };
    }
    if (conv.clientId) {
      const client = clients.find((c) => c.id === conv.clientId);
      if (client) return { name: client.name, notes: client.notes || undefined };
    }
    return { name: conv.contactName || conv.phone };
  }

  const filteredConversations = useMemo(() => {
    if (!search) return conversations;
    const q = search.toLowerCase();
    return conversations.filter((c) => {
      const name = getContactName(c).toLowerCase();
      return name.includes(q) || c.phone.includes(q);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversations, search, leads, clients]);

  async function handleSend() {
    if (!selectedPhone || !replyText.trim()) return;
    setSending(true);
    setSendError(null);
    try {
      await sendMessage(selectedPhone, replyText.trim());
      setReplyText("");
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Erro ao enviar";
      if (msg.includes("não configurad")) {
        setConfigError(true);
      }
      setSendError(msg);
    } finally {
      setSending(false);
    }
  }

  function handleUseSuggestion(text: string) {
    setReplyText(text);
  }

  if (configError) {
    return (
      <div className="space-y-5">
        <PageHeader title="WhatsApp" description="Caixa de entrada" />
        <MissingConfigBanner />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="WhatsApp"
        description={`${conversations.length} conversa${conversations.length !== 1 ? "s" : ""}`}
      />

      {loading && conversations.length === 0 ? (
        <div className="text-center py-12 text-sm text-neutral-500">Carregando...</div>
      ) : conversations.length === 0 ? (
        <EmptyState
          icon={MessageCircle}
          title="Nenhuma mensagem ainda"
          description="Quando clientes enviarem mensagens pelo WhatsApp, elas aparecerão aqui."
        />
      ) : (
        <div className="flex h-[calc(100vh-13rem)] rounded-lg border border-neutral-200 bg-white overflow-hidden">
          {/* Conversation list */}
          <div
            className={cn(
              "w-full md:w-80 md:min-w-[320px] border-r border-neutral-200 flex flex-col",
              selectedPhone && "hidden md:flex"
            )}
          >
            <div className="p-3 border-b border-neutral-100">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <input
                  type="text"
                  placeholder="Buscar conversa..."
                  className="w-full rounded-lg border border-neutral-300 bg-white py-2 pl-10 pr-4 text-sm placeholder:text-neutral-400 focus:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto">
              {filteredConversations.map((conv) => {
                const name = getContactName(conv);
                const isSelected = selectedPhone === conv.phone;
                return (
                  <button
                    key={conv.phone}
                    onClick={() => setSelectedPhone(conv.phone)}
                    className={cn(
                      "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors border-b border-neutral-50",
                      isSelected
                        ? "bg-brand-50"
                        : "hover:bg-neutral-50"
                    )}
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-neutral-100">
                      <User className="h-5 w-5 text-neutral-500" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <p className="truncate text-sm font-medium text-neutral-900">
                          {name}
                        </p>
                        <span className="shrink-0 text-[11px] text-neutral-400">
                          {formatTime(conv.lastMessage.created_at)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between mt-0.5">
                        <p className="truncate text-xs text-neutral-500">
                          {conv.lastMessage.direction === "outgoing" && "Você: "}
                          {conv.lastMessage.body}
                        </p>
                        {conv.unreadCount > 0 && (
                          <span className="ml-2 shrink-0 flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-[10px] font-bold text-white">
                            {conv.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chat thread */}
          {selectedPhone ? (
            <div className="flex flex-1 flex-col">
              {/* Header */}
              <div className="flex items-center gap-3 border-b border-neutral-200 px-4 py-3">
                <button
                  onClick={() => setSelectedPhone(null)}
                  className="md:hidden rounded-lg p-1 hover:bg-neutral-100"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-neutral-100">
                  <User className="h-4 w-4 text-neutral-500" />
                </div>
                <div>
                  <p className="text-sm font-medium text-neutral-900">
                    {selectedConversation ? getContactName(selectedConversation) : selectedPhone}
                  </p>
                  <p className="text-xs text-neutral-400">+{selectedPhone}</p>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2 bg-neutral-50">
                {threadMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={cn(
                      "flex",
                      msg.direction === "outgoing" ? "justify-end" : "justify-start"
                    )}
                  >
                    <div
                      className={cn(
                        "max-w-[75%] rounded-lg px-3 py-2 text-sm",
                        msg.direction === "outgoing"
                          ? "bg-brand-600 text-white"
                          : "bg-white text-neutral-800 border border-neutral-200"
                      )}
                    >
                      <p className="whitespace-pre-wrap">{msg.body}</p>
                      <div
                        className={cn(
                          "mt-1 flex items-center justify-end gap-1 text-[10px]",
                          msg.direction === "outgoing" ? "text-brand-200" : "text-neutral-400"
                        )}
                      >
                        <span>{formatTime(msg.created_at)}</span>
                        {msg.direction === "outgoing" && <StatusIcon status={msg.status} />}
                      </div>
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>

              {/* AI suggestions for the last incoming message */}
              {threadMessages.length > 0 &&
                threadMessages[threadMessages.length - 1].direction === "incoming" &&
                selectedConversation && (
                  <div className="border-t border-neutral-200 bg-white px-4 py-3 max-h-64 overflow-y-auto">
                    <ResponseSuggestions
                      context={getContactContext(selectedConversation)}
                      initialMessage={threadMessages[threadMessages.length - 1].body}
                      onUseSuggestion={handleUseSuggestion}
                      compact
                    />
                  </div>
                )}

              {/* Reply input */}
              <div className="border-t border-neutral-200 bg-white px-4 py-3">
                {sendError && (
                  <div className="mb-2 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    {sendError}
                  </div>
                )}
                <div className="flex gap-2">
                  <textarea
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    placeholder="Digite uma mensagem..."
                    rows={1}
                    className="flex-1 resize-none rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm placeholder:text-neutral-400 focus:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleSend}
                    disabled={sending || !replyText.trim()}
                  >
                    {sending ? (
                      <Clock className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="hidden md:flex flex-1 items-center justify-center text-neutral-400">
              <div className="text-center">
                <MessageCircle className="mx-auto h-12 w-12 text-neutral-300" />
                <p className="mt-2 text-sm">Selecione uma conversa</p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
