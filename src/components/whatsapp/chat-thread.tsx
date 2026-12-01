"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft, CalendarCheck, CalendarX, ClipboardList, FileSignature, FileText,
  Info, Loader2, MessageSquareText, Send, Sparkles, X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { cn } from "@/lib/utils";
import { isWindowOpen, windowClosesAt } from "@/lib/whatsapp/pricing";
import { formatWhatsAppPhone } from "@/lib/whatsapp/phone";
import { isMaterialReady, type MaterialKey, type WhatsAppMaterial } from "@/lib/whatsapp/materials";
import type { WhatsAppConversation, WhatsAppMessage, WhatsAppTemplate } from "@/types/database";
import type { Availability, Suggestion } from "@/hooks/use-whatsapp";
import { MessageBubble } from "./message-bubble";
import { TemplateSendModal } from "./template-send-modal";

interface ChatThreadProps {
  conversation: WhatsAppConversation;
  name: string;
  messages: WhatsAppMessage[];
  loading: boolean;
  templates: WhatsAppTemplate[];
  materials: Record<MaterialKey, WhatsAppMaterial>;
  onBack: () => void;
  onToggleInfo: () => void;
  onSendText: (text: string) => Promise<void>;
  onSendMaterial: (key: MaterialKey, caption: string) => Promise<void>;
  onSendTemplate: (templateId: string, variables: string[]) => Promise<void>;
  onRetry: (messageId: string) => Promise<void>;
  onSuggest: () => Promise<{ suggestions: Suggestion[]; availability: Availability | null }>;
}

function dayLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return "Hoje";
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return "Ontem";
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
}

function windowLabel(lastIncomingAt: string | null): string {
  const closes = windowClosesAt(lastIncomingAt);
  if (!closes) return "";
  const hours = Math.max(0, Math.floor((closes.getTime() - Date.now()) / 3_600_000));
  const minutes = Math.max(0, Math.floor(((closes.getTime() - Date.now()) % 3_600_000) / 60_000));
  return hours > 0 ? `${hours}h${String(minutes).padStart(2, "0")} restantes` : `${minutes} min restantes`;
}

const MATERIAL_ICONS: Record<MaterialKey, typeof FileText> = {
  orcamento: FileText,
  checklist: ClipboardList,
  contrato: FileSignature,
};

