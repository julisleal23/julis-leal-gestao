import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  getCalendarClient,
  getOrCreateSystemCalendar,
  isSystemEvent,
  CATEGORY_COLOR_MAP,
  SYSTEM_SOURCE_TAG,
} from "@/lib/google-calendar";

function getSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

async function getTokens() {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("settings")
    .select("value")
    .eq("key", "google_calendar_tokens")
    .single();

  if (!data?.value) return null;
  return JSON.parse(data.value);
}

export async function GET(request: NextRequest) {
  try {
    const tokens = await getTokens();
    if (!tokens) {
      return NextResponse.json({ events: [], synced: false });
    }

    const calendar = getCalendarClient(tokens.access_token, tokens.refresh_token);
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
    const tokens = await getTokens();
    if (!tokens) {
      return NextResponse.json({ error: "Google Calendar não conectado" }, { status: 400 });
    }

    const calendar = getCalendarClient(tokens.access_token, tokens.refresh_token);
    const calendarId = await getOrCreateSystemCalendar(calendar);
    const body = await request.json();

    const event = {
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

    const { data } = await calendar.events.insert({
      calendarId,
      requestBody: event,
    });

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

export async function DELETE(request: NextRequest) {
  try {
    const tokens = await getTokens();
    if (!tokens) {
      return NextResponse.json({ error: "Google Calendar não conectado" }, { status: 400 });
    }

    const calendar = getCalendarClient(tokens.access_token, tokens.refresh_token);
    const calendarId = await getOrCreateSystemCalendar(calendar);
    const eventId = request.nextUrl.searchParams.get("eventId");

    if (!eventId) {
      return NextResponse.json({ error: "eventId obrigatório" }, { status: 400 });
    }

    const { data: event } = await calendar.events.get({ calendarId, eventId });

    if (!isSystemEvent(event)) {
      return NextResponse.json(
        { error: "Este evento não foi criado pelo sistema e não pode ser excluído por aqui." },
        { status: 403 }
      );
    }

    await calendar.events.delete({ calendarId, eventId });

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Error deleting Google Calendar event:", error);
    return NextResponse.json({ error: "Erro ao deletar evento" }, { status: 500 });
  }
}
