import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getServiceSupabase } from "@/lib/supabase/admin";
import { runRetryQueue, verifyCronRequest } from "@/lib/whatsapp/retry";

export const dynamic = "force-dynamic";

async function isAuthorized(req: NextRequest): Promise<"cron" | "user" | null> {
  const secret = process.env.META_APP_SECRET || "";
  if (verifyCronRequest(req.headers.get("x-cron-timestamp"), req.headers.get("x-cron-signature"), secret)) {
    return "cron";
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user ? "user" : null;
}

export async function POST(req: NextRequest) {
  const caller = await isAuthorized(req);
  if (!caller) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const supabase = getServiceSupabase();
  if (!supabase) {
    return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY não configurada" }, { status: 503 });
  }

  const retry = await runRetryQueue(supabase);
  return NextResponse.json({ caller, retry });
}
