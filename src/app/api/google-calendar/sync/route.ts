import { NextResponse } from "next/server";
import {
  getCalendarClientWithRefresh,
  getOrCreateSystemCalendar,
  getSupabaseAdmin,
  CATEGORY_COLOR_MAP,
  SYSTEM_SOURCE_TAG,
  SAO_PAULO_TZ,
  toSaoPauloDate,
  toSaoPauloTime,
  detectCategory,
} from "@/lib/google-calendar";
import type { calendar_v3 } from "googleapis";

export const dynamic = "force-dynamic";

const TOKEN_KEY_PRIMARY = "gcal_sync_token_primary";
const TOKEN_KEY_SYSTEM = "gcal_sync_token_system";

type SupabaseAdmin = ReturnType<typeof getSupabaseAdmin>;

async function getSyncToken(supabase: SupabaseAdmin, key: string) {
  const { data } = await supabase
    .from("settings")
    .select("value")
    .eq("key", key)
    .single();
  return data?.value || null;
}

async function saveSyncToken(supabase: SupabaseAdmin, key: string, token: string) {
  await supabase.from("settings").upsert(
    { key, value: token, updated_at: new Date().toISOString() },
    { onConflict: "key" }
  );
}

function extractNamesFromTitle(title: string): string[] {
  const t = title.trim();
  const casamentoMatch = t.match(/casamento\s+(?:com\s+|de\s+|d[aoe]\s+)?(.+)/i);
  if (!casamentoMatch) return [];
  const namesPart = casamentoMatch[1]
    .replace(/\s*[-–—]\s*.*$/, "")
    .replace(/\s*\(.*\)/, "")
    .trim();
  return namesPart
    .split(/\s+e\s+|\s*&\s*|\s*,\s*/i)
    .map((n) => n.trim())
    .filter((n) => n.length >= 2);
}

interface WeddingMatch {
  wedding_id: string;
  client_names: string;
}

async function findWeddingByNames(
  supabase: SupabaseAdmin,
  names: string[],
  eventDate: string
): Promise<WeddingMatch | null> {
  if (names.length === 0) return null;

  const { data: clients } = await supabase
    .from("clients")
    .select("id, name");

  if (!clients || clients.length === 0) return null;

  const matchedClientIds: string[] = [];
  const matchedNames: string[] = [];

  for (const name of names) {
    const lower = name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    const match = clients.find((c) => {
      const cName = c.name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
      return cName.includes(lower) || lower.includes(cName.split(" ")[0]);
    });
    if (match) {
      matchedClientIds.push(match.id);
      matchedNames.push(match.name);
    }
  }

  if (matchedClientIds.length === 0) return null;

  let query = supabase.from("weddings").select("id, partner1_id, partner2_id, date");

  if (matchedClientIds.length === 1) {
    query = query.or(`partner1_id.eq.${matchedClientIds[0]},partner2_id.eq.${matchedClientIds[0]}`);
  } else {
    const conditions = matchedClientIds
      .map((id) => `partner1_id.eq.${id},partner2_id.eq.${id}`)
      .join(",");
    query = query.or(conditions);
  }

  const { data: weddings } = await query;
  if (!weddings || weddings.length === 0) return null;

  if (eventDate && weddings.length > 1) {
    const byDate = weddings.find((w) => w.date === eventDate);
    if (byDate) return { wedding_id: byDate.id, client_names: matchedNames.join(" & ") };
  }

  return { wedding_id: weddings[0].id, client_names: matchedNames.join(" & ") };
}

interface SyncStats {
  pushed: number;
  pulled: number;
  updated: number;
  deleted: number;
  linked: number;
}

