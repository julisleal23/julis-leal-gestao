import type { SupabaseClient } from "@supabase/supabase-js";
import { ensureConversation, refreshConversationAfterMessage } from "./contacts";
import { normalizePhone, phoneKeys } from "./phone";
import { costFromMetaPricing, loadPricing, type WhatsAppPricing } from "./pricing";

interface MetaMedia { id?: string; mime_type?: string; caption?: string; filename?: string; voice?: boolean }

export interface MetaMessage {
  id: string;
  from: string;
  to?: string;
  timestamp: string;
  type: string;
  text?: { body?: string };
  image?: MetaMedia;
  video?: MetaMedia;
  audio?: MetaMedia;
  document?: MetaMedia;
  sticker?: MetaMedia;
  location?: { latitude?: number; longitude?: number; name?: string; address?: string };
  button?: { text?: string };
  interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } };
  reaction?: { emoji?: string; message_id?: string };
  history_context?: { status?: string };
}

interface MetaStatus {
  id: string;
  status: string;
  timestamp?: string;
  recipient_id?: string;
  pricing?: { billable?: boolean; category?: string; pricing_model?: string; type?: string };
  errors?: { code?: number; title?: string; message?: string; error_data?: { details?: string } }[];
}

interface ChangeValue {
  messaging_product?: string;
  metadata?: { display_phone_number?: string; phone_number_id?: string };
  contacts?: { wa_id: string; profile?: { name?: string } }[];
  messages?: MetaMessage[];
  statuses?: MetaStatus[];
  message_echoes?: MetaMessage[];
  history?: { threads?: { id: string; messages?: MetaMessage[] }[] }[];
  state_sync?: { type?: string; action?: string; contact?: { full_name?: string; first_name?: string; phone_number?: string } }[];
  event?: string;
  message_template_id?: number | string;
  message_template_name?: string;
  reason?: string;
  new_category?: string;
}

export interface WebhookPayload {
  object?: string;
  entry?: { id: string; changes?: { field: string; value: ChangeValue }[] }[];
}

const STATUS_RANK: Record<string, number> = { queued: 0, sent: 1, delivered: 2, read: 3 };

export const KNOWN_TEMPLATE_STATUSES = new Set([
  "PENDING", "APPROVED", "REJECTED", "PAUSED", "DISABLED", "IN_APPEAL", "FLAGGED",
]);

function describeMessage(msg: MetaMessage): { body: string; type: string; media: MetaMedia | null } {
  switch (msg.type) {
    case "text":
      return { body: msg.text?.body || "", type: "text", media: null };
    case "image":
      return { body: msg.image?.caption || "[Imagem]", type: "image", media: msg.image || null };
    case "video":
      return { body: msg.video?.caption || "[Vídeo]", type: "video", media: msg.video || null };
    case "audio":
      return { body: msg.audio?.voice ? "[Mensagem de voz]" : "[Áudio]", type: "audio", media: msg.audio || null };
    case "document":
      return {
        body: msg.document?.caption || `[Documento] ${msg.document?.filename || ""}`.trim(),
        type: "document",
        media: msg.document || null,
      };
    case "sticker":
      return { body: "[Figurinha]", type: "sticker", media: msg.sticker || null };
    case "location": {
      const loc = msg.location;
      return { body: `[Localização] ${loc?.name || ""} ${loc?.latitude ?? ""},${loc?.longitude ?? ""}`.trim(), type: "location", media: null };
    }
    case "contacts":
      return { body: "[Contato compartilhado]", type: "contacts", media: null };
    case "button":
      return { body: msg.button?.text || "[Botão]", type: "button", media: null };
    case "interactive":
      return {
        body: msg.interactive?.button_reply?.title || msg.interactive?.list_reply?.title || "[Resposta interativa]",
        type: "interactive",
        media: null,
      };
    case "reaction":
      return { body: `[Reação ${msg.reaction?.emoji || ""}]`.trim(), type: "reaction", media: null };
    default:
      return { body: "[Mensagem não suportada]", type: msg.type || "unsupported", media: null };
  }
}

function toIso(timestamp: string | undefined): string {
  const seconds = Number(timestamp);
  return Number.isFinite(seconds) && seconds > 0 ? new Date(seconds * 1000).toISOString() : new Date().toISOString();
}

