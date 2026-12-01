import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { WhatsAppTemplate } from "@/types/database";
import { isUuid, jsonError } from "@/lib/whatsapp/route-helpers";
import { validateTemplateInput } from "@/lib/whatsapp/template-validation";

export const dynamic = "force-dynamic";

const EDITABLE_STATUSES = new Set(["nao_enviado", "REJECTED"]);

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return jsonError("Não autorizado", 401);

  const { id } = await params;
  if (!isUuid(id)) return jsonError("Template inválido", 400);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return jsonError("JSON inválido", 400);
  }

  const { data: current } = await supabase.from("whatsapp_templates").select("*").eq("id", id).single();
  if (!current) return jsonError("Template não encontrado", 404);
  const template = current as WhatsAppTemplate;

  const contentChange = body.body !== undefined || body.variables !== undefined || body.name !== undefined || body.language !== undefined;
  if (contentChange && !EDITABLE_STATUSES.has(template.meta_status)) {
    return jsonError("Este template já foi enviado para a Meta. Para mudar o texto, crie um template novo.", 409);
  }

  const parsed = validateTemplateInput(
    {
      ...body,
      ...(body.body !== undefined && body.variables === undefined && { variables: template.variables }),
      ...(body.variables !== undefined && body.body === undefined && { body: template.body }),
    },
    false
  );
  if ("error" in parsed) return jsonError(parsed.error, 400);

  const patch: Record<string, unknown> = { ...parsed.value };
  if (contentChange) {
    Object.assign(patch, { meta_status: "nao_enviado", approved_by_julis: false, approved_at: null, automation_enabled: false });
  }

  if (body.approved_by_julis !== undefined) {
    patch.approved_by_julis = !!body.approved_by_julis;
    patch.approved_at = body.approved_by_julis ? new Date().toISOString() : null;
    if (!body.approved_by_julis) patch.automation_enabled = false;
  }

  if (body.automation_enabled !== undefined) {
    const next = { ...template, ...patch } as WhatsAppTemplate;
    if (body.automation_enabled) {
      if (next.trigger_type === "manual") return jsonError("Templates manuais não têm automação.", 400);
      if (next.category !== "utility") return jsonError("Só templates de utilidade podem ser automáticos.", 400);
      if (next.meta_status !== "APPROVED") return jsonError("A Meta ainda não aprovou este template.", 400);
      if (!next.approved_by_julis) return jsonError("Aprove o texto do template antes de ligar a automação.", 400);
    }
    patch.automation_enabled = !!body.automation_enabled;
  }

  const { data: updated, error } = await supabase
    .from("whatsapp_templates")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();
  if (error) return jsonError(error.message, 400);
  return NextResponse.json({ template: updated });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return jsonError("Não autorizado", 401);

  const { id } = await params;
  if (!isUuid(id)) return jsonError("Template inválido", 400);

  const { data: current } = await supabase.from("whatsapp_templates").select("meta_status").eq("id", id).single();
  if (!current) return jsonError("Template não encontrado", 404);
  if (!EDITABLE_STATUSES.has(current.meta_status)) {
    return jsonError("Template já enviado para a Meta: desligue a automação em vez de excluir.", 409);
  }
  const { error } = await supabase.from("whatsapp_templates").delete().eq("id", id);
  if (error) return jsonError(error.message, 400);
  return NextResponse.json({ ok: true });
}
