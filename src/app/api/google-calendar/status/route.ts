import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getCalendarClient } from "@/lib/google-calendar";

export async function GET() {
  try {
    if (!process.env.GOOGLE_CLIENT_ID) {
      return NextResponse.json({ connected: false, reason: "not_configured" });
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const { data } = await supabase
      .from("settings")
      .select("value")
      .eq("key", "google_calendar_tokens")
      .single();

    if (!data?.value) {
      return NextResponse.json({ connected: false, reason: "no_tokens" });
    }

    const tokens = JSON.parse(data.value);
    const calendar = getCalendarClient(tokens.access_token, tokens.refresh_token);

    const { data: calendarList } = await calendar.calendarList.list({ maxResults: 1 });

    return NextResponse.json({
      connected: true,
      email: calendarList?.items?.[0]?.id || null,
    });
  } catch {
    return NextResponse.json({ connected: false, reason: "token_expired" });
  }
}