async function insertMessage(
  supabase: SupabaseClient,
  row: Record<string, unknown>
): Promise<boolean> {
  const { data, error } = await supabase
    .from("whatsapp_messages")
    .upsert(row, { onConflict: "wamid", ignoreDuplicates: true })
    .select("id");
  if (error) throw new Error(`Erro ao gravar mensagem ${row.wamid}: ${error.message}`);
  return (data?.length || 0) > 0;
}

async function handleIncoming(supabase: SupabaseClient, value: ChangeValue) {
  for (const msg of value.messages || []) {
    const phone = normalizePhone(msg.from);
    const contactName =
      value.contacts?.find((c) => phoneKeys(c.wa_id).includes(phone))?.profile?.name || null;
    const conversation = await ensureConversation(supabase, phone, { contactName, createLead: true });
    const { body, type, media } = describeMessage(msg);
    const at = toIso(msg.timestamp);

    const isNew = await insertMessage(supabase, {
      wamid: msg.id,
      phone,
      direction: "incoming",
      body,
      message_type: type,
      media_type: media?.mime_type || null,
      source: "api",
      status: type === "reaction" ? "read" : "received",
      lead_id: conversation.lead_id,
      client_id: conversation.client_id,
      conversation_id: conversation.id,
      metadata: {
        contact_name: contactName,
        timestamp: msg.timestamp,
        ...(media?.id && { media_id: media.id, filename: media.filename }),
        ...(msg.reaction?.message_id && { reaction_to: msg.reaction.message_id }),
      },
      created_at: at,
    });

    if (isNew && type !== "reaction") {
      await refreshConversationAfterMessage(supabase, conversation.id, { at, preview: body, incoming: true });
    }
  }
}

async function handleStatuses(supabase: SupabaseClient, value: ChangeValue, pricing: WhatsAppPricing) {
  for (const status of value.statuses || []) {
    const { data: current } = await supabase
      .from("whatsapp_messages")
      .select("id, status")
      .eq("wamid", status.id)
      .maybeSingle();
    if (!current) continue;

    const patch: Record<string, unknown> = {};
    if (status.status === "failed") {
      const err = status.errors?.[0];
      patch.status = "failed";
      patch.error_code = err?.code != null ? String(err.code) : null;
      patch.error_message = [err?.title || err?.message, err?.error_data?.details].filter(Boolean).join(" — ") || "Falha na entrega";
    } else if ((STATUS_RANK[status.status] ?? -1) > (STATUS_RANK[current.status] ?? -1)) {
      patch.status = status.status;
    }

    if (status.pricing) {
      patch.pricing_category = status.pricing.category?.toLowerCase() || null;
      patch.billable = status.pricing.billable ?? null;
      const cost = costFromMetaPricing(pricing, status.pricing.category, status.pricing.billable);
      if (cost !== null) patch.estimated_cost_brl = cost;
    }

    if (Object.keys(patch).length > 0) {
      await supabase.from("whatsapp_messages").update(patch).eq("id", current.id);
    }
  }
}

// Coexistence: messages Julis sends from the WhatsApp Business app on her phone.
async function handleEchoes(supabase: SupabaseClient, value: ChangeValue) {
  for (const msg of value.message_echoes || []) {
    if (!msg.to) continue;
    const phone = normalizePhone(msg.to);
    const conversation = await ensureConversation(supabase, phone, { createLead: false });
    const { body, type, media } = describeMessage(msg);
    const at = toIso(msg.timestamp);
    const isNew = await insertMessage(supabase, {
      wamid: msg.id,
      phone,
      direction: "outgoing",
      body,
      message_type: type,
      media_type: media?.mime_type || null,
      source: "app",
      status: "sent",
      estimated_cost_brl: 0,
      lead_id: conversation.lead_id,
      client_id: conversation.client_id,
      conversation_id: conversation.id,
      metadata: { timestamp: msg.timestamp, ...(media?.id && { media_id: media.id, filename: media.filename }) },
      created_at: at,
    });
    if (isNew) {
      await refreshConversationAfterMessage(supabase, conversation.id, { at, preview: body, incoming: false });
    }
  }
}

