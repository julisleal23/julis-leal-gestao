import { NextRequest, NextResponse } from "next/server";
import type { WhatsAppConversation } from "@/types/database";
import { canSend, documentPayload, textPayload, type OutboundPayload } from "@/lib/whatsapp/graph";
import { countServiceMessagesThisMonth, estimateCost, isWindowOpen, loadPricing } from "@/lib/whatsapp/pricing";
import { sendAndRecord } from "@/lib/whatsapp/outbound";
import { ensureConversation } from "@/lib/whatsapp/contacts";
import { normalizePhone } from "@/lib/whatsapp/phone";
import {
  MATERIALS_BUCKET, MATERIALS_SETTINGS_KEY, parseMaterials, type MaterialKey,
} from "@/lib/whatsapp/materials";
import { isUuid, jsonError, requireService, requireUser } from "@/lib/whatsapp/route-helpers";

export const dynamic = "force-dynamic";

const MAX_MESSAGE_LENGTH = 4096;

export async function POST(req: NextRequest) {
  const user = await requireUser();
  if (!user) return jsonError("Não autorizado", 401);

  if (!canSend()) {
    return jsonError(
      "WhatsApp ainda não configurado: faltam WHATSAPP_ACCESS_TOKEN e/ou WHATSAPP_PHONE_NUMBER_ID no Netlify.",
      503,
      { code: "not_configured" }
    );
  }

  const { supabase, error } = requireService();
  if (!supabase) return error;

  let body: {
    conversationId?: string; text?: string; material?: MaterialKey; idempotencyKey?: string;
    to?: string; message?: string;
  };
  try {
    body = await req.json();
  } catch {
    return jsonError("JSON inválido", 400);
  }

  if (!body.conversationId && body.to) {
    const conv = await ensureConversation(supabase, normalizePhone(body.to), { createLead: false });
    body.conversationId = conv.id;
    body.text = body.text ?? body.message;
  }
  if (!isUuid(body.conversationId)) return jsonError("Conversa inválida", 400);

  const { data: conversation } = await supabase
    .from("whatsapp_conversations")
    .select("*")
    .eq("id", body.conversationId)
    .single();
  if (!conversation) return jsonError("Conversa não encontrada", 404);
  const conv = conversation as WhatsAppConversation;

  if (!isWindowOpen(conv.last_incoming_at)) {
    return jsonError(
      "A janela de 24h está fechada (a cliente não escreveu nas últimas 24 horas). Para falar com ela agora, use um template de utilidade aprovado.",
      409,
      { code: "window_closed" }
    );
  }

  let payload: OutboundPayload;
  let displayBody: string;
  let messageType: string;
  const metadata: Record<string, unknown> = {};

  if (body.material) {
    const { data: setting } = await supabase
      .from("settings").select("value").eq("key", MATERIALS_SETTINGS_KEY).maybeSingle();
    const material = parseMaterials(setting?.value)[body.material];
    if (!material || material.kind !== "pdf") return jsonError("Material inválido", 400);

    let link = material.url || null;
    if (material.path) {
      const { data: signed } = await supabase.storage
        .from(MATERIALS_BUCKET)
        .createSignedUrl(material.path, 60 * 60 * 24);
      link = signed?.signedUrl || null;
    }
    if (!link) return jsonError(`Envie o arquivo de "${material.label}" em Configurações > Integrações > WhatsApp.`, 400);

    const caption = (body.text || material.message || "").slice(0, 1024);
    const filename = material.filename || `${body.material}.pdf`;
    payload = documentPayload(link, filename, caption || undefined);
    displayBody = caption ? `[Documento] ${filename}\n${caption}` : `[Documento] ${filename}`;
    messageType = "document";
    metadata.material = body.material;
    metadata.filename = filename;
  } else {
    const text = (body.text || "").trim();
    if (!text) return jsonError("Mensagem vazia", 400);
    if (text.length > MAX_MESSAGE_LENGTH) {
      return jsonError(`Mensagem muito longa (máx. ${MAX_MESSAGE_LENGTH} caracteres)`, 400);
    }
    payload = textPayload(text);
    displayBody = text;
    messageType = "text";
  }

  const [pricing, serviceCount] = await Promise.all([
    loadPricing(supabase),
    countServiceMessagesThisMonth(supabase),
  ]);
  const { category, cost } = estimateCost({
    kind: "free_form", windowOpen: true, serviceCountThisMonth: serviceCount, pricing,
  });

  try {
    const result = await sendAndRecord(supabase, {
      conversation: conv,
      payload,
      body: displayBody,
      messageType,
      pricingCategory: category,
      estimatedCost: cost,
      idempotencyKey: body.idempotencyKey || null,
      sentBy: user.id,
      metadata,
    });
    if (result.error && result.message.status === "failed") {
      return jsonError(result.error, 502, { message: result.message });
    }
    return NextResponse.json({ message: result.message, duplicate: result.duplicate, warning: result.error });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Erro ao enviar", 500);
  }
}
