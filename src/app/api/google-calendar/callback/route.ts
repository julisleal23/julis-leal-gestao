import { NextRequest, NextResponse } from "next/server";
import { getOAuth2Client } from "@/lib/google-calendar";
import { createClient } from "@supabase/supabase-js";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");

  if (!code) {
    return NextResponse.redirect(new URL("/configuracoes?gcal=error&reason=no_code", request.url));
  }

  try {
    const oauth2Client = getOAuth2Client();
    const { tokens } = await oauth2Client.getToken(code);

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    await supabase.from("settings").upsert({
      key: "google_calendar_tokens",
      value: JSON.stringify({
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        expiry_date: tokens.expiry_date,
      }),
      updated_at: new Date().toISOString(),
    }, { onConflict: "key" });

    return NextResponse.redirect(new URL("/configuracoes?gcal=success", request.url));
  } catch (error) {
    console.error("Google Calendar OAuth error:", error);
    return NextResponse.redirect(new URL("/configuracoes?gcal=error&reason=token_exchange", request.url));
  }
}