async function pullFromCalendar(
  calendar: calendar_v3.Calendar,
  supabase: SupabaseAdmin,
  calendarId: string,
  tokenKey: string,
  isSystemCal: boolean,
  stats: SyncStats,
  errors: string[],
  forceUpdate = false
) {
  let syncToken = await getSyncToken(supabase, tokenKey);

  try {
    const params: Record<string, unknown> = {
      calendarId,
      singleEvents: true,
      showDeleted: true,
      maxResults: 250,
    };

    if (syncToken) {
      params.syncToken = syncToken;
    } else {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      params.timeMin = thirtyDaysAgo.toISOString();
      const twelveMonthsAhead = new Date();
      twelveMonthsAhead.setMonth(twelveMonthsAhead.getMonth() + 12);
      params.timeMax = twelveMonthsAhead.toISOString();
    }

    let pageToken: string | undefined;
    do {
      if (pageToken) params.pageToken = pageToken;

      const { data: eventList } = await calendar.events.list(params as never);
      const items = eventList.items || [];

      for (const event of items) {
        if (!event.id) continue;

        const { data: existing } = await supabase
          .from("calendar_entries")
          .select("id, google_updated_at, wedding_id, google_calendar_id, google_html_link")
          .eq("google_event_id", event.id)
          .maybeSingle();

        if (event.status === "cancelled") {
          if (existing) {
            await supabase.from("calendar_entries").delete().eq("id", existing.id);
            stats.deleted++;
          }
          continue;
        }

        const title = event.summary || "(sem título)";
        const isAllDay = !!event.start?.date;
        const startRaw = event.start?.date || event.start?.dateTime || "";
        const endRaw = event.end?.date || event.end?.dateTime || null;

        const startDate = isAllDay ? startRaw : toSaoPauloDate(startRaw);
        const endDate = endRaw ? (isAllDay ? endRaw : toSaoPauloDate(endRaw)) : null;
        const startTime = isAllDay ? null : toSaoPauloTime(startRaw);
        const endTime = (!isAllDay && endRaw) ? toSaoPauloTime(endRaw) : null;

        const storedCategory = event.extendedProperties?.private?.category;
        const category = storedCategory || detectCategory(title);
        const localId = event.extendedProperties?.private?.local_id;

        let weddingId: string | null = null;
        if (category === "casamento" || /casamento/i.test(title)) {
          const names = extractNamesFromTitle(title);
          const match = await findWeddingByNames(supabase, names, startDate);
          if (match) {
            weddingId = match.wedding_id;
          }
        }

        const location = event.location || null;
        const origin = isSystemCal ? "system" : "primary";
        const htmlLink = event.htmlLink || null;
        const attendees = event.attendees?.map((a) => ({
          email: a.email || "",
          name: a.displayName || undefined,
          responseStatus: a.responseStatus || undefined,
        })) || [];
        const recurrenceId = event.recurringEventId || null;

        const baseData: Record<string, unknown> = {
          title,
          description: event.description || null,
          category,
          start_date: startDate,
          end_date: endDate,
          start_time: startTime,
          end_time: endTime,
          all_day: isAllDay,
          location,
          google_event_id: event.id,
          google_calendar_origin: origin,
          google_calendar_id: calendarId,
          google_html_link: htmlLink,
          google_updated_at: event.updated,
          attendees: JSON.stringify(attendees),
          recurrence_id: recurrenceId,
          updated_at: new Date().toISOString(),
        };

        if (existing) {
          const needsColumnFill = !existing.google_calendar_id || !existing.google_html_link;
          if (forceUpdate || existing.google_updated_at !== event.updated || (!existing.wedding_id && weddingId) || needsColumnFill) {
            const updateData = { ...baseData };
            delete updateData.google_event_id;
            if (weddingId && !existing.wedding_id) {
              updateData.wedding_id = weddingId;
              stats.linked++;
            }

            const { error: updErr } = await supabase
              .from("calendar_entries")
              .update(updateData)
              .eq("id", existing.id);
            if (updErr) {
              errors.push(`Erro ao atualizar "${title}": ${updErr.message}`);
            } else {
              stats.updated++;
            }
          }
        } else {
          if (localId) {
            const { data: byLocal } = await supabase
              .from("calendar_entries")
              .select("id")
              .eq("id", localId)
              .is("google_event_id", null)
              .maybeSingle();

            if (byLocal) {
              const upd = { ...baseData };
              if (weddingId) { upd.wedding_id = weddingId; stats.linked++; }
              await supabase.from("calendar_entries").update(upd).eq("id", byLocal.id);
              stats.updated++;
              continue;
            }
          }

          const { data: dupCheck } = await supabase
            .from("calendar_entries")
            .select("id")
            .eq("title", title)
            .eq("start_date", startDate)
            .is("google_event_id", null)
            .maybeSingle();

          if (dupCheck) {
            const upd = { ...baseData };
            if (weddingId) { upd.wedding_id = weddingId; stats.linked++; }
            await supabase.from("calendar_entries").update(upd).eq("id", dupCheck.id);
            stats.updated++;
            continue;
          }

          const insertData = { ...baseData };
          if (weddingId) { insertData.wedding_id = weddingId; stats.linked++; }

          const { error: insErr } = await supabase.from("calendar_entries").insert(insertData);
          if (insErr) {
            errors.push(`Erro ao importar "${title}": ${insErr.message}`);
          } else {
            stats.pulled++;
          }
        }
      }

      if (eventList.nextSyncToken) {
        await saveSyncToken(supabase, tokenKey, eventList.nextSyncToken);
      }
      pageToken = eventList.nextPageToken || undefined;
    } while (pageToken);
  } catch (err: unknown) {
    const isGone = err && typeof err === "object" && "code" in err && (err as { code: number }).code === 410;
    if (isGone) {
      await supabase.from("settings").delete().eq("key", tokenKey);
      errors.push(`Sync token expirado para ${calendarId === "primary" ? "agenda principal" : "agenda do sistema"}, será resolvido na próxima sincronização`);
      return true;
    }
    throw err;
  }

  return false;
}

