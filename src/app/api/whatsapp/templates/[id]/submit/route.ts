import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { WhatsAppTemplate } from "@/types/database";
import { submitTemplateToMeta } from "@/lib/whatsapp/graph";
import { isUuid, jsonError } from "@/lib/whatsapp/route-helpers";
import { KNOWN_TEMPLATE_STATUSES } from "@/lib/whatsapp/webhook-processor";

export const dynamic = "force-dynamic";

// Submitting is Julis's approval of the text; Meta then reviews it as a UTILITY template.
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return jsonError("Não autorizado", 401);

  const { id } = await params;
  if (!isUuid(id)) return jsonError("Template inválido", 400);

  const { data } = await supabase.from("whatsapp_templates").select("*").eq("id", id).single();
  if (!data) return jsonError("Template não encontrado", 404);
  const template = data as WhatsAppTemplate;
  if (template.meta_status !== "nao_enviado" && template.meta_status !== "REJECTED") {
    return jsonError("Este template já foi enviado para a Meta.", 409);
  }

  try {
    const result = await submitTemplateToMeta({
      name: template.name,
      language: template.language,
      category: "utility",
      body: template.body,
      examples: template.variables.map((v) => v.example),
    });
    const status = (result.status || "PENDING").toUpperCase();
    const { data: updated } = await supabase
      .from("whatsapp_templates")
      .update({
        meta_status: KNOWN_TEMPLATE_STATUSES.has(status) ? status : "PENDING",
        meta_template_id: result.id,
        meta_rejection_reason: null,
        category: (result.category || "UTILITY").toLowerCase(),
        approved_by_julis: true,
        approved_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .single();
    return NextResponse.json({ template: updated });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Erro ao enviar para a Meta", 502);
  }
}
