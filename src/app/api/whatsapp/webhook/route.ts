import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";

function getServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

function verifySignature(body: string, signature: string | null, secret: string): boolean {
  if (!signature) return false;
  const expected = "sha256=" + crypto.createHmac("sha256", secret).update(body).digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}

function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, "");
}

export async function GET(req: NextRequest) {
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;
  if (!verifyToken) {
    return new NextResponse("WHATSAPP_VERIFY_TOKEN not configured", { status: 503 });
  }

  const params = req.nextUrl.searchParams;
  const mode = params.get("hub.mode");
  const token = params.get("hub.verify_token");
  const challenge = params.get("hub.challenge");

  if (mode === "subscribe" && token === verifyToken) {
    return new NextResponse(challenge, { status: 200 });
  }

  return new NextResponse("Forbidden", { status: 403 });
}

export async function POST(req: NextRequest) {
  const appSecret = process.env.META_APP_SECRET;
  if (!appSecret) {
    return NextResponse.json({ error: "META_APP_SECRET not configured" }, { status: 503 });
  }

  const rawBody = await req.text();
  const signature = req.headers.get("x-hub-signature-256");

  if (!verifySignature(rawBody, signature, appSecret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 403 });
  }

  const supabase = getServiceClient();
  if (!supabase) {
    console.error("Supabase service client not configured");
    return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  }

  let payload: WebhookPayload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const entries = payload.entry || [];
  for (const entry of entries) {
    const changes = entry.changes || [];
    for (const change of changes) {
      if (change.field !== "messages") continue;
      const value = change.value;
      if (!value?.messages) continue;

      const contacts = value.contacts || [];

      for (const msg of value.messages) {
        if (msg.type !== "text" || !msg.text?.body) continue;

        const phone = normalizePhone(msg.from);
        const contactName = contacts.find((c: { wa_id: string }) => normalizePhone(c.wa_id) === phone)?.profile?.name || null;

        const { data: lead } = await supabase
          .from("leads")
          .select("id")
          .or(`phone.eq.${phone},whatsapp.eq.${phone}`)
          .limit(1)
          .maybeSingle();

        const { data: client } = await supabase
          .from("clients")
          .select("id")
          .or(`phone.eq.${phone},whatsapp.eq.${phone}`)
          .limit(1)
          .maybeSingle();

        await supabase.from("whatsapp_messages").upsert(
          {
            wamid: msg.id,
            phone,
            direction: "incoming",
            body: msg.text.body,
            status: "received",
            lead_id: lead?.id || null,
            client_id: client?.id || null,
            metadata: { contact_name: contactName, timestamp: msg.timestamp },
          },
          { onConflict: "wamid" }
        );
      }

      if (value.statuses) {
        for (const status of value.statuses) {
          const mapped = statusMap[status.status];
          if (mapped) {
            await supabase
              .from("whatsapp_messages")
              .update({ status: mapped })
              .eq("wamid", status.id);
          }
        }
      }
    }
  }

  return NextResponse.json({ status: "ok" });
}

const statusMap: Record<string, string> = {
  sent: "sent",
  delivered: "delivered",
  read: "read",
  failed: "failed",
};

interface WebhookPayload {
  object: string;
  entry: {
    id: string;
    changes: {
      field: string;
      value: {
        messaging_product: string;
        metadata: { display_phone_number: string; phone_number_id: string };
        contacts?: { wa_id: string; profile: { name: string } }[];
        messages?: {
          id: string;
          from: string;
          timestamp: string;
          type: string;
          text?: { body: string };
        }[];
        statuses?: {
          id: string;
          status: string;
          timestamp: string;
          recipient_id: string;
        }[];
      };
    }[];
  }[];
}
