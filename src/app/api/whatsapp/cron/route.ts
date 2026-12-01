import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getServiceSupabase } from "@/lib/supabase/admin";
import { runRetryQueue, verifyCronRequest } from "@/lib/whatsapp/retry";
import {
  REMINDERS_LAST_RUN_KEY, runAutomaticReminders, saoPauloHour, saoPauloToday,
} from "@/lib/whatsapp/reminders";

export const dynamic = "force-dynamic";

const REMINDER_HOUR = 9;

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

  // Reminders only go out from the scheduled job, once a day, after 9h in São Paulo.
  let reminders: Record<string, unknown> = { ran: false };
  if (caller === "cron" && saoPauloHour() >= REMINDER_HOUR) {
    const today = saoPauloToday();
    const { data: last } = await supabase.from("settings").select("value").eq("key", REMINDERS_LAST_RUN_KEY).maybeSingle();
    if (last?.value !== today) {
      await supabase.from("settings").upsert(
        { key: REMINDERS_LAST_RUN_KEY, value: today, updated_at: new Date().toISOString() },
        { onConflict: "key" }
      );
      reminders = { ran: true, ...(await runAutomaticReminders(supabase)) };
    }
  }

  return NextResponse.json({ caller, retry, reminders });
}
