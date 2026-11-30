import { NextResponse } from "next/server";
import {
  getCalendarClientWithRefresh,
  getOrCreateSystemCalendar,
  getSupabaseAdmin,
  getTokens,
  getOAuth2Client,
} from "@/lib/google-calendar";

export const dynamic = "force-dynamic";

export async function GET() {
  const report: Record<string, unknown> = {};

  try {
    // 1. Check tokens exist
    const tokens = await getTokens();
    report.tokens_exist = !!tokens;
    report.has_access_token = !!tokens?.access_token;
    report.has_refresh_token = !!tokens?.refresh_token;
    report.expiry_date = tokens?.expiry_date
      ? new Date(tokens.expiry_date).toISOString()
      : null;

    if (!tokens) {
      report.error = "No tokens found in settings table";
      return NextResponse.json(report);
    }

    // 2. Check token scopes via tokeninfo
    try {
      const oauth2Client = getOAuth2Client();
      oauth2Client.setCredentials({
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        expiry_date: tokens.expiry_date,
      });

      const tokenInfoRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?access_token=${tokens.access_token}`
      );
      const tokenInfo = await tokenInfoRes.json();
      report.token_info_status = tokenInfoRes.status;
      report.scopes = tokenInfo.scope || tokenInfo.error_description || "unknown";
      report.token_valid = tokenInfoRes.status === 200;
      report.email = tokenInfo.email || null;

      if (tokenInfoRes.status !== 200) {
        report.token_info_raw = tokenInfo;
        // Try refreshing
        try {
          oauth2Client.on("tokens", () => {});
          const { credentials } = await oauth2Client.refreshAccessToken();
          report.refresh_worked = true;
          report.new_access_token_prefix = credentials.access_token?.slice(0, 20) + "...";

          // Re-check scopes with new token
          const tokenInfoRes2 = await fetch(
            `https://oauth2.googleapis.com/tokeninfo?access_token=${credentials.access_token}`
          );
          const tokenInfo2 = await tokenInfoRes2.json();
          report.refreshed_scopes = tokenInfo2.scope || "unknown";
          report.refreshed_token_valid = tokenInfoRes2.status === 200;
        } catch (refreshErr) {
          report.refresh_worked = false;
          report.refresh_error = refreshErr instanceof Error ? refreshErr.message : String(refreshErr);
        }
      }
    } catch (tokenInfoErr) {
      report.token_info_error = tokenInfoErr instanceof Error ? tokenInfoErr.message : String(tokenInfoErr);
    }

    // 3. Try to get calendar client
    const calendar = await getCalendarClientWithRefresh();
    report.calendar_client_ok = !!calendar;

    if (!calendar) {
      report.error = "Failed to create calendar client";
      return NextResponse.json(report);
    }

    // 4. List all calendars visible to the user
    try {
      const { data: calList } = await calendar.calendarList.list();
      report.calendars = (calList.items || []).map((c) => ({
        id: c.id,
        summary: c.summary,
        primary: c.primary || false,
        accessRole: c.accessRole,
      }));
    } catch (calListErr) {
      report.calendar_list_error = calListErr instanceof Error ? calListErr.message : String(calListErr);
    }

    // 5. Try to list events from "primary" calendar
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const twelveMonthsAhead = new Date();
    twelveMonthsAhead.setMonth(twelveMonthsAhead.getMonth() + 12);

    try {
      const { data: eventList } = await calendar.events.list({
        calendarId: "primary",
        singleEvents: true,
        showDeleted: false,
        maxResults: 20,
        timeMin: thirtyDaysAgo.toISOString(),
        timeMax: twelveMonthsAhead.toISOString(),
        orderBy: "startTime",
      });

      report.primary_events_total = eventList.items?.length || 0;
      report.primary_next_sync_token = eventList.nextSyncToken ? "present" : "absent";
      report.primary_next_page_token = eventList.nextPageToken ? "present" : "absent";
      report.primary_first_5 = (eventList.items || []).slice(0, 5).map((e) => ({
        id: e.id?.slice(0, 20),
        title: e.summary,
        start: e.start?.date || e.start?.dateTime,
        status: e.status,
        category_prop: e.extendedProperties?.private?.category || null,
      }));
    } catch (primaryErr: unknown) {
      report.primary_events_error = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
      if (primaryErr && typeof primaryErr === "object" && "code" in primaryErr) {
        report.primary_events_error_code = (primaryErr as { code: number }).code;
      }
      if (primaryErr && typeof primaryErr === "object" && "response" in primaryErr) {
        const resp = (primaryErr as { response: { data: unknown } }).response;
        report.primary_events_error_data = resp?.data;
      }
    }

    // 6. Try to list events from system calendar
    try {
      const systemCalId = await getOrCreateSystemCalendar(calendar);
      report.system_calendar_id = systemCalId;

      const { data: sysEvents } = await calendar.events.list({
        calendarId: systemCalId,
        singleEvents: true,
        showDeleted: false,
        maxResults: 10,
        timeMin: thirtyDaysAgo.toISOString(),
        timeMax: twelveMonthsAhead.toISOString(),
        orderBy: "startTime",
      });

      report.system_events_total = sysEvents.items?.length || 0;
      report.system_first_3 = (sysEvents.items || []).slice(0, 3).map((e) => ({
        id: e.id?.slice(0, 20),
        title: e.summary,
        start: e.start?.date || e.start?.dateTime,
      }));
    } catch (sysErr) {
      report.system_events_error = sysErr instanceof Error ? sysErr.message : String(sysErr);
    }

    // 7. Check sync tokens stored in DB
    const supabase = getSupabaseAdmin();
    const { data: syncSettings } = await supabase
      .from("settings")
      .select("key, value")
      .like("key", "gcal_%");

    report.stored_sync_tokens = (syncSettings || []).map((s) => ({
      key: s.key,
      value_length: s.value?.length || 0,
      value_preview: s.value ? s.value.slice(0, 30) + "..." : "null",
    }));

    // 8. Check calendar_entries count
    const { count } = await supabase
      .from("calendar_entries")
      .select("*", { count: "exact", head: true });
    report.local_entries_count = count;

    // 9. Try a raw insert to check if columns work
    try {
      const { error: testInsErr } = await supabase.from("calendar_entries").insert({
        title: "__debug_test__",
        category: "outro",
        start_date: "2026-01-01",
        all_day: true,
      });
      if (testInsErr) {
        report.test_insert_error = testInsErr.message;
        report.test_insert_code = testInsErr.code;
        report.test_insert_details = testInsErr.details;
      } else {
        report.test_insert_ok = true;
        // Clean up
        await supabase.from("calendar_entries").delete().eq("title", "__debug_test__");
      }
    } catch (testErr) {
      report.test_insert_exception = testErr instanceof Error ? testErr.message : String(testErr);
    }

    return NextResponse.json(report);
  } catch (err) {
    report.fatal_error = err instanceof Error ? err.message : String(err);
    return NextResponse.json(report, { status: 500 });
  }
}
