"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Archive, ArchiveRestore, CalendarCheck, CalendarX, ExternalLink, Loader2, UserPlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn, formatCurrency } from "@/lib/utils";
import { FUNNEL_STAGE_COLORS, FUNNEL_STAGE_OPTIONS } from "@/lib/constants";
import { formatWhatsAppPhone } from "@/lib/whatsapp/phone";
import type { WhatsAppConversation, WhatsAppMessage } from "@/types/database";
import type { Availability } from "@/hooks/use-whatsapp";

export interface Option {
  id: string;
  label: string;
}

interface ContactPanelProps {
  conversation: WhatsAppConversation;
  name: string;
  messages: WhatsAppMessage[];
  leads: Option[];
  clients: Option[];
  weddings: Option[];
  onUpdate: (patch: Record<string, unknown>) => Promise<unknown>;
  onCheckAvailability: (date: string, leadId?: string | null, weddingId?: string | null) => Promise<Availability>;
  onClose: () => void;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2 border-b border-neutral-100 px-4 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-400">{title}</p>
      {children}
    </div>
  );
}

const selectClass =
  "w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-sm focus:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-500/20";

export function ContactPanel(props: ContactPanelProps) {
  const { conversation, name, messages, leads, clients, weddings } = props;
  const [contactName, setContactName] = useState(conversation.contact_name || "");
  const [notes, setNotes] = useState(conversation.notes || "");
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setContactName(conversation.contact_name || "");
    setNotes(conversation.notes || "");
    setError(null);
  }, [conversation.id, conversation.contact_name, conversation.notes]);

  const { onCheckAvailability } = props;
  useEffect(() => {
    setAvailability(null);
    if (!conversation.wedding_date) return;
    let cancelled = false;
    setChecking(true);
    onCheckAvailability(conversation.wedding_date, conversation.lead_id, conversation.wedding_id)
      .then((a) => { if (!cancelled) setAvailability(a); })
      .catch(() => undefined)
      .finally(() => { if (!cancelled) setChecking(false); });
    return () => { cancelled = true; };
  }, [conversation.id, conversation.wedding_date, conversation.lead_id, conversation.wedding_id, onCheckAvailability]);

  const costs = useMemo(() => {
    let total = 0;
    let paid = 0;
    let free = 0;
    let fromPhone = 0;
    for (const m of messages) {
      if (m.direction !== "outgoing") continue;
      if (m.source !== "api") { fromPhone++; continue; }
      const c = Number(m.estimated_cost_brl || 0);
      total += c;
      if (c > 0) paid++; else free++;
    }
    return { total, paid, free, fromPhone };
  }, [messages]);

  async function update(patch: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      await props.onUpdate(patch);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar");
    } finally {
      setBusy(false);
    }
  }

  const leadName = leads.find((l) => l.id === conversation.lead_id)?.label;
  const clientName = clients.find((c) => c.id === conversation.client_id)?.label;
  const weddingName = weddings.find((w) => w.id === conversation.wedding_id)?.label;

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-white">
      <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3">
        <p className="text-sm font-semibold text-neutral-900">Detalhes</p>
        <button onClick={props.onClose} className="rounded p-1 text-neutral-400 hover:bg-neutral-100" aria-label="Fechar">
          <X className="h-4 w-4" />
        </button>
      </div>

      {error && <p className="mx-4 mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}

      <Section title="Contato">
        <input
          value={contactName}
          onChange={(e) => setContactName(e.target.value)}
          onBlur={() => contactName !== (conversation.contact_name || "") && update({ contact_name: contactName })}
          placeholder={name}
          className={selectClass}
        />
        <a
          href={`https://wa.me/${conversation.phone}`}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1 text-xs text-neutral-500 hover:text-brand-600"
        >
          {formatWhatsAppPhone(conversation.phone)} <ExternalLink className="h-3 w-3" />
        </a>
      </Section>

      <Section title="Funil do lead">
        <div className="grid grid-cols-2 gap-1.5">
          {FUNNEL_STAGE_OPTIONS.map((opt) => {
            const active = conversation.funnel_stage === opt.value;
            const color = FUNNEL_STAGE_COLORS[opt.value];
            return (
              <button
                key={opt.value}
                disabled={busy}
                onClick={() => !active && update({ funnel_stage: opt.value })}
                className={cn(
                  "rounded-md px-2 py-1.5 text-xs font-medium transition-colors",
                  active ? cn(color.bg, color.text, "ring-1 ring-current") : "bg-neutral-50 text-neutral-600 hover:bg-neutral-100"
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
        {conversation.lead_id && <p className="text-[11px] text-neutral-400">A etapa também atualiza o lead no CRM.</p>}
      </Section>

      <Section title="Data do casamento">
        <input
          type="date"
          value={conversation.wedding_date || ""}
          onChange={(e) => update({ wedding_date: e.target.value || null })}
          className={selectClass}
        />
        {checking && (
          <p className="flex items-center gap-1.5 text-xs text-neutral-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Verificando a Agenda...
          </p>
        )}
        {availability && !checking && (
          <div className={cn(
            "rounded-md px-2.5 py-2 text-xs",
            availability.available ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
          )}>
            <p className="flex items-center gap-1.5 font-medium">
              {availability.available ? <CalendarCheck className="h-3.5 w-3.5" /> : <CalendarX className="h-3.5 w-3.5" />}
              {availability.available ? "Data livre na Agenda" : "Data ocupada"}
            </p>
            {availability.conflicts.map((c, i) => <p key={i} className="mt-0.5">{c.label}</p>)}
          </div>
        )}
      </Section>

      <Section title="Vínculos">
        <div className="space-y-1">
          <label className="text-xs text-neutral-500">Lead</label>
          {conversation.lead_id ? (
            <div className="flex items-center justify-between gap-2">
              <Link href="/leads" className="truncate text-sm font-medium text-brand-700 hover:underline">{leadName || "Lead vinculado"}</Link>
              <button onClick={() => update({ lead_id: null })} className="text-[11px] text-neutral-400 hover:text-red-600">desvincular</button>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Button size="sm" variant="outline" className="w-full" disabled={busy} onClick={() => update({ create_lead: true })}>
                <UserPlus className="h-3.5 w-3.5" /> Criar lead desta conversa
              </Button>
              <select className={selectClass} value="" onChange={(e) => e.target.value && update({ lead_id: e.target.value })}>
                <option value="">Ou ligar a um lead existente...</option>
                {leads.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
              </select>
            </div>
          )}
        </div>

        <div className="space-y-1">
          <label className="text-xs text-neutral-500">Cliente</label>
          {conversation.client_id ? (
            <div className="flex items-center justify-between gap-2">
              <Link href="/clientes" className="truncate text-sm font-medium text-brand-700 hover:underline">{clientName || "Cliente vinculado"}</Link>
              <button onClick={() => update({ client_id: null })} className="text-[11px] text-neutral-400 hover:text-red-600">desvincular</button>
            </div>
          ) : (
            <select className={selectClass} value="" onChange={(e) => e.target.value && update({ client_id: e.target.value })}>
              <option value="">Ligar a um cliente...</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          )}
        </div>

        <div className="space-y-1">
          <label className="text-xs text-neutral-500">Casamento</label>
          {conversation.wedding_id ? (
            <div className="flex items-center justify-between gap-2">
              <Link href="/casamentos" className="truncate text-sm font-medium text-brand-700 hover:underline">{weddingName || "Casamento vinculado"}</Link>
              <button onClick={() => update({ wedding_id: null })} className="text-[11px] text-neutral-400 hover:text-red-600">desvincular</button>
            </div>
          ) : (
            <select className={selectClass} value="" onChange={(e) => e.target.value && update({ wedding_id: e.target.value })}>
              <option value="">Ligar a um casamento...</option>
              {weddings.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
            </select>
          )}
        </div>
      </Section>

      <Section title="Custo estimado desta conversa">
        <p className="text-lg font-semibold text-neutral-900">{formatCurrency(costs.total)}</p>
        <p className="text-[11px] leading-relaxed text-neutral-500">
          {costs.free} grátis · {costs.paid} cobrada{costs.paid === 1 ? "" : "s"} pelo sistema
          {costs.fromPhone > 0 && ` · ${costs.fromPhone} pelo celular (grátis)`}
        </p>
      </Section>

      <Section title="Notas internas">
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={() => notes !== (conversation.notes || "") && update({ notes })}
          rows={3}
          placeholder="Só a equipe vê. A IA usa como contexto."
          className={selectClass}
        />
      </Section>

      <div className="px-4 py-3">
        <button
          onClick={() => update({ archived: !conversation.archived })}
          className="flex items-center gap-1.5 text-xs text-neutral-500 hover:text-neutral-800"
        >
          {conversation.archived ? <ArchiveRestore className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
          {conversation.archived ? "Desarquivar conversa" : "Arquivar conversa"}
        </button>
      </div>
    </div>
  );
}
