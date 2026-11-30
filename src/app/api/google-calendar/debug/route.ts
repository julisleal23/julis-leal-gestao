import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function GET() {
  const hasClientId = !!process.env.GOOGLE_CLIENT_ID;
  const hasClientSecret = !!process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || null;
  const hasServiceKey = !!process.env.SUPABASE_SERVICE_ROLE_KEY;
  const serviceKeyPrefix = process.env.SUPABASE_SERVICE_ROLE_KEY?.slice(0, 10) || null;

  let settingsTableExists = false;
  let tokensRowExists = false;
  let dbError: string | null = null;

  if (hasServiceKey && process.env.NEXT_PUBLIC_SUPABASE_URL) {
    try {
      const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      );
      const { data, error } = await supabase
        .from("settings")
        .select("key, updated_at")
        .eq("key", "google_calendar_tokens")
        .maybeSingle();

      if (error) {
        dbError = error.message;
      } else {
        settingsTableExists = true;
        tokensRowExists = !!data;
      }
    } catch (err) {
      dbError = err instanceof Error ? err.message : "unknown error";
    }
  }

  return NextResponse.json({
    env: {
      GOOGLE_CLIENT_ID: hasClientId,
      GOOGLE_CLIENT_SECRET: hasClientSecret,
      GOOGLE_REDIRECT_URI: redirectUri,
      SUPABASE_SERVICE_ROLE_KEY: hasServiceKey,
      SERVICE_KEY_PREFIX: serviceKeyPrefix,
      NEXT_PUBLIC_SUPABASE_URL: !!process.env.NEXT_PUBLIC_SUPABASE_URL,
    },
    db: {
      settingsTableExists,
      tokensRowExists,
      error: dbError,
    },
    expected_redirect_uri: "https://julis-leal-gestao.netlify.app/api/google-calendar/callback",
  });
}
