import type { SupabaseClient } from "@supabase/supabase-js";

export interface DateConflict {
  type: "casamento" | "agenda" | "lead_fechado";
  label: string;
}

export interface Availability {
  date: string;
  available: boolean;
  conflicts: DateConflict[];
}

function nextDay(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export async function checkDateAvailability(
  supabase: SupabaseClient,
  date: string,
  ignore: { leadId?: string | null; weddingId?: string | null } = {}
): Promise<Availability> {
  const [weddings, entries, leads] = await Promise.all([
    supabase
      .from("weddings")
      .select("id, partner1:clients!weddings_partner1_id_fkey(name), partner2:clients!weddings_partner2_id_fkey(name)")
      .eq("date", date),
    supabase
      .from("calendar_entries")
      .select("id, title, wedding_id, start_time")
      .eq("category", "casamento")
      .gte("start_date", date)
      .lt("start_date", nextDay(date)),
    supabase.from("leads").select("id, name").eq("wedding_date", date).eq("status", "fechado"),
  ]);

  const conflicts: DateConflict[] = [];
  const weddingIds = new Set<string>();

  for (const w of weddings.data || []) {
    weddingIds.add(w.id);
    if (w.id === ignore.weddingId) continue;
    const p1 = (w.partner1 as unknown as { name?: string } | null)?.name;
    const p2 = (w.partner2 as unknown as { name?: string } | null)?.name;
    conflicts.push({ type: "casamento", label: `Casamento ${[p1, p2].filter(Boolean).join(" & ") || "cadastrado"}` });
  }
  for (const e of entries.data || []) {
    if (e.wedding_id && (weddingIds.has(e.wedding_id) || e.wedding_id === ignore.weddingId)) continue;
    conflicts.push({ type: "agenda", label: `${e.title}${e.start_time ? ` às ${e.start_time}` : ""}` });
  }
  for (const l of leads.data || []) {
    if (l.id === ignore.leadId) continue;
    conflicts.push({ type: "lead_fechado", label: `Lead fechado: ${l.name}` });
  }

  return { date, available: conflicts.length === 0, conflicts };
}
