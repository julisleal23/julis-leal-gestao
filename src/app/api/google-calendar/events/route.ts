import { NextRequest, NextResponse } from "next/server";
import {
  getCalendarClientWithRefresh,
  getOrCreateSystemCalendar,
  getSupabaseAdmin,
  isSystemEvent,
  CATEGORY_COLOR_MAP,
  SYSTEM_SOURCE_TAG,
} from "@/lib/google-calendar";

export async function GET(request: NextRequest) {
  try {
    const calendar = await getCalendarClientWithRefresh();
    if (!calendar) {
      return NextResponse.json({ events: [], synced: false });
    }

    const calendarId = await getOrCreateSystemCalendar(calendar);

    const timeMin = request.nextUrl.searchParams.get("timeMin") || new Date().toISOString();
    const timeMax = request.nextUrl.searchParams.get("timeMax");

    const params: Record<string, unknown> = {
      calendarId,
      timeMin,
      maxResults: 100,
      singleEvents: true,
      orderBy: "startTime",
    };
    if (timeMax) params.timeMax = timeMax;

    const { data } = await calendar.events.list(params as never);

    const events = (data.items || []).map((event) => ({
      id: event.id,
      title: event.summary || "",
      description: event.description || null,
      start_date: event.start?.date || event.start?.dateTime?.slice(0, 10) || "",
      end_date: event.end?.date || event.end?.dateTime?.slice(0, 10) || null,
      all_day: !!event.start?.date,
      category: event.extendedProperties?.private?.category || "outro",
      color: null,
      google_event_id: event.id,
      synced: true,
      owned: isSystemEvent(event),
    }));

    return NextResponse.json({ events, synced: true });
  } catch (error) {
    console.error("Error fetching Google Calendar events:", error);
    return NextResponse.json({ events: [], synced: false });
  }
}

export async function POST(request: NextRequest) {
  try {
    const calendar = await getCalendarClientWithRefresh();
    if (!calendar) {
      return NextResponse.json({ error: "Google Calendar não conectado" }, { status: 400 });
    }

    const calendarId = await getOrCreateSystemCalendar(calendar);
    const body = await request.json();

    const localId = body.local_id || null;

    const gcalEvent = {
      summary: body.title,
      description: body.description || undefined,
      start: body.all_day !== false
        ? { date: body.start_date }
        : { dateTime: `${body.start_date}T${body.start_time || "09:00"}:00`, timeZone: "America/Sao_Paulo" },
      end: body.all_day !== false
        ? { date: body.end_date || body.start_date }
        : { dateTime: `${body.end_date || body.start_date}T${body.end_time || "10:00"}:00`, timeZone: "America/Sao_Paulo" },
      colorId: CATEGORY_COLOR_MAP[body.category] || CATEGORY_COLOR_MAP.outro,
      extendedProperties: {
        private: {
          category: body.category || "outro",
          source: SYSTEM_SOURCE_TAG,
          ...(localId && { local_id: localId }),
        },
      },
    };

    const { data } = await calendar.events.insert({
      calendarId,
      requestBody: gcalEvent,
    });

    if (localId && data.id) {
      const supabase = getSupabaseAdmin();
      await supabase
        .from("calendar_entries")
        .update({ google_event_id: data.id, google_updated_at: data.updated })
        .eq("id", localId);
    }

    return NextResponse.json({
      id: data.id,
      google_event_id: data.id,
      synced: true,
    });
  } catch (error) {
    console.error("Error creating Google Calendar event:", error);
    return NextResponse.json({ error: "Erro ao criar evento" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const calendar = await getCalendarClientWithRefresh();
    if (!calendar) {
      return NextResponse.json({ error: "Google Calendar não conectado" }, { status: 400 });
    }

    const calendarId = await getOrCreateSystemCalendar(calendar);
    const body = await request.json();
    const eventId = body.google_event_id;

    if (!eventId) {
      return NextResponse.json({ error: "google_event_id obrigatório" }, { status: 400 });
    }

    const gcalEvent = {
      summary: body.title,
      description: body.description || undefined,
      start: body.all_day !== false
        ? { date: body.start_date }
        : { dateTime: `${body.start_date}T${body.start_time || "09:00"}:00`, timeZone: "America/Sao_Paulo" },
      end: body.all_day !== false
        ? { date: body.end_date || body.start_date }
        : { dateTime: `${body.end_date || body.start_date}T${body.end_time || "10:00"}:00`, timeZone: "America/Sao_Paulo" },
      colorId: CATEGORY_COLOR_MAP[body.category] || CATEGORY_COLOR_MAP.outro,
      extendedProperties: {
        private: { category: body.category || "outro", source: SYSTEM_SOURCE_TAG },
      },
    };

    const { data } = await calendar.events.update({
      calendarId,
      eventId,
      requestBody: gcalEvent,
    });

    if (body.local_id && data.updated) {
      const supabase = getSupabaseAdmin();
      await supabase
        .from("calendar_entries")
        .update({ google_updated_at: data.updated, updated_at: new Date().toISOString() })
        .eq("id", body.local_id);
    }

    return NextResponse.json({ updated: true, google_event_id: data.id });
  } catch (error) {
    console.error("Error updating Google Calendar event:", error);
    return NextResponse.json({ error: "Erro ao atualizar evento" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const eventId = request.nextUrl.searchParams.get("eventId");
    if (!eventId) {
      return NextResponse.json({ error: "eventId obrigatório" }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();

    const { data: entry } = await supabase
      .from("calendar_entries")
      .select("id, google_calendar_origin")
      .eq("google_event_id", eventId)
      .maybeSingle();

    const origin = entry?.google_calendar_origin;

    if (origin !== "primary") {
      const calendar = await getCalendarClientWithRefresh();
      if (calendar) {
        try {
          const calendarId = await getOrCreateSystemCalendar(calendar);
          await calendar.events.delete({ calendarId, eventId });
        } catch (err) {
          console.error("Error deleting from Google (non-fatal):", err);
        }
      }
    }

    if (entry) {
      await supabase.from("calendar_entries").delete().eq("id", entry.id);
    } else {
      await supabase
        .from("calendar_entries")
        .update({ google_event_id: null, google_updated_at: null, google_calendar_origin: null })
        .eq("google_event_id", eventId);
    }

    return NextResponse.json({ deleted: true, removed_from_google: origin !== "primary" });
  } catch (error) {
    console.error("Error deleting event:", error);
    return NextResponse.json({ error: "Erro ao deletar evento" }, { status: 500 });
  }
}