export async function POST(request: Request) {
  const errors: string[] = [];
  const stats: SyncStats = { pushed: 0, pulled: 0, updated: 0, deleted: 0, linked: 0 };

  const url = new URL(request.url);
  const fullResync = url.searchParams.get("full") === "1";

  try {
    const calendar = await getCalendarClientWithRefresh();
    if (!calendar) {
      return NextResponse.json({ error: "Google Calendar não conectado" }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const systemCalendarId = await getOrCreateSystemCalendar(calendar);

    if (fullResync) {
      await supabase.from("settings").delete().eq("key", TOKEN_KEY_PRIMARY);
      await supabase.from("settings").delete().eq("key", TOKEN_KEY_SYSTEM);
    }

    // --- PHASE 1: Push local entries without google_event_id to the system calendar ---
    const { data: unpushed, error: unpushedErr } = await supabase
      .from("calendar_entries")
      .select("*")
      .is("google_event_id", null);

    if (unpushedErr) {
      errors.push(`Erro ao buscar entradas locais: ${unpushedErr.message}`);
    }

    for (const entry of unpushed || []) {
      try {
        const isAllDay = entry.all_day !== false;
        const startDate = typeof entry.start_date === "string"
          ? entry.start_date.slice(0, 10)
          : new Date(entry.start_date).toISOString().slice(0, 10);
        const endDate = entry.end_date
          ? (typeof entry.end_date === "string" ? entry.end_date.slice(0, 10) : new Date(entry.end_date).toISOString().slice(0, 10))
          : startDate;

        const startTime = entry.start_time || "09:00";
        const endTime = entry.end_time || "10:00";

        const gcalEvent = {
          summary: entry.title,
          description: entry.description || undefined,
          location: entry.location || undefined,
          start: isAllDay
            ? { date: startDate }
            : { dateTime: `${startDate}T${startTime}:00`, timeZone: SAO_PAULO_TZ },
          end: isAllDay
            ? { date: endDate }
            : { dateTime: `${endDate}T${endTime}:00`, timeZone: SAO_PAULO_TZ },
          colorId: CATEGORY_COLOR_MAP[entry.category] || CATEGORY_COLOR_MAP.outro,
          extendedProperties: {
            private: { category: entry.category || "outro", source: SYSTEM_SOURCE_TAG, local_id: entry.id },
          },
        };

        const { data: created } = await calendar.events.insert({
          calendarId: systemCalendarId,
          requestBody: gcalEvent,
        });

        if (created.id) {
          const { error: linkErr } = await supabase
            .from("calendar_entries")
            .update({
              google_event_id: created.id,
              google_updated_at: created.updated,
              google_calendar_id: systemCalendarId,
              google_calendar_origin: "system",
              google_html_link: created.htmlLink || null,
            })
            .eq("id", entry.id);
          if (linkErr) errors.push(`Erro ao vincular "${entry.title}": ${linkErr.message}`);
          stats.pushed++;
        }
      } catch (err) {
        console.error(`Failed to push entry ${entry.id}:`, err);
        errors.push(`Falha ao enviar "${entry.title}": ${err instanceof Error ? err.message : "erro desconhecido"}`);
      }
    }

    // --- PHASE 2: Pull from PRIMARY calendar ---
    const needsRetryPrimary = await pullFromCalendar(
      calendar, supabase, "primary", TOKEN_KEY_PRIMARY, false, stats, errors, fullResync
    );

    // --- PHASE 3: Pull from SYSTEM calendar (Julis Leal Gestão) ---
    const needsRetrySystem = await pullFromCalendar(
      calendar, supabase, systemCalendarId, TOKEN_KEY_SYSTEM, true, stats, errors, fullResync
    );

    if (needsRetryPrimary || needsRetrySystem) {
      return NextResponse.json({
        ...stats,
        message: "Sync token expirado, sincronização completa será feita na próxima vez",
        retry: true,
        ...(errors.length > 0 && { errors }),
      });
    }

    const parts: string[] = [];
    if (stats.pushed > 0) parts.push(`${stats.pushed} enviado${stats.pushed > 1 ? "s" : ""}`);
    if (stats.pulled > 0) parts.push(`${stats.pulled} importado${stats.pulled > 1 ? "s" : ""}`);
    if (stats.updated > 0) parts.push(`${stats.updated} atualizado${stats.updated > 1 ? "s" : ""}`);
    if (stats.deleted > 0) parts.push(`${stats.deleted} removido${stats.deleted > 1 ? "s" : ""}`);
    if (stats.linked > 0) parts.push(`${stats.linked} vinculado${stats.linked > 1 ? "s" : ""} a casamentos`);

    const message = parts.length > 0
      ? `Sincronização concluída: ${parts.join(", ")}`
      : "Sincronização concluída: tudo em dia";

    return NextResponse.json({
      ...stats,
      message,
      ...(errors.length > 0 && { errors }),
    });
  } catch (error) {
    console.error("Sync error:", error);
    const msg = error instanceof Error ? error.message : "Erro desconhecido";
    return NextResponse.json(
      { error: `Erro na sincronização: ${msg}`, details: errors },
      { status: 500 }
    );
  }
}
