import { NextRequest, NextResponse } from "next/server";
import { requeueFailedMessage, retryQueuedMessages } from "@/lib/whatsapp/outbound";
import { isUuid, jsonError, requireService, requireUser } from "@/lib/whatsapp/route-helpers";

export const dynamic = "force-dynamic";

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (!user) return jsonError("Não autorizado", 401);
  const { supabase, error } = requireService();
  if (!supabase) return error;

  const { id } = await params;
  if (!isUuid(id)) return jsonError("Mensagem inválida", 400);

  await requeueFailedMessage(supabase, id);
  await retryQueuedMessages(supabase, 5);

  const { data: message } = await supabase.from("whatsapp_messages").select("*").eq("id", id).single();
  return NextResponse.json({ message });
}
