import { createHmac } from "node:crypto";

// Runs the WhatsApp retry queue and the daily reminder check.
// Does nothing until META_APP_SECRET is configured in Netlify.
export default async function handler(): Promise<Response> {
  const secret = process.env.META_APP_SECRET;
  const siteUrl = process.env.URL;
  if (!secret || !siteUrl) {
    return new Response("WhatsApp não configurado", { status: 200 });
  }

  const timestamp = String(Date.now());
  const signature = createHmac("sha256", secret).update(`whatsapp-cron:${timestamp}`).digest("hex");

  const res = await fetch(`${siteUrl}/api/whatsapp/cron`, {
    method: "POST",
    headers: { "x-cron-timestamp": timestamp, "x-cron-signature": signature },
  });
  const body = await res.text();
  console.log(`whatsapp-cron ${res.status}: ${body.slice(0, 500)}`);
  return new Response(body, { status: res.ok ? 200 : 500 });
}

export const config = { schedule: "*/15 * * * *" };
