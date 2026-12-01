import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { FunnelStage, WhatsAppConversation } from "@/types/database";
import { FUNNEL_TO_LEAD_STATUS } from "@/lib/constants";
import { findWeddingForClient } from "@/lib/whatsapp/contacts";
import { canSend, markMessageAsRead } from "@/lib/whatsapp/graph";
import { formatWhatsAppPhone } from "@/lib/whatsapp/phone";
import { isUuid, jsonError } from "@/lib/whatsapp/route-helpers";

export const dynamic = "force-dynamic";

const STAGES: FunnelStage[] = ["novo", "em_conversa", "proposta_enviada", "negociando", "fechado", "perdido"];

interface PatchBody {
  funnel_stage?: FunnelStage;
  wedding_date?: string | null;
  lead_id?: string | null;
  client_id?: string | null;
  wedding_id?: string | null;
  contact_name?: string | null;
  notes?: string | null;
  archived?: boolean;
  create_lead?: boolean;
  mark_read?: boolean;
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return jsonError("Não autorizado", 401);

  const { id } = await params;
  if (!isUuid(id)) return jsonError("Conversa inválida", 400);

  let body: PatchBody;
  try {
    body = await req.json();
  } catch {
    return jsonError("JSON inválido", 400);
  }

  const { data: current } = await supabase.from("whatsapp_conversations").select("*").eq("id", id).single();
  if (!current) return jsonError("Conversa não encontrada", 404);
  const conv = current as WhatsAppConversation;

  const patch: Record<string, unknown> = {};

  if (body.funnel_stage !== undefined) {
    if (!STAGES.includes(body.funnel_stage)) return jsonError("Etapa do funil inválida", 400);
    patch.funnel_stage = body.funnel_stage;
  }
  if (body.wedding_date !== undefined) {
    if (body.wedding_date && !/^\d{4}-\d{2}-\d{2}$/.test(body.wedding_date)) return jsonError("Data inválida", 400);
    patch.wedding_date = body.wedding_date || null;
  }
  for (const key of ["lead_id", "client_id", "wedding_id"] as const) {
    if (body[key] !== undefined) {
      if (body[key] !== null && !isUuid(body[key])) return jsonError(`${key} inválido`, 400);
      patch[key] = body[key];
    }
  }
  if (body.contact_name !== undefined) patch.contact_name = body.contact_name?.trim() || null;
  if (body.notes !== undefined) patch.notes = body.notes;
  if (body.archived !== undefined) patch.archived = !!body.archived;

  if (body.client_id && body.wedding_id === undefined) {
    const wedding = await findWeddingForClient(supabase, body.client_id);
    if (wedding) {
      patch.wedding_id = wedding.id;
      if (!conv.wedding_date && body.wedding_date === undefined) patch.wedding_date = wedding.date;
    }
  }

  if (body.create_lead && !conv.lead_id) {
    const { data: lead, error } = await supabase
      .from("leads")
      .insert({
        name: conv.contact_name || `WhatsApp ${formatWhatsAppPhone(conv.phone)}`,
        phone: conv.phone,
        whatsapp: conv.phone,
        origin: "whatsapp",
        status: FUNNEL_TO_LEAD_STATUS[(patch.funnel_stage as string) || conv.funnel_stage] || "novo",
        wedding_date: (patch.wedding_date as string | null | undefined) ?? conv.wedding_date,
      })
      .select("id")
      .single();
    if (error) return jsonError(`Erro ao criar lead: ${error.message}`, 500);
    patch.lead_id = lead.id;
  }

  if (body.mark_read) patch.unread_count = 0;

  const { data: updated, error: updateError } = await supabase
    .from("whatsapp_conversations")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();
  if (updateError) return jsonError(`Erro ao salvar: ${updateError.message}`, 500);
  const next = updated as WhatsAppConversation;

  // Keep the CRM lead in sync with what Julis changes in the inbox.
  if (next.lead_id && (body.funnel_stage !== undefined || body.wedding_date !== undefined)) {
    const leadPatch: Record<string, unknown> = {};
    if (body.funnel_stage !== undefined) leadPatch.status = FUNNEL_TO_LEAD_STATUS[next.funnel_stage];
    if (body.wedding_date !== undefined) leadPatch.wedding_date = next.wedding_date;
    await supabase.from("leads").update(leadPatch).eq("id", next.lead_id);
  }

  if (body.mark_read) {
    const { data: unread } = await supabase
      .from("whatsapp_messages")
      .select("id, wamid")
      .eq("conversation_id", id)
      .eq("direction", "incoming")
      .eq("status", "received")
      .order("created_at", { ascending: false });
    if (unread && unread.length > 0) {
      await supabase.from("whatsapp_messages").update({ status: "read" }).in("id", unread.map((m) => m.id));
      const latest = unread.find((m) => m.wamid)?.wamid;
      if (latest && canSend()) {
        await markMessageAsRead(latest).catch(() => undefined);
      }
    }
  }

  return NextResponse.json({ conversation: next });
}
