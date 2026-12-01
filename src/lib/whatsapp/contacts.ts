import type { SupabaseClient } from "@supabase/supabase-js";
import type { FunnelStage, WhatsAppConversation } from "@/types/database";
import { formatWhatsAppPhone, phoneKeys, samePhone } from "./phone";

interface ContactMatch {
  lead_id: string | null;
  client_id: string | null;
  wedding_id: string | null;
  wedding_date: string | null;
  name: string | null;
  funnel_stage: FunnelStage;
}

const LEAD_STATUS_TO_FUNNEL: Record<string, FunnelStage> = {
  novo: "novo",
  primeiro_contato: "em_conversa",
  aguardando_resposta: "em_conversa",
  em_atendimento: "em_conversa",
  reuniao_agendada: "em_conversa",
  reuniao_realizada: "em_conversa",
  proposta_enviada: "proposta_enviada",
  em_negociacao: "negociando",
  aguardando_decisao: "negociando",
  contrato_enviado: "negociando",
  fechado: "fechado",
  perdido: "perdido",
};

export async function findWeddingForClient(
  supabase: SupabaseClient,
  clientId: string
): Promise<{ id: string; date: string } | null> {
  const { data } = await supabase
    .from("weddings")
    .select("id, date")
    .or(`partner1_id.eq.${clientId},partner2_id.eq.${clientId}`)
    .order("date", { ascending: false });
  if (!data || data.length === 0) return null;
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = [...data].reverse().find((w) => w.date >= today);
  return upcoming || data[0];
}

export async function matchContact(supabase: SupabaseClient, phone: string): Promise<ContactMatch> {
  const empty: ContactMatch = {
    lead_id: null, client_id: null, wedding_id: null, wedding_date: null, name: null, funnel_stage: "novo",
  };

  const { data: clients } = await supabase
    .from("clients")
    .select("id, name, phone, whatsapp, lead_id")
    .order("created_at", { ascending: false });

  const client = (clients || []).find((c) => samePhone(c.whatsapp, phone) || samePhone(c.phone, phone));
  if (client) {
    const wedding = await findWeddingForClient(supabase, client.id);
    return {
      lead_id: client.lead_id || null,
      client_id: client.id,
      wedding_id: wedding?.id || null,
      wedding_date: wedding?.date || null,
      name: client.name,
      funnel_stage: "fechado",
    };
  }

  const { data: leads } = await supabase
    .from("leads")
    .select("id, name, phone, whatsapp, wedding_date, status")
    .order("created_at", { ascending: false });

  const lead = (leads || []).find((l) => samePhone(l.whatsapp, phone) || samePhone(l.phone, phone));
  if (lead) {
    return {
      ...empty,
      lead_id: lead.id,
      wedding_date: lead.wedding_date || null,
      name: lead.name,
      funnel_stage: LEAD_STATUS_TO_FUNNEL[lead.status] || "novo",
    };
  }

  return empty;
}

export async function ensureConversation(
  supabase: SupabaseClient,
  phone: string,
  opts: { contactName?: string | null; createLead: boolean }
): Promise<WhatsAppConversation> {
  const { data: existing } = await supabase
    .from("whatsapp_conversations")
    .select("*")
    .in("phone", phoneKeys(phone))
    .limit(1)
    .maybeSingle();

  if (existing) {
    const conv = existing as WhatsAppConversation;
    const patch: Record<string, unknown> = {};
    if (!conv.contact_name && opts.contactName) patch.contact_name = opts.contactName;
    if (!conv.lead_id && !conv.client_id) {
      const match = await matchContact(supabase, phone);
      if (match.lead_id || match.client_id) {
        Object.assign(patch, {
          lead_id: match.lead_id,
          client_id: match.client_id,
          wedding_id: match.wedding_id,
          wedding_date: conv.wedding_date || match.wedding_date,
          funnel_stage: conv.funnel_stage === "novo" ? match.funnel_stage : conv.funnel_stage,
        });
      } else if (opts.createLead) {
        patch.lead_id = await createLeadForPhone(supabase, phone, opts.contactName || conv.contact_name);
      }
    }
    if (Object.keys(patch).length === 0) return conv;
    const { data: updated } = await supabase
      .from("whatsapp_conversations")
      .update(patch)
      .eq("id", conv.id)
      .select("*")
      .single();
    return (updated as WhatsAppConversation) || conv;
  }

  const match = await matchContact(supabase, phone);
  let leadId = match.lead_id;
  if (!leadId && !match.client_id && opts.createLead) {
    leadId = await createLeadForPhone(supabase, phone, opts.contactName || null);
  }

  await supabase.from("whatsapp_conversations").upsert(
    {
      phone,
      contact_name: opts.contactName || match.name,
      lead_id: leadId,
      client_id: match.client_id,
      wedding_id: match.wedding_id,
      wedding_date: match.wedding_date,
      funnel_stage: match.funnel_stage,
    },
    { onConflict: "phone", ignoreDuplicates: true }
  );

  const { data: created, error } = await supabase
    .from("whatsapp_conversations")
    .select("*")
    .eq("phone", phone)
    .single();
  if (error || !created) throw new Error(`Não foi possível criar a conversa: ${error?.message || "erro"}`);
  return created as WhatsAppConversation;
}

async function createLeadForPhone(
  supabase: SupabaseClient,
  phone: string,
  contactName: string | null | undefined
): Promise<string | null> {
  const { data, error } = await supabase
    .from("leads")
    .insert({
      name: contactName || `WhatsApp ${formatWhatsAppPhone(phone)}`,
      phone,
      whatsapp: phone,
      origin: "whatsapp",
      status: "novo",
      notes: "Lead criado automaticamente pela primeira mensagem no WhatsApp.",
    })
    .select("id")
    .single();
  if (error) {
    console.error("Falha ao criar lead automático:", error.message);
    return null;
  }
  return data.id;
}

export async function refreshConversationAfterMessage(
  supabase: SupabaseClient,
  conversationId: string,
  update: { at: string; preview: string; incoming: boolean }
): Promise<void> {
  const { data: conv } = await supabase
    .from("whatsapp_conversations")
    .select("last_message_at, last_incoming_at")
    .eq("id", conversationId)
    .single();

  const at = new Date(update.at).getTime();
  const isAfter = (value: string | null | undefined) => !value || new Date(value).getTime() <= at;
  const patch: Record<string, unknown> = {};
  if (isAfter(conv?.last_message_at)) {
    patch.last_message_at = update.at;
    patch.last_message_preview = update.preview.slice(0, 160);
  }
  if (update.incoming && isAfter(conv?.last_incoming_at)) {
    patch.last_incoming_at = update.at;
  }
  if (update.incoming) {
    const { count } = await supabase
      .from("whatsapp_messages")
      .select("id", { count: "exact", head: true })
      .eq("conversation_id", conversationId)
      .eq("direction", "incoming")
      .eq("status", "received");
    patch.unread_count = count || 0;
  }
  if (Object.keys(patch).length > 0) {
    await supabase.from("whatsapp_conversations").update(patch).eq("id", conversationId);
  }
}
