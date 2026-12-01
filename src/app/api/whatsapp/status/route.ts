import { NextRequest, NextResponse } from "next/server";
import { getPhoneNumberInfo, getWhatsAppEnv, GRAPH_VERSION, type PhoneNumberInfo } from "@/lib/whatsapp/graph";
import { loadPricing, monthStartIso } from "@/lib/whatsapp/pricing";
import { jsonError, requireUser } from "@/lib/whatsapp/route-helpers";
import { getServiceSupabase } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = await requireUser();
  if (!user) return jsonError("Não autorizado", 401);

  const env = getWhatsAppEnv();
  const vars = {
    WHATSAPP_ACCESS_TOKEN: !!env.accessToken,
    WHATSAPP_PHONE_NUMBER_ID: !!env.phoneNumberId,
    WHATSAPP_BUSINESS_ACCOUNT_ID: !!env.businessAccountId,
    WHATSAPP_VERIFY_TOKEN: !!env.verifyToken,
    META_APP_SECRET: !!env.appSecret,
    ANTHROPIC_API_KEY: !!process.env.ANTHROPIC_API_KEY,
    SUPABASE_SERVICE_ROLE_KEY: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
  };

  let phone: PhoneNumberInfo | null = null;
  let phoneError: string | null = null;
  if (env.accessToken && env.phoneNumberId) {
    try {
      phone = await getPhoneNumberInfo();
    } catch (err) {
      phoneError = err instanceof Error ? err.message : "Erro ao consultar a Meta";
    }
  }

  const supabase = getServiceSupabase();
  let stats: Record<string, unknown> | null = null;
  if (supabase) {
    const monthStart = monthStartIso();
    const [lastEvent, failedEvents, queued, failedMessages, monthMessages, pricing] = await Promise.all([
      supabase.from("whatsapp_webhook_events").select("received_at").order("received_at", { ascending: false }).limit(1).maybeSingle(),
      supabase.from("whatsapp_webhook_events").select("id", { count: "exact", head: true }).eq("status", "failed"),
      supabase.from("whatsapp_messages").select("id", { count: "exact", head: true }).eq("status", "queued"),
      supabase.from("whatsapp_messages").select("id", { count: "exact", head: true }).eq("status", "failed").gte("created_at", monthStart),
      supabase
        .from("whatsapp_messages")
        .select("pricing_category, estimated_cost_brl")
        .eq("direction", "outgoing")
        .eq("source", "api")
        .gte("created_at", monthStart),
      loadPricing(supabase),
    ]);

    const byCategory: Record<string, { count: number; cost: number }> = {};
    let total = 0;
    for (const m of monthMessages.data || []) {
      const key = m.pricing_category || "service";
      byCategory[key] = byCategory[key] || { count: 0, cost: 0 };
      byCategory[key].count++;
      byCategory[key].cost += Number(m.estimated_cost_brl || 0);
      total += Number(m.estimated_cost_brl || 0);
    }

    stats = {
      last_webhook_at: lastEvent.data?.received_at || null,
      failed_webhooks: failedEvents.count || 0,
      queued_messages: queued.count || 0,
      failed_messages_this_month: failedMessages.count || 0,
      month: { by_category: byCategory, total_brl: Math.round(total * 10000) / 10000 },
      pricing,
    };
  }

  const origin = process.env.URL || req.nextUrl.origin;
  const ready = vars.WHATSAPP_ACCESS_TOKEN && vars.WHATSAPP_PHONE_NUMBER_ID && vars.WHATSAPP_VERIFY_TOKEN && vars.META_APP_SECRET && !!phone;

  return NextResponse.json({
    ready,
    vars,
    phone,
    phone_error: phoneError,
    webhook_url: `${origin}/api/whatsapp/webhook`,
    graph_version: GRAPH_VERSION,
    stats,
  });
}
