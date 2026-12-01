import { NextRequest, NextResponse } from "next/server";
import type { WhatsAppTemplate } from "@/types/database";
import { canSend } from "@/lib/whatsapp/graph";
import { sendTemplateToPhone } from "@/lib/whatsapp/reminders";
import { isUuid, jsonError, requireService, requireUser } from "@/lib/whatsapp/route-helpers";

export const dynamic = "force-dynamic";

// One template to one conversation, always triggered by Julis. There is no bulk send.
export async function POST(req: NextRequest) {
  const user = await requireUser();
  if (!user) return jsonError("Não autorizado", 401);
  if (!canSend()) return jsonError("WhatsApp ainda não configurado no Netlify.", 503);

  const { supabase, error } = requireService();
  if (!supabase) return error;

  let body: { conversationId?: string; templateId?: string; variables?: string[]; idempotencyKey?: string };
  try {
    body = await req.json();
  } catch {
    return jsonError("JSON inválido", 400);
  }
  if (!isUuid(body.conversationId) || !isUuid(body.templateId)) return jsonError("Dados inválidos", 400);
  if (!isUuid(body.idempotencyKey)) return jsonError("Chave de envio inválida", 400);

  const [{ data: conv }, { data: tpl }] = await Promise.all([
    supabase.from("whatsapp_conversations").select("id, phone").eq("id", body.conversationId).single(),
    supabase.from("whatsapp_templates").select("*").eq("id", body.templateId).single(),
  ]);
  if (!conv) return jsonError("Conversa não encontrada", 404);
  if (!tpl) return jsonError("Template não encontrado", 404);
  const template = tpl as WhatsAppTemplate;

  if (template.meta_status !== "APPROVED") return jsonError("Este template ainda não foi aprovado pela Meta.", 400);
  if (template.category !== "utility") {
    return jsonError("A Meta classificou este template como marketing (mais caro). Envio bloqueado: revise o texto.", 400);
  }

  const variables = (body.variables || []).map((v) => String(v).trim());
  if (variables.length !== template.variables.length || variables.some((v) => !v)) {
    return jsonError(`Preencha as ${template.variables.length} variáveis do template.`, 400);
  }

  const result = await sendTemplateToPhone(supabase, {
    template,
    phone: conv.phone,
    variables,
    dedupeKey: `manual:${body.idempotencyKey}`,
    mode: "manual",
    sentBy: user.id,
    idempotencyKey: body.idempotencyKey,
  });
  if (!result.ok) return jsonError(result.error || "Falha no envio", 502);
  return NextResponse.json({ ok: true, messageId: result.messageId, estimated_cost_brl: result.cost, warning: result.error });
}
