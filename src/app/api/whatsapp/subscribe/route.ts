import { NextResponse } from "next/server";
import { listWabaSubscriptions, subscribeAppToWaba } from "@/lib/whatsapp/graph";
import { jsonError, requireUser } from "@/lib/whatsapp/route-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await requireUser();
  if (!user) return jsonError("Não autorizado", 401);
  try {
    return NextResponse.json({ apps: await listWabaSubscriptions() });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Erro ao consultar a Meta", 502);
  }
}

// Subscribes the app that owns WHATSAPP_ACCESS_TOKEN to the WhatsApp account's webhooks.
export async function POST() {
  const user = await requireUser();
  if (!user) return jsonError("Não autorizado", 401);
  try {
    const ok = await subscribeAppToWaba();
    return NextResponse.json({ ok, apps: await listWabaSubscriptions().catch(() => []) });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Erro ao inscrever o app", 502);
  }
}
