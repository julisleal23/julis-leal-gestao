import type { SupabaseClient } from "@supabase/supabase-js";
import type { WhatsAppConversation, WhatsAppMessage, WhatsAppPricingCategory } from "@/types/database";
import { sendWhatsAppMessage, WhatsAppApiError, type OutboundPayload } from "./graph";
import { isWindowOpen } from "./pricing";
import { refreshConversationAfterMessage } from "./contacts";

export const MAX_SEND_ATTEMPTS = 5;
const BACKOFF_MINUTES = [1, 5, 15, 60, 180];

export function nextRetryAt(attempts: number): string {
  const minutes = BACKOFF_MINUTES[Math.min(attempts - 1, BACKOFF_MINUTES.length - 1)] || 1;
  return new Date(Date.now() + minutes * 60_000).toISOString();
}

export interface SendResult {
  message: WhatsAppMessage;
  duplicate: boolean;
  error: string | null;
}

export async function sendAndRecord(
  supabase: SupabaseClient,
  params: {
    conversation: WhatsAppConversation;
    payload: OutboundPayload;
    body: string;
    messageType: string;
    pricingCategory: WhatsAppPricingCategory;
    estimatedCost: number;
    idempotencyKey?: string | null;
    templateId?: string | null;
    templateName?: string | null;
    sentBy?: string | null;
    metadata?: Record<string, unknown>;
  }
): Promise<SendResult> {
  const { conversation } = params;

  const { data: inserted, error: insertError } = await supabase
    .from("whatsapp_messages")
    .insert({
      phone: conversation.phone,
      direction: "outgoing",
      body: params.body,
      message_type: params.messageType,
      source: "api",
      status: "queued",
      conversation_id: conversation.id,
      lead_id: conversation.lead_id,
      client_id: conversation.client_id,
      template_id: params.templateId || null,
      template_name: params.templateName || null,
      pricing_category: params.pricingCategory,
      estimated_cost_brl: params.estimatedCost,
      payload: params.payload,
      idempotency_key: params.idempotencyKey || null,
      sent_by: params.sentBy || null,
      metadata: params.metadata || {},
    })
    .select("*")
    .single();

  if (insertError) {
    if (insertError.code === "23505" && params.idempotencyKey) {
      const { data: existing } = await supabase
        .from("whatsapp_messages")
        .select("*")
        .eq("idempotency_key", params.idempotencyKey)
        .single();
      if (existing) return { message: existing as WhatsAppMessage, duplicate: true, error: null };
    }
    throw new Error(`Erro ao registrar mensagem: ${insertError.message}`);
  }

  const row = inserted as WhatsAppMessage;
  const result = await attemptSend(supabase, row, conversation.phone, params.payload);

  if (result.status === "sent") {
    await refreshConversationAfterMessage(supabase, conversation.id, {
      at: row.created_at,
      preview: params.body,
      incoming: false,
    });
    if (conversation.funnel_stage === "novo") {
      await supabase.from("whatsapp_conversations").update({ funnel_stage: "em_conversa" }).eq("id", conversation.id);
    }
  }

  return { message: { ...row, ...result.patch } as WhatsAppMessage, duplicate: false, error: result.error };
}

async function attemptSend(
  supabase: SupabaseClient,
  row: Pick<WhatsAppMessage, "id" | "attempts">,
  to: string,
  payload: OutboundPayload
): Promise<{ status: string; patch: Record<string, unknown>; error: string | null }> {
  const attempts = (row.attempts || 0) + 1;
  let patch: Record<string, unknown>;
  let error: string | null = null;

  try {
    const wamid = await sendWhatsAppMessage(to, payload);
    patch = { status: "sent", wamid, attempts, next_retry_at: null, error_code: null, error_message: null };
  } catch (err) {
    const apiErr = err instanceof WhatsAppApiError ? err : null;
    error = err instanceof Error ? err.message : "Erro ao enviar";
    const retry = apiErr?.retryable && attempts < MAX_SEND_ATTEMPTS;
    patch = {
      status: retry ? "queued" : "failed",
      attempts,
      next_retry_at: retry ? nextRetryAt(attempts) : null,
      error_code: apiErr?.code != null ? String(apiErr.code) : null,
      error_message: retry ? `${error} (nova tentativa automática)` : error,
    };
  }

  await supabase.from("whatsapp_messages").update(patch).eq("id", row.id);
  return { status: patch.status as string, patch, error };
}

export async function retryQueuedMessages(supabase: SupabaseClient, limit = 20): Promise<number> {
  const { data: queued } = await supabase
    .from("whatsapp_messages")
    .select("id, attempts, phone, payload, message_type, conversation_id")
    .eq("status", "queued")
    .eq("direction", "outgoing")
    .lte("next_retry_at", new Date().toISOString())
    .order("next_retry_at", { ascending: true })
    .limit(limit);

  let processed = 0;
  for (const msg of queued || []) {
    if (!msg.payload) {
      await supabase.from("whatsapp_messages")
        .update({ status: "failed", error_message: "Mensagem sem conteúdo para reenviar" })
        .eq("id", msg.id);
      continue;
    }
    if (msg.message_type !== "template" && msg.conversation_id) {
      const { data: conv } = await supabase
        .from("whatsapp_conversations").select("last_incoming_at").eq("id", msg.conversation_id).single();
      if (!isWindowOpen(conv?.last_incoming_at)) {
        await supabase.from("whatsapp_messages")
          .update({ status: "failed", next_retry_at: null, error_message: "A janela de 24h fechou antes do reenvio. Use um template de utilidade." })
          .eq("id", msg.id);
        continue;
      }
    }
    await attemptSend(supabase, msg, msg.phone, msg.payload as OutboundPayload);
    processed++;
  }
  return processed;
}

export async function requeueFailedMessage(supabase: SupabaseClient, messageId: string): Promise<void> {
  await supabase
    .from("whatsapp_messages")
    .update({ status: "queued", next_retry_at: new Date().toISOString(), attempts: 0 })
    .eq("id", messageId)
    .eq("status", "failed");
}
