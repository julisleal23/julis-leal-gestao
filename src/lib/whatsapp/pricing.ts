import type { SupabaseClient } from "@supabase/supabase-js";
import type { WhatsAppPricingCategory } from "@/types/database";

export interface WhatsAppPricing {
  marketing: number;
  utility: number;
  authentication: number;
  service: number;
  free_service_per_month: number;
}

// Meta's BRL rate card for Brazilian numbers (Oct 2026). Editable in Configurações.
export const DEFAULT_PRICING: WhatsAppPricing = {
  marketing: 0.3217,
  utility: 0.035,
  authentication: 0.035,
  service: 0.035,
  free_service_per_month: 1000,
};

export const PRICING_SETTINGS_KEY = "whatsapp_pricing";
export const WINDOW_MS = 24 * 60 * 60 * 1000;

export async function loadPricing(supabase: SupabaseClient): Promise<WhatsAppPricing> {
  const { data } = await supabase
    .from("settings")
    .select("value")
    .eq("key", PRICING_SETTINGS_KEY)
    .maybeSingle();
  if (!data?.value) return DEFAULT_PRICING;
  try {
    const parsed = JSON.parse(data.value) as Partial<WhatsAppPricing>;
    return { ...DEFAULT_PRICING, ...parsed };
  } catch {
    return DEFAULT_PRICING;
  }
}

export function isWindowOpen(lastIncomingAt: string | null | undefined, now = Date.now()): boolean {
  if (!lastIncomingAt) return false;
  return now - new Date(lastIncomingAt).getTime() < WINDOW_MS;
}

export function windowClosesAt(lastIncomingAt: string | null | undefined): Date | null {
  if (!lastIncomingAt) return null;
  return new Date(new Date(lastIncomingAt).getTime() + WINDOW_MS);
}

export function monthStartIso(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

export async function countServiceMessagesThisMonth(supabase: SupabaseClient): Promise<number> {
  const { count } = await supabase
    .from("whatsapp_messages")
    .select("id", { count: "exact", head: true })
    .eq("direction", "outgoing")
    .eq("source", "api")
    .eq("pricing_category", "service")
    .gte("created_at", monthStartIso());
  return count || 0;
}

export function estimateCost(params: {
  kind: "free_form" | "template";
  templateCategory?: WhatsAppPricingCategory;
  windowOpen: boolean;
  serviceCountThisMonth: number;
  pricing: WhatsAppPricing;
}): { category: WhatsAppPricingCategory; cost: number } {
  const { kind, templateCategory, windowOpen, serviceCountThisMonth, pricing } = params;
  if (kind === "free_form") {
    const cost = serviceCountThisMonth < pricing.free_service_per_month ? 0 : pricing.service;
    return { category: "service", cost };
  }
  const category = templateCategory || "utility";
  if (category === "utility" && windowOpen) return { category, cost: 0 };
  return { category, cost: pricing[category] };
}

export function costFromMetaPricing(
  pricing: WhatsAppPricing,
  category: string | undefined,
  billable: boolean | undefined
): number | null {
  if (billable === false) return 0;
  if (!category) return null;
  const key = category.toLowerCase() as keyof WhatsAppPricing;
  if (key === "free_service_per_month") return null;
  return typeof pricing[key] === "number" ? pricing[key] : null;
}
