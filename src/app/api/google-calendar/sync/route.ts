import { NextResponse } from "next/server";
import {
  getCalendarClientWithRefresh,
  getOrCreateSystemCalendar,
  getSupabaseAdmin,
  isSystemEvent,
  CATEGORY_COLOR_MAP,
  SYSTEM_SOURCE_TAG,
} from "@/lib/google-calendar";

export const dynamic = "force-dynamic";

async function getSyncToken(supabase: ReturnType<typeof getSupabaseAdmin>) {
  const { data } = await supabase
    .from("settings")
    .select("value")
    .eq("key", "google_calendar_sync_token")
    .single();
  return data?.value || null;
}

async function saveSyncToken(supabase: ReturnType<typeof getSupabaseAdmin>, token: string) {
  await supabase.from("settings").upsert(
    { key: "google_calendar_sync_token", value: token, updated_at: new Date().toISOString() },
    { onConflict: "key" }
  );
}

export async function POST() {
  try {
    const calendar = await getCalendarClientWithRefresh();
    if (!calendar) {
      return NextResponse.json({ error: "Google Calendar não conectado" }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const calendarId = await getOrCreateSystemCalendar(calendar);

    // --- PHASE 1: Push local entries that have no google_event_id to Google ---
    const { data: unpushed } = await supabase
      .from("calendar_entries")
      .select("*")
      .is("google_event_id", null);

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
          calendarId,
          requestBody: gcalEvent,
        });

        if (created.id) {
          await supabase
            .from("calendar_entries")
            .update({ google_event_id: created.id, google_updated_at: created.updated })
            .eq("id", entry.id);
          pushed++;
        }
      } catch (err) {
        console.error(`Failed to push entry ${entry.id}:`, err);
      }
    }

    // --- PHASE 2: Incremental sync from Google using syncToken ---
    let syncToken = await getSyncToken(supabase);
    let pulled = 0;
    let deleted = 0;
    let updated = 0;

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
        const sixMonthsAgo = new Date();
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
        params.timeMin = sixMonthsAgo.toISOString();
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

          const startDate = event.start?.date || event.start?.dateTime?.slice(0, 10) || "";
          const endDate = event.end?.date || event.end?.dateTime?.slice(0, 10) || null;
          const isAllDay = !!event.start?.date;
          const category = event.extendedProperties?.private?.category || "outro";
          const localId = event.extendedProperties?.private?.local_id;

          if (existing) {
            if (existing.google_updated_at !== event.updated) {
              await supabase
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
              updated++;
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

            await supabase.from("calendar_entries").insert({
              title: event.summary || "(sem título)",
              description: event.description || null,
              category,
              start_date: startDate,
              end_date: endDate,
              all_day: isAllDay,
              google_event_id: event.id,
              google_updated_at: event.updated,
            });
            pulled++;
          }
        }

        if (eventList.nextSyncToken) {
          await saveSyncToken(supabase, eventList.nextSyncToken);
        }
        pageToken = eventList.nextPageToken || undefined;
      } while (pageToken);
    } catch (err: unknown) {
      const isGone = err && typeof err === "object" && "code" in err && (err as { code: number }).code === 410;
      if (isGone) {
        await supabase.from("settings").delete().eq("key", "google_calendar_sync_token");
        return NextResponse.json({
          message: "Sync token expirado, sincronização completa será feita na próxima vez",
          retry: true,
        });
      }
      throw err;
    }

    return NextResponse.json({
      pushed,
      pulled,
      updated,
      deleted,
      message: `Sincronização concluída: ${pushed} enviados, ${pulled} importados, ${updated} atualizados, ${deleted} removidos`,
    });
  } catch (error) {
    console.error("Sync error:", error);
    return NextResponse.json({ error: "Erro na sincronização" }, { status: 500 });
  }
}
