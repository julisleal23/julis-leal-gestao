import { NextResponse } from "next/server";
import type { WhatsAppTemplate } from "@/types/database";
import { computeDueReminders, isTemplateAutomatable, renderTemplate } from "@/lib/whatsapp/reminders";
import { jsonError, requireService, requireUser } from "@/lib/whatsapp/route-helpers";

export const dynamic = "force-dynamic";

// Preview of what the daily job would send today (nothing is sent here).
export async function GET() {
  const user = await requireUser();
  if (!user) return jsonError("Não autorizado", 401);
  const { supabase, error } = requireService();
  if (!supabase) return error;

  const { data: templates } = await supabase.from("whatsapp_templates").select("*").neq("trigger_type", "manual");
  const due = await computeDueReminders(supabase, (templates || []) as WhatsAppTemplate[]);

  return NextResponse.json({
    reminders: due.map((r) => ({
      template_id: r.template.id,
      template_label: r.template.label,
      automatic: isTemplateAutomatable(r.template),
      contact_name: r.contactName,
      phone: r.phone,
      description: r.description,
      preview: renderTemplate(r.template.body, r.variables),
      skip_reason: r.skipReason,
    })),
  });
}
