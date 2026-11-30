import { NextRequest, NextResponse } from "next/server";
import { getOAuth2Client } from "@/lib/google-calendar";
import { createClient } from "@supabase/supabase-js";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const error = request.nextUrl.searchParams.get("error");

  if (error) {
    console.error("Google OAuth denied:", error);
    return NextResponse.redirect(
      new URL(`/configuracoes?gcal=error&reason=${encodeURIComponent(error)}`, request.url)
    );
  }

  if (!code) {
    return NextResponse.redirect(new URL("/configuracoes?gcal=error&reason=no_code", request.url));
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error("SUPABASE_SERVICE_ROLE_KEY not configured");
    return NextResponse.redirect(
      new URL("/configuracoes?gcal=error&reason=missing_service_key", request.url)
    );
  }

  try {
    const oauth2Client = getOAuth2Client();
    const { tokens } = await oauth2Client.getToken(code);

    if (!tokens.access_token) {
      console.error("No access_token returned from Google");
      return NextResponse.redirect(
        new URL("/configuracoes?gcal=error&reason=no_access_token", request.url)
      );
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const { error: dbError } = await supabase.from("settings").upsert(
      {
        key: "google_calendar_tokens",
        value: JSON.stringify({
          access_token: tokens.access_token,
          refresh_token: tokens.refresh_token,
          expiry_date: tokens.expiry_date,
        }),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" }
    );

    if (dbError) {
      console.error("Failed to save tokens:", dbError);
      return NextResponse.redirect(
        new URL("/configuracoes?gcal=error&reason=db_save_failed", request.url)
      );
    }

    return NextResponse.redirect(new URL("/configuracoes?gcal=success", request.url));
  } catch (err) {
    console.error("Google Calendar OAuth error:", err);
    const reason = err instanceof Error ? err.message.slice(0, 100) : "token_exchange";
    return NextResponse.redirect(
      new URL(`/configuracoes?gcal=error&reason=${encodeURIComponent(reason)}`, request.url)
    );
  }
}
