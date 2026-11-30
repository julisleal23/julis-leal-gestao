import { NextResponse } from "next/server";
import { getCalendarClientWithRefresh, SYSTEM_CALENDAR_NAME } from "@/lib/google-calendar";

export async function GET() {
  try {
    if (!process.env.GOOGLE_CLIENT_ID) {
      return NextResponse.json({ connected: false, reason: "not_configured" });
    }

    const calendar = await getCalendarClientWithRefresh();
    if (!calendar) {
      return NextResponse.json({ connected: false, reason: "no_tokens" });
    }

    const { data: calendarList } = await calendar.calendarList.list();
    const systemCal = calendarList?.items?.find(
      (cal) => cal.summary === SYSTEM_CALENDAR_NAME
    );
    const primaryCal = calendarList?.items?.find((cal) => cal.primary);

    return NextResponse.json({
      connected: true,
      email: primaryCal?.id || null,
      calendarName: systemCal ? SYSTEM_CALENDAR_NAME : null,
      calendarCreated: !!systemCal,
    });
  } catch {
    return NextResponse.json({ connected: false, reason: "token_expired" });
  }
}