// Coexistence: one-time import of up to 6 months of chats from the phone.
async function handleHistory(supabase: SupabaseClient, value: ChangeValue) {
  for (const chunk of value.history || []) {
    for (const thread of chunk.threads || []) {
      const customer = normalizePhone(thread.id);
      if (!customer || !thread.messages?.length) continue;
      const conversation = await ensureConversation(supabase, customer, { createLead: false });
      let lastAt = "";
      let lastBody = "";
      let lastIncomingAt = "";
      for (const msg of thread.messages) {
        const incoming = phoneKeys(msg.from).includes(customer);
        const { body, type, media } = describeMessage(msg);
        const at = toIso(msg.timestamp);
        const historyStatus = msg.history_context?.status?.toLowerCase();
        await insertMessage(supabase, {
          wamid: msg.id,
          phone: customer,
          direction: incoming ? "incoming" : "outgoing",
          body,
          message_type: type,
          media_type: media?.mime_type || null,
          source: "history",
          status: incoming ? "read" : historyStatus === "delivered" || historyStatus === "read" ? historyStatus : "sent",
          estimated_cost_brl: 0,
          lead_id: conversation.lead_id,
          client_id: conversation.client_id,
          conversation_id: conversation.id,
          metadata: { timestamp: msg.timestamp, imported: true, ...(media?.id && { media_id: media.id }) },
          created_at: at,
        });
        if (at > lastAt) { lastAt = at; lastBody = body; }
        if (incoming && at > lastIncomingAt) lastIncomingAt = at;
      }
      if (lastAt) {
        await refreshConversationAfterMessage(supabase, conversation.id, { at: lastAt, preview: lastBody, incoming: false });
      }
      if (lastIncomingAt) {
        const { data: conv } = await supabase
          .from("whatsapp_conversations").select("last_incoming_at").eq("id", conversation.id).single();
        if (!conv?.last_incoming_at || new Date(conv.last_incoming_at) < new Date(lastIncomingAt)) {
          await supabase.from("whatsapp_conversations").update({ last_incoming_at: lastIncomingAt }).eq("id", conversation.id);
        }
      }
    }
  }
}

async function handleContactSync(supabase: SupabaseClient, value: ChangeValue) {
  for (const item of value.state_sync || []) {
    if (item.type !== "contact" || item.action === "remove" || !item.contact?.phone_number) continue;
    const name = item.contact.full_name || item.contact.first_name;
    if (!name) continue;
    await supabase
      .from("whatsapp_conversations")
      .update({ contact_name: name })
      .in("phone", phoneKeys(item.contact.phone_number))
      .is("contact_name", null);
  }
}

async function handleTemplateStatus(supabase: SupabaseClient, value: ChangeValue) {
  if (!value.message_template_name || !value.event) return;
  const event = value.event.toUpperCase();
  const status = event === "REINSTATED" ? "APPROVED" : event;
  if (!KNOWN_TEMPLATE_STATUSES.has(status)) return;
  const patch: Record<string, unknown> = {
    meta_status: status,
    meta_template_id: value.message_template_id != null ? String(value.message_template_id) : undefined,
  };
  if (status === "REJECTED") patch.meta_rejection_reason = value.reason || null;
  if (status !== "APPROVED") patch.automation_enabled = false;
  await supabase.from("whatsapp_templates").update(patch).eq("name", value.message_template_name);
}

async function handleTemplateCategory(supabase: SupabaseClient, value: ChangeValue) {
  if (!value.message_template_name || !value.new_category) return;
  const category = value.new_category.toLowerCase();
  await supabase
    .from("whatsapp_templates")
    .update({ category, ...(category !== "utility" && { automation_enabled: false }) })
    .eq("name", value.message_template_name);
}

export async function processWebhookPayload(supabase: SupabaseClient, payload: WebhookPayload): Promise<void> {
  const pricing = await loadPricing(supabase);
  for (const entry of payload.entry || []) {
    for (const change of entry.changes || []) {
      const value = change.value || {};
      switch (change.field) {
        case "messages":
          await handleIncoming(supabase, value);
          await handleStatuses(supabase, value, pricing);
          break;
        case "smb_message_echoes":
          await handleEchoes(supabase, value);
          break;
        case "history":
          await handleHistory(supabase, value);
          break;
        case "smb_app_state_sync":
          await handleContactSync(supabase, value);
          break;
        case "message_template_status_update":
          await handleTemplateStatus(supabase, value);
          break;
        case "template_category_update":
          await handleTemplateCategory(supabase, value);
          break;
      }
    }
  }
}
