import { NextResponse } from "next/server";
import {
  getCalendarClientWithRefresh,
  getOrCreateSystemCalendar,
  getSupabaseAdmin,
  CATEGORY_COLOR_MAP,
  SYSTEM_SOURCE_TAG,
} from "@/lib/google-calendar";

export const dynamic = "force-dynamic";

const SYNC_TOKEN_KEY_PRIMARY = "google_calendar_sync_token_primary";

async function getSyncToken(supabase: ReturnType<typeof getSupabaseAdmin>, key: string) {
  const { data } = await supabase
    .from("settings")
    .select("value")
    .eq("key", key)
    .single();
  return data?.value || null;
}

async function saveSyncToken(supabase: ReturnType<typeof getSupabaseAdmin>, key: string, token: string) {
  await supabase.from("settings").upsert(
    { key, value: token, updated_at: new Date().toISOString() },
    { onConflict: "key" }
  );
}

export async function POST() {
  const errors: string[] = [];

  try {
    const calendar = await getCalendarClientWithRefresh();
    if (!calendar) {
      return NextResponse.json({ error: "Google Calendar não conectado" }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const systemCalendarId = await getOrCreateSystemCalendar(calendar);

    // --- PHASE 1: Push local entries without google_event_id to the system calendar ---
    const { data: unpushed, error: unpushedErr } = await supabase
      .from("calendar_entries")
      .select("*")
      .is("google_event_id", null);

    if (unpushedErr) {
      errors.push(`Erro ao buscar entradas locais: ${unpushedErr.message}`);
    }

    let pushed = 0;
    for (const entry of unpushed || []) {
      try {
        const isAllDay = entry.all_day !== false;
        const startDate = typeof entry.start_date === "string"
          ? entry.start_date.slice(0, 10)
          : new Date(entry.start_date).toISOString().slice(0, 10);
        const endDate = entry.end_date
          ? (typeof entry.end_date === "string" ? entry.end_date.slice(0, 10) : new Date(entry.end_date).toISOString().slice(0, 10))
          : startDate;

        const gcalEvent = {
          summary: entry.title,
          description: entry.description || undefined,
          start: isAllDay
            ? { date: startDate }
            : { dateTime: `${startDate}T09:00:00`, timeZone: "America/Sao_Paulo" },
          end: isAllDay
            ? { date: endDate }
            : { dateTime: `${endDate}T10:00:00`, timeZone: "America/Sao_Paulo" },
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
            .update({ google_event_id: created.id, google_updated_at: created.updated })
            .eq("id", entry.id);
          if (linkErr) errors.push(`Erro ao vincular evento ${entry.id}: ${linkErr.message}`);
          pushed++;
        }
      } catch (err) {
        console.error(`Failed to push entry ${entry.id}:`, err);
        errors.push(`Falha ao enviar "${entry.title}": ${err instanceof Error ? err.message : "erro desconhecido"}`);
      }
    }

    // --- PHASE 2: Pull events from the PRIMARY calendar into local DB ---
    let syncToken = await getSyncToken(supabase, SYNC_TOKEN_KEY_PRIMARY);
    let pulled = 0;
    let deleted = 0;
    let updated = 0;

    try {
      const params: Record<string, unknown> = {
        calendarId: "primary",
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
            .select("id, google_updated_at")
            .eq("google_event_id", event.id)
            .maybeSingle();

          if (event.status === "cancelled") {
            if (existing) {
              await supabase.from("calendar_entries").delete().eq("id", existing.id);
              deleted++;
            }
            continue;
          }

          const startRaw = event.start?.date || event.start?.dateTime || "";
          const endRaw = event.end?.date || event.end?.dateTime || null;
          const startDate = startRaw.slice(0, 10);
          const endDate = endRaw ? endRaw.slice(0, 10) : null;
          const isAllDay = !!event.start?.date;
          const category = event.extendedProperties?.private?.category || "outro";
          const localId = event.extendedProperties?.private?.local_id;

          if (existing) {
            if (existing.google_updated_at !== event.updated) {
              const { error: updErr } = await supabase
                .from("calendar_entries")
                .update({
                  title: event.summary || "(sem título)",
                  description: event.description || null,
                  category,
                  start_date: startDate,
                  end_date: endDate,
                  all_day: isAllDay,
                  google_updated_at: event.updated,
                  updated_at: new Date().toISOString(),
                })
                .eq("id", existing.id);
              if (updErr) {
                errors.push(`Erro ao atualizar "${event.summary}": ${updErr.message}`);
              } else {
                updated++;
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
                await supabase
                  .from("calendar_entries")
                  .update({ google_event_id: event.id, google_updated_at: event.updated })
                  .eq("id", byLocal.id);
                updated++;
                continue;
              }
            }

            const { error: insErr } = await supabase.from("calendar_entries").insert({
              title: event.summary || "(sem título)",
              description: event.description || null,
              category,
              start_date: startDate,
              end_date: endDate,
              all_day: isAllDay,
              google_event_id: event.id,
              google_updated_at: event.updated,
            });
            if (insErr) {
              errors.push(`Erro ao importar "${event.summary}": ${insErr.message}`);
            } else {
              pulled++;
            }
          }
        }

        if (eventList.nextSyncToken) {
          await saveSyncToken(supabase, SYNC_TOKEN_KEY_PRIMARY, eventList.nextSyncToken);
        }
        pageToken = eventList.nextPageToken || undefined;
      } while (pageToken);
    } catch (err: unknown) {
      const isGone = err && typeof err === "object" && "code" in err && (err as { code: number }).code === 410;
      if (isGone) {
        await supabase.from("settings").delete().eq("key", SYNC_TOKEN_KEY_PRIMARY);
        return NextResponse.json({
          message: "Sync token expirado, sincronização completa será feita na próxima vez",
          retry: true,
        });
      }
      throw err;
    }

    const message = `Sincronização concluída: ${pushed} enviados, ${pulled} importados, ${updated} atualizados, ${deleted} removidos`;
    return NextResponse.json({
      pushed,
      pulled,
      updated,
      deleted,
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
