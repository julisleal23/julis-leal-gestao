import { NextRequest, NextResponse } from "next/server";
import { getServiceSupabase } from "@/lib/supabase/admin";
import { hashPayload, processStoredEvent, verifyMetaSignature } from "@/lib/whatsapp/retry";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;
  if (!verifyToken) {
    return new NextResponse("WHATSAPP_VERIFY_TOKEN not configured", { status: 503 });
  }

  const params = req.nextUrl.searchParams;
  if (params.get("hub.mode") === "subscribe" && params.get("hub.verify_token") === verifyToken) {
    return new NextResponse(params.get("hub.challenge"), { status: 200 });
  }
  return new NextResponse("Forbidden", { status: 403 });
}

export async function POST(req: NextRequest) {
  const appSecret = process.env.META_APP_SECRET;
  if (!appSecret) {
    return NextResponse.json({ error: "META_APP_SECRET not configured" }, { status: 503 });
  }

  const rawBody = await req.text();
  if (!verifyMetaSignature(rawBody, req.headers.get("x-hub-signature-256"), appSecret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 403 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const supabase = getServiceSupabase();
  if (!supabase) {
    return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  }

  const { data: stored, error } = await supabase
    .from("whatsapp_webhook_events")
    .upsert({ event_hash: hashPayload(rawBody), payload }, { onConflict: "event_hash", ignoreDuplicates: true })
    .select("id, payload, attempts");

  // Not stored: let Meta redeliver later.
  if (error) {
    console.error("Falha ao gravar webhook do WhatsApp:", error.message);
    return NextResponse.json({ error: "Storage failed" }, { status: 500 });
  }

  if (!stored || stored.length === 0) {
    return NextResponse.json({ status: "duplicate" });
  }

  // Failures stay in whatsapp_webhook_events and are retried by the scheduled job.
  await processStoredEvent(supabase, stored[0]);
  return NextResponse.json({ status: "ok" });
}
