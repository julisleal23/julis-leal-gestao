import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { checkDateAvailability } from "@/lib/whatsapp/availability";
import { jsonError } from "@/lib/whatsapp/route-helpers";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return jsonError("Não autorizado", 401);

  const date = req.nextUrl.searchParams.get("date") || "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return jsonError("Data inválida", 400);

  const result = await checkDateAvailability(supabase, date, {
    leadId: req.nextUrl.searchParams.get("leadId"),
    weddingId: req.nextUrl.searchParams.get("weddingId"),
  });
  return NextResponse.json(result);
}