export function ChatThread(props: ChatThreadProps) {
  const { conversation, name, messages, loading, templates, materials } = props;
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [aiAvailability, setAiAvailability] = useState<Availability | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [materialToSend, setMaterialToSend] = useState<MaterialKey | null>(null);
  const [materialCaption, setMaterialCaption] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);
  const windowOpen = isWindowOpen(conversation.last_incoming_at);

  useEffect(() => {
    setText("");
    setError(null);
    setNotice(null);
    setAiOpen(false);
    setSuggestions([]);
    setAiAvailability(null);
  }, [conversation.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, conversation.id]);

  const grouped = useMemo(() => {
    const groups: { label: string; items: WhatsAppMessage[] }[] = [];
    for (const m of messages) {
      const label = dayLabel(m.created_at);
      const last = groups[groups.length - 1];
      if (last && last.label === label) last.items.push(m);
      else groups.push({ label, items: [m] });
    }
    return groups;
  }, [messages]);

  async function send(body: string) {
    if (!body.trim()) return;
    setSending(true);
    setError(null);
    try {
      await props.onSendText(body.trim());
      setText("");
      setSuggestions([]);
      setAiOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao enviar");
    } finally {
      setSending(false);
    }
  }

  async function handleSuggest() {
    setAiOpen(true);
    setAiLoading(true);
    setAiError(null);
    try {
      const result = await props.onSuggest();
      setSuggestions(result.suggestions);
      setAiAvailability(result.availability);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Erro ao gerar sugestões");
    } finally {
      setAiLoading(false);
    }
  }

  function applySuggestion(s: Suggestion) {
    setText(s.text);
    textareaRef.current?.focus();
  }

  function handleMaterial(key: MaterialKey) {
    const material = materials[key];
    setNotice(null);
    if (!isMaterialReady(material)) {
      setNotice(`"${material.label}" ainda não foi configurado em Configurações > Integrações > WhatsApp.`);
      return;
    }
    if (material.kind === "link" || (!material.path && material.url)) {
      const msg = material.message.includes("{link}")
        ? material.message.replace("{link}", material.url || "")
        : `${material.message}\n${material.url}`;
      setText(msg);
      textareaRef.current?.focus();
      return;
    }
    setMaterialCaption(material.message);
    setMaterialToSend(key);
  }

  async function confirmMaterial() {
    if (!materialToSend) return;
    setSending(true);
    setError(null);
    try {
      await props.onSendMaterial(materialToSend, materialCaption);
      setMaterialToSend(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao enviar");
      setMaterialToSend(null);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-full min-w-0 flex-1 flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-neutral-200 px-4 py-2.5">
        <button onClick={props.onBack} className="rounded-lg p-1 hover:bg-neutral-100 md:hidden" aria-label="Voltar">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-neutral-900">{name}</p>
          <p className="text-xs text-neutral-500">{formatWhatsAppPhone(conversation.phone)}</p>
        </div>
        <span
          className={cn(
            "hidden rounded-full px-2.5 py-1 text-[11px] font-medium sm:inline-block",
            windowOpen ? "bg-emerald-50 text-emerald-700" : "bg-neutral-100 text-neutral-500"
          )}
          title="Dentro de 24h após a última mensagem da cliente, as respostas são grátis"
        >
          {windowOpen ? `Janela aberta · ${windowLabel(conversation.last_incoming_at)}` : "Janela de 24h fechada"}
        </span>
        <button onClick={props.onToggleInfo} className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100" aria-label="Detalhes">
          <Info className="h-5 w-5" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-2 overflow-y-auto bg-neutral-50 px-4 py-4">
        {loading && messages.length === 0 && (
          <p className="py-8 text-center text-sm text-neutral-400">Carregando mensagens...</p>
        )}
        {grouped.map((group) => (
          <div key={group.label} className="space-y-2">
            <div className="flex justify-center py-1">
              <span className="rounded-full bg-white px-3 py-0.5 text-[11px] text-neutral-500 shadow-sm">{group.label}</span>
            </div>
            {group.items.map((m) => (
              <MessageBubble key={m.id} message={m} onRetry={(id) => props.onRetry(id).catch((e) => setError(e.message))} />
            ))}
          </div>
        ))}
        <div ref={endRef} />
      </div>

      {/* AI suggestions */}
      {aiOpen && (
        <div className="max-h-72 overflow-y-auto border-t border-neutral-200 bg-white px-4 py-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700">
              <Sparkles className="h-3.5 w-3.5 text-brand-500" /> Sugestões da IA · nada é enviado sem sua aprovação
            </p>
            <button onClick={() => setAiOpen(false)} className="rounded p-0.5 text-neutral-400 hover:bg-neutral-100" aria-label="Fechar">
              <X className="h-4 w-4" />
            </button>
          </div>
          {aiAvailability && (
            <p className={cn(
              "mb-2 flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px]",
              aiAvailability.available ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
            )}>
              {aiAvailability.available ? <CalendarCheck className="h-3.5 w-3.5" /> : <CalendarX className="h-3.5 w-3.5" />}
              {aiAvailability.available
                ? "Data do casamento livre na Agenda"
                : `Data ocupada: ${aiAvailability.conflicts.map((c) => c.label).join("; ")}`}
            </p>
          )}
          {aiLoading && (
            <p className="flex items-center gap-2 py-3 text-sm text-neutral-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Pensando nas melhores respostas...
            </p>
          )}
          {aiError && <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">{aiError}</p>}
          <div className="space-y-2">
            {suggestions.map((s, i) => (
              <div key={i} className="rounded-lg border border-neutral-200 p-2.5 hover:border-brand-300">
                <p className="whitespace-pre-wrap text-sm text-neutral-800">{s.text}</p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-neutral-400">{s.note}</span>
                  <div className="flex shrink-0 gap-1.5">
                    <button
                      onClick={() => applySuggestion(s)}
                      className="rounded-md border border-neutral-200 px-2 py-1 text-[11px] font-medium text-neutral-600 hover:bg-neutral-50"
                    >
                      Editar
                    </button>
                    <button
                      onClick={() => send(s.text)}
                      disabled={sending || !windowOpen}
                      className="rounded-md bg-brand-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-brand-700 disabled:opacity-50"
                    >
                      Aprovar e enviar
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Composer */}
      <div className="border-t border-neutral-200 bg-white px-3 py-2.5">
        {(error || notice) && (
          <div className={cn(
            "mb-2 rounded-lg px-3 py-2 text-xs",
            error ? "border border-red-200 bg-red-50 text-red-700" : "border border-amber-200 bg-amber-50 text-amber-800"
          )}>
            {error || notice}
            {notice && (
              <Link href="/configuracoes?tab=whatsapp" className="ml-1 font-medium underline">Configurar</Link>
            )}
          </div>
        )}

        <div className="mb-2 flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
          <button
            onClick={handleSuggest}
            disabled={aiLoading}
            className="flex shrink-0 items-center gap-1 rounded-full border border-brand-200 bg-brand-50 px-2.5 py-1 text-[11px] font-medium text-brand-700 hover:bg-brand-100 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" /> Sugerir resposta
          </button>
          {(Object.keys(materials) as MaterialKey[]).map((key) => {
            const Icon = MATERIAL_ICONS[key];
            return (
              <button
                key={key}
                onClick={() => handleMaterial(key)}
                disabled={!windowOpen}
                title={windowOpen ? undefined : "Disponível com a janela de 24h aberta"}
                className="flex shrink-0 items-center gap-1 rounded-full border border-neutral-200 px-2.5 py-1 text-[11px] font-medium text-neutral-600 hover:bg-neutral-50 disabled:opacity-40"
              >
                <Icon className="h-3.5 w-3.5" /> {materials[key].label}
              </button>
            );
          })}
          <button
            onClick={() => setTemplateOpen(true)}
            className="flex shrink-0 items-center gap-1 rounded-full border border-neutral-200 px-2.5 py-1 text-[11px] font-medium text-neutral-600 hover:bg-neutral-50"
          >
            <MessageSquareText className="h-3.5 w-3.5" /> Template
          </button>
        </div>

        {windowOpen ? (
          <div className="flex items-end gap-2">
            <textarea
              ref={textareaRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(text);
                }
              }}
              placeholder="Digite uma mensagem"
              title="Enter envia · Shift+Enter quebra linha"
              rows={Math.min(5, Math.max(1, text.split("\n").length))}
              className="flex-1 resize-none rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm placeholder:text-neutral-400 focus:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
            <Button size="sm" onClick={() => send(text)} disabled={sending || !text.trim()} aria-label="Enviar">
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 rounded-lg bg-neutral-50 px-3 py-2 text-xs text-neutral-600">
            <span>
              A cliente não escreveu nas últimas 24h. Pela regra da Meta, agora só é possível enviar um template de utilidade aprovado.
            </span>
            <Button size="sm" variant="outline" onClick={() => setTemplateOpen(true)}>Enviar template</Button>
          </div>
        )}
      </div>

      <TemplateSendModal
        open={templateOpen}
        onClose={() => setTemplateOpen(false)}
        templates={templates}
        contactFirstName={name.split(/\s+/)[0] || ""}
        windowOpen={windowOpen}
        onSend={props.onSendTemplate}
      />

      <Modal
        open={!!materialToSend}
        onClose={() => setMaterialToSend(null)}
        title={materialToSend ? `Enviar ${materials[materialToSend].label}` : ""}
        description="Confira a legenda antes de enviar"
      >
        <div className="space-y-3">
          <textarea
            value={materialCaption}
            onChange={(e) => setMaterialCaption(e.target.value)}
            rows={3}
            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setMaterialToSend(null)}>Cancelar</Button>
            <Button size="sm" onClick={confirmMaterial} disabled={sending}>
              {sending ? "Enviando..." : "Aprovar e enviar"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
