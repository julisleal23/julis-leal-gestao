import type { SupabaseClient } from "@supabase/supabase-js";
import type { WhatsAppTemplate } from "@/types/database";
import { ensureConversation } from "./contacts";
import { canSend, templatePayload } from "./graph";
import { normalizePhone } from "./phone";
import { estimateCost, isWindowOpen, loadPricing } from "./pricing";
import { sendAndRecord } from "./outbound";

export const MAX_AUTOMATIC_PER_RUN = 30;
export const REMINDERS_LAST_RUN_KEY = "whatsapp_reminders_last_run";

export interface DueReminder {
  template: WhatsAppTemplate;
  dedupeKey: string;
  entityId: string;
  phone: string | null;
  contactName: string;
  variables: string[];
  description: string;
  skipReason: string | null;
}

export function saoPauloToday(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

export function saoPauloHour(): number {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", hour: "numeric", hour12: false }).format(new Date())) % 24;
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function formatDateBR(date: string): string {
  const [y, m, d] = date.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

function formatBRL(value: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

function firstName(name: string | null | undefined): string {
  return (name || "").trim().split(/\s+/)[0] || "tudo bem";
}

interface ClientRef { name?: string; phone?: string | null; whatsapp?: string | null }

function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] || null;
  return value || null;
}

function contactPhone(client: ClientRef | null): string | null {
  const phone = normalizePhone(client?.whatsapp || client?.phone || "");
  return phone.length >= 12 ? phone : null;
}

function build(
  template: WhatsAppTemplate,
  dedupeKey: string,
  entityId: string,
  client: ClientRef | null,
  variables: string[],
  description: string,
  extraSkip?: string | null
): DueReminder {
  const phone = contactPhone(client);
  return {
    template,
    dedupeKey,
    entityId,
    phone,
    contactName: client?.name || "Cliente sem nome",
    variables,
    description,
    skipReason: extraSkip || (phone ? null : "Cliente sem WhatsApp/telefone cadastrado"),
  };
}

async function dueInstallments(supabase: SupabaseClient, template: WhatsAppTemplate, today: string): Promise<DueReminder[]> {
  const target = addDays(today, template.days_before);
  const { data } = await supabase
    .from("installments")
    .select("id, number, due_date, amount, paid_amount, contracts(id, clients(name, phone, whatsapp))")
    .eq("due_date", target)
    .eq("payment_status", "pendente");

  return (data || []).map((inst) => {
    const contract = one(inst.contracts as unknown as { clients: ClientRef | ClientRef[] } | null);
    const client = one(contract?.clients);
    const remaining = Number(inst.amount) - Number(inst.paid_amount || 0);
    return build(
      template,
      `parcela_vencendo:${inst.id}:${inst.due_date}`,
      inst.id,
      client,
      [firstName(client?.name), String(inst.number), formatBRL(remaining), formatDateBR(inst.due_date)],
      `Parcela ${inst.number} de ${formatBRL(remaining)} vence em ${formatDateBR(inst.due_date)}`
    );
  });
}

const PRE_WEDDING_MEETING = /pr[eé][\s-]*casamento|alinhamento|reuni[aã]o\s+final|briefing/i;

async function duePreWeddingMeetings(supabase: SupabaseClient, template: WhatsAppTemplate, today: string): Promise<DueReminder[]> {
  const target = addDays(today, template.days_before);
  const { data } = await supabase
    .from("calendar_entries")
    .select("id, title, start_date, start_time, wedding_id, client_id, weddings(partner1:clients!weddings_partner1_id_fkey(name, phone, whatsapp)), clients(name, phone, whatsapp)")
    .eq("category", "reuniao")
    .gte("start_date", target)
    .lt("start_date", addDays(target, 1));

  return (data || [])
    .filter((e) => PRE_WEDDING_MEETING.test(e.title || ""))
    .map((e) => {
      const direct = one(e.clients as unknown as ClientRef | ClientRef[] | null);
      const wedding = one(e.weddings as unknown as { partner1: ClientRef | ClientRef[] } | null);
      const client = direct || one(wedding?.partner1);
      const date = String(e.start_date).slice(0, 10);
      return build(
        template,
        `reuniao_pre_casamento:${e.id}:${date}`,
        e.id,
        client,
        [firstName(client?.name), formatDateBR(date), e.start_time || "no horário combinado"],
        `${e.title} em ${formatDateBR(date)}${e.start_time ? ` às ${e.start_time}` : ""}`,
        client ? null : "Reunião sem casamento ou cliente ligado"
      );
    });
}

const PREVIEW = /pr[eé]via/i;

async function dueDeliveries(supabase: SupabaseClient, template: WhatsAppTemplate): Promise<DueReminder[]> {
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const { data } = await supabase
    .from("deliveries")
    .select("id, wedding_label, notes, tracking_link, delivered_at, delivery_items(label, description), weddings(partner1:clients!weddings_partner1_id_fkey(name, phone, whatsapp))")
    .eq("status", "entregue")
    .gte("delivered_at", since);

  const wantPreview = template.trigger_type === "entrega_previa";
  return (data || [])
    .filter((d) => {
      const items = (d.delivery_items as { label?: string; description?: string }[] | null) || [];
      const text = [d.wedding_label, d.notes, ...items.flatMap((i) => [i.label, i.description])].join(" ");
      return PREVIEW.test(text) === wantPreview;
    })
    .map((d) => {
      const wedding = one(d.weddings as unknown as { partner1: ClientRef | ClientRef[] } | null);
      const client = one(wedding?.partner1);
      return build(
        template,
        `${template.trigger_type}:${d.id}`,
        d.id,
        client,
        [firstName(client?.name), d.tracking_link || ""],
        `${wantPreview ? "Prévia" : "Entrega final"} ${d.wedding_label || ""}`.trim(),
        d.tracking_link ? null : "Entrega sem link da galeria"
      );
    });
}

export async function computeDueReminders(supabase: SupabaseClient, templates: WhatsAppTemplate[]): Promise<DueReminder[]> {
  const today = saoPauloToday();
  const lists = await Promise.all(
    templates.map((t) => {
      switch (t.trigger_type) {
        case "parcela_vencendo": return dueInstallments(supabase, t, today);
        case "reuniao_pre_casamento": return duePreWeddingMeetings(supabase, t, today);
        case "entrega_previa":
        case "entrega_final": return dueDeliveries(supabase, t);
        default: return Promise.resolve([]);
      }
    })
  );
  const due = lists.flat();
  if (due.length === 0) return due;

  const { data: sent } = await supabase
    .from("whatsapp_template_sends")
    .select("dedupe_key")
    .in("dedupe_key", due.map((r) => r.dedupeKey));
  const already = new Set((sent || []).map((s) => s.dedupe_key));
  return due.map((r) => (already.has(r.dedupeKey) ? { ...r, skipReason: "Já enviado" } : r));
}

export function isTemplateAutomatable(t: WhatsAppTemplate): boolean {
  return t.automation_enabled && t.approved_by_julis && t.meta_status === "APPROVED" && t.category === "utility" && t.trigger_type !== "manual";
}

export function renderTemplate(body: string, variables: string[]): string {
  return body.replace(/\{\{(\d+)\}\}/g, (_, n) => variables[Number(n) - 1] ?? `{{${n}}}`);
}

export async function sendTemplateToPhone(
  supabase: SupabaseClient,
  params: {
    template: WhatsAppTemplate;
    phone: string;
    variables: string[];
    dedupeKey: string;
    mode: "manual" | "automatico";
    entityId?: string | null;
    sentBy?: string | null;
    idempotencyKey?: string | null;
  }
): Promise<{ ok: boolean; error: string | null; messageId: string | null; cost: number }> {
  const { template, phone, variables } = params;

  // Claim the dedupe key first so two runs can never send the same reminder twice.
  const { data: claim, error: claimError } = await supabase
    .from("whatsapp_template_sends")
    .insert({
      template_id: template.id,
      phone,
      dedupe_key: params.dedupeKey,
      trigger_type: template.trigger_type,
      entity_id: params.entityId || null,
      variables,
      mode: params.mode,
      status: "skipped",
      error: "Em envio",
    })
    .select("id")
    .single();
  if (claimError) {
    return { ok: false, error: claimError.code === "23505" ? "Este lembrete já foi enviado." : claimError.message, messageId: null, cost: 0 };
  }

  const conversation = await ensureConversation(supabase, phone, { createLead: false });
  const pricing = await loadPricing(supabase);
  const { category, cost } = estimateCost({
    kind: "template",
    templateCategory: template.category,
    windowOpen: isWindowOpen(conversation.last_incoming_at),
    serviceCountThisMonth: 0,
    pricing,
  });

  const result = await sendAndRecord(supabase, {
    conversation,
    payload: templatePayload(template.name, template.language, variables),
    body: renderTemplate(template.body, variables),
    messageType: "template",
    pricingCategory: category,
    estimatedCost: cost,
    templateId: template.id,
    templateName: template.name,
    idempotencyKey: params.idempotencyKey || null,
    sentBy: params.sentBy || null,
    metadata: { reminder: params.mode === "automatico", dedupe_key: params.dedupeKey },
  });

  const failed = result.message.status === "failed";
  await supabase
    .from("whatsapp_template_sends")
    .update({
      conversation_id: conversation.id,
      message_id: result.message.id,
      status: failed ? "failed" : "sent",
      error: failed ? result.error : null,
    })
    .eq("id", claim.id);

  return { ok: !failed, error: result.error, messageId: result.message.id, cost };
}

export async function runAutomaticReminders(supabase: SupabaseClient): Promise<{ sent: number; failed: number; skipped: number }> {
  const summary = { sent: 0, failed: 0, skipped: 0 };
  if (!canSend()) return summary;

  const { data: templates } = await supabase.from("whatsapp_templates").select("*");
  const active = ((templates || []) as WhatsAppTemplate[]).filter(isTemplateAutomatable);
  if (active.length === 0) return summary;

  const due = await computeDueReminders(supabase, active);
  for (const reminder of due) {
    if (reminder.skipReason || !reminder.phone) {
      summary.skipped++;
      continue;
    }
    if (summary.sent + summary.failed >= MAX_AUTOMATIC_PER_RUN) break;
    const result = await sendTemplateToPhone(supabase, {
      template: reminder.template,
      phone: reminder.phone,
      variables: reminder.variables,
      dedupeKey: reminder.dedupeKey,
      entityId: reminder.entityId,
      mode: "automatico",
    });
    if (result.ok) summary.sent++;
    else summary.failed++;
  }
  return summary;
}
