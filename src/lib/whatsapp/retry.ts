import crypto from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { processWebhookPayload, type WebhookPayload } from "./webhook-processor";
import { nextRetryAt, retryQueuedMessages } from "./outbound";

const MAX_WEBHOOK_ATTEMPTS = 6;

export async function processStoredEvent(
  supabase: SupabaseClient,
  event: { id: string; payload: unknown; attempts: number }
): Promise<boolean> {
  const attempts = (event.attempts || 0) + 1;
  try {
    await processWebhookPayload(supabase, event.payload as WebhookPayload);
    await supabase
      .from("whatsapp_webhook_events")
      .update({ status: "processed", attempts, processed_at: new Date().toISOString(), last_error: null, next_retry_at: null })
      .eq("id", event.id);
    return true;
  } catch (err) {
    const message = err instanceof Error ? err.message : "erro desconhecido";
    console.error("Falha ao processar webhook do WhatsApp:", message);
    await supabase
      .from("whatsapp_webhook_events")
      .update({
        status: "failed",
        attempts,
        last_error: message,
        next_retry_at: attempts < MAX_WEBHOOK_ATTEMPTS ? nextRetryAt(attempts) : null,
      })
      .eq("id", event.id);
    return false;
  }
}

export async function runRetryQueue(supabase: SupabaseClient): Promise<{ webhooks: number; messages: number }> {
  const now = new Date().toISOString();
  const stale = new Date(Date.now() - 5 * 60_000).toISOString();

  const [{ data: failed }, { data: stuck }] = await Promise.all([
    supabase
      .from("whatsapp_webhook_events")
      .select("id, payload, attempts")
      .eq("status", "failed")
      .lte("next_retry_at", now)
      .order("received_at", { ascending: true })
      .limit(20),
    supabase
      .from("whatsapp_webhook_events")
      .select("id, payload, attempts")
      .eq("status", "pending")
      .lte("received_at", stale)
      .order("received_at", { ascending: true })
      .limit(20),
  ]);

  let webhooks = 0;
  for (const event of [...(failed || []), ...(stuck || [])]) {
    if (await processStoredEvent(supabase, event)) webhooks++;
  }

  const messages = await retryQueuedMessages(supabase);
  return { webhooks, messages };
}

export function hashPayload(rawBody: string): string {
  return crypto.createHash("sha256").update(rawBody).digest("hex");
}

export function verifyMetaSignature(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature || !secret) return false;
  const expected = "sha256=" + crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Signs scheduled-function calls with META_APP_SECRET so no extra env var is needed.
export function signCronRequest(timestamp: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(`whatsapp-cron:${timestamp}`).digest("hex");
}

export function verifyCronRequest(timestamp: string | null, signature: string | null, secret: string): boolean {
  if (!timestamp || !signature || !secret) return false;
  const age = Math.abs(Date.now() - Number(timestamp));
  if (!Number.isFinite(age) || age > 5 * 60_000) return false;
  const expected = Buffer.from(signCronRequest(timestamp, secret));
  const given = Buffer.from(signature);
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}
