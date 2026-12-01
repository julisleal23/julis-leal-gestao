import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { jsonError } from "@/lib/whatsapp/route-helpers";

export const dynamic = "force-dynamic";

interface Conflict {
  type: "casamento" | "agenda" | "lead_fechado";
  label: string;
}

function nextDay(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return jsonError("Não autorizado", 401);

  const date = req.nextUrl.searchParams.get("date") || "";
  const leadId = req.nextUrl.searchParams.get("leadId");
  const weddingId = req.nextUrl.searchParams.get("weddingId");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return jsonError("Data inválida", 400);

  const [weddings, entries, leads] = await Promise.all([
    supabase
      .from("weddings")
      .select("id, ceremony_venue, partner1:clients!weddings_partner1_id_fkey(name), partner2:clients!weddings_partner2_id_fkey(name)")
      .eq("date", date),
    supabase
      .from("calendar_entries")
      .select("id, title, wedding_id, start_time")
      .eq("category", "casamento")
      .gte("start_date", date)
      .lt("start_date", nextDay(date)),
    supabase
      .from("leads")
      .select("id, name")
      .eq("wedding_date", date)
      .eq("status", "fechado"),
  ]);

  const conflicts: Conflict[] = [];
  const weddingIds = new Set<string>();

  for (const w of weddings.data || []) {
    if (w.id === weddingId) continue;
    weddingIds.add(w.id);
    const p1 = (w.partner1 as unknown as { name?: string } | null)?.name;
    const p2 = (w.partner2 as unknown as { name?: string } | null)?.name;
    conflicts.push({ type: "casamento", label: `Casamento ${[p1, p2].filter(Boolean).join(" & ") || "cadastrado"}` });
  }
  for (const e of entries.data || []) {
    if (e.wedding_id && (weddingIds.has(e.wedding_id) || e.wedding_id === weddingId)) continue;
    conflicts.push({ type: "agenda", label: `${e.title}${e.start_time ? ` às ${e.start_time}` : ""}` });
  }
  for (const l of leads.data || []) {
    if (l.id === leadId) continue;
    conflicts.push({ type: "lead_fechado", label: `Lead fechado: ${l.name}` });
  }

  return NextResponse.json({ date, available: conflicts.length === 0, conflicts });
}
