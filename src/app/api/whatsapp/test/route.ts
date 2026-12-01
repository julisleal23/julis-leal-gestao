import { NextRequest, NextResponse } from "next/server";
import { canSend, getPhoneNumberInfo, templatePayload, textPayload } from "@/lib/whatsapp/graph";
import { ensureConversation } from "@/lib/whatsapp/contacts";
import { normalizePhone } from "@/lib/whatsapp/phone";
import { countServiceMessagesThisMonth, estimateCost, isWindowOpen, loadPricing } from "@/lib/whatsapp/pricing";
import { sendAndRecord } from "@/lib/whatsapp/outbound";
import { jsonError, requireService, requireUser } from "@/lib/whatsapp/route-helpers";

export const dynamic = "force-dynamic";

// "connection": reads the number's profile from Meta (free, sends nothing).
// "message": sends one test message to a number Julis types in.
export async function POST(req: NextRequest) {
  const user = await requireUser();
  if (!user) return jsonError("Não autorizado", 401);
  if (!canSend()) return jsonError("Faltam WHATSAPP_ACCESS_TOKEN e/ou WHATSAPP_PHONE_NUMBER_ID no Netlify.", 503);

  let body: { mode?: "connection" | "message"; to?: string };
  try {
    body = await req.json();
  } catch {
    return jsonError("JSON inválido", 400);
  }

  if (body.mode !== "message") {
    try {
      const phone = await getPhoneNumberInfo();
      return NextResponse.json({ ok: true, phone });
    } catch (err) {
      return jsonError(err instanceof Error ? err.message : "Falha ao falar com a Meta", 502);
    }
  }

  const to = normalizePhone(body.to);
  if (!/^\d{12,15}$/.test(to)) return jsonError("Digite o número com DDD, por exemplo (11) 98765-4321", 400);

  const { supabase, error } = requireService();
  if (!supabase) return error;

  const conversation = await ensureConversation(supabase, to, { createLead: false });
  const windowOpen = isWindowOpen(conversation.last_incoming_at);
  const [pricing, serviceCount] = await Promise.all([loadPricing(supabase), countServiceMessagesThisMonth(supabase)]);

  // Outside the 24h window only templates are delivered; hello_world exists in every new WhatsApp account.
  const payload = windowOpen
    ? textPayload("Mensagem de teste do sistema Julis Leal Gestão. A integração com o WhatsApp está funcionando.")
    : templatePayload("hello_world", "en_US", []);
  const { category, cost } = windowOpen
    ? estimateCost({ kind: "free_form", windowOpen, serviceCountThisMonth: serviceCount, pricing })
    : estimateCost({ kind: "template", templateCategory: "utility", windowOpen, serviceCountThisMonth: serviceCount, pricing });

  const result = await sendAndRecord(supabase, {
    conversation,
    payload,
    body: windowOpen ? "Mensagem de teste do sistema Julis Leal Gestão." : "[Template de teste hello_world]",
    messageType: windowOpen ? "text" : "template",
    pricingCategory: category,
    estimatedCost: cost,
    templateName: windowOpen ? null : "hello_world",
    sentBy: user.id,
    metadata: { test: true },
  });

  if (result.message.status === "failed") return jsonError(result.error || "Falha no envio", 502);
  return NextResponse.json({
    ok: true,
    used_template: !windowOpen,
    estimated_cost_brl: cost,
    status: result.message.status,
    warning: result.error,
  });
}
