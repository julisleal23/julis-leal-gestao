import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { fetchTemplatesFromMeta } from "@/lib/whatsapp/graph";
import { jsonError } from "@/lib/whatsapp/route-helpers";
import { KNOWN_TEMPLATE_STATUSES } from "@/lib/whatsapp/webhook-processor";

export const dynamic = "force-dynamic";

export async function POST() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return jsonError("Não autorizado", 401);

  try {
    const remote = await fetchTemplatesFromMeta();
    const { data: local } = await supabase.from("whatsapp_templates").select("id, name, language");
    let updated = 0;
    for (const t of local || []) {
      const match = remote.find((r) => r.name === t.name && r.language === t.language) || remote.find((r) => r.name === t.name);
      if (!match) continue;
      const status = match.status.toUpperCase();
      const category = match.category.toLowerCase();
      await supabase
        .from("whatsapp_templates")
        .update({
          meta_status: KNOWN_TEMPLATE_STATUSES.has(status) ? status : "PENDING",
          meta_template_id: match.id,
          category,
          meta_rejection_reason: match.rejected_reason && match.rejected_reason !== "NONE" ? match.rejected_reason : null,
          ...((status !== "APPROVED" || category !== "utility") && { automation_enabled: false }),
        })
        .eq("id", t.id);
      updated++;
    }
    return NextResponse.json({ updated, remote: remote.length });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Erro ao consultar a Meta", 502);
  }
}
