import { google, calendar_v3 } from "googleapis";
import { createClient } from "@supabase/supabase-js";

const SCOPES = ["https://www.googleapis.com/auth/calendar"];

export const SYSTEM_CALENDAR_NAME = "Julis Leal Gestão";
export const SYSTEM_SOURCE_TAG = "julis-leal-gestao";
export const SAO_PAULO_TZ = "America/Sao_Paulo";

export const CATEGORY_COLOR_MAP: Record<string, string> = {
  casamento: "9",
  pre_wedding: "4",
  reuniao: "3",
  ensaio: "10",
  evento_lealprods: "6",
  entrega: "7",
  pessoal: "5",
  feriado: "2",
  outro: "8",
};

export function toSaoPauloDate(isoString: string): string {
  const d = new Date(isoString);
  return d.toLocaleDateString("sv-SE", { timeZone: SAO_PAULO_TZ });
}

export function toSaoPauloTime(isoString: string): string {
  const d = new Date(isoString);
  return d.toLocaleTimeString("sv-SE", { timeZone: SAO_PAULO_TZ, hour: "2-digit", minute: "2-digit", hour12: false });
}

export function getOAuth2Client() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
}

export function getAuthUrl() {
  const oauth2Client = getOAuth2Client();
  return oauth2Client.generateAuthUrl({
    access_type: "offline",
    scope: SCOPES,
    prompt: "consent",
  });
}

export function getSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export async function getTokens() {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("settings")
    .select("value")
    .eq("key", "google_calendar_tokens")
    .single();
  if (!data?.value) return null;
  return JSON.parse(data.value) as {
    access_token: string;
    refresh_token: string;
    expiry_date?: number;
  };
}

async function saveTokens(tokens: { access_token: string; refresh_token: string; expiry_date?: number }) {
  const supabase = getSupabaseAdmin();
  await supabase.from("settings").upsert(
    {
      key: "google_calendar_tokens",
      value: JSON.stringify(tokens),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" }
  );
}

export async function getCalendarClientWithRefresh() {
  const tokens = await getTokens();
  if (!tokens) return null;

  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials({
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expiry_date: tokens.expiry_date,
  });

  oauth2Client.on("tokens", async (newTokens) => {
    const updated = {
      access_token: newTokens.access_token || tokens.access_token,
      refresh_token: newTokens.refresh_token || tokens.refresh_token,
      expiry_date: newTokens.expiry_date || tokens.expiry_date,
    };
    await saveTokens(updated);
  });

  return google.calendar({ version: "v3", auth: oauth2Client });
}

export function getCalendarClient(accessToken: string, refreshToken: string) {
  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials({
    access_token: accessToken,
    refresh_token: refreshToken,
  });
  return google.calendar({ version: "v3", auth: oauth2Client });
}

export async function getOrCreateSystemCalendar(
  calendar: calendar_v3.Calendar
): Promise<string> {
  const { data: list } = await calendar.calendarList.list();
  const existing = list.items?.find(
    (cal) => cal.summary === SYSTEM_CALENDAR_NAME
  );
  if (existing?.id) return existing.id;

  const { data: created } = await calendar.calendars.insert({
    requestBody: {
      summary: SYSTEM_CALENDAR_NAME,
      description: "Agenda do sistema Julis Leal Gestão — casamentos, reuniões e compromissos profissionais.",
      timeZone: SAO_PAULO_TZ,
    },
  });
  return created.id!;
}

export function isSystemEvent(event: calendar_v3.Schema$Event): boolean {
  return event.extendedProperties?.private?.source === SYSTEM_SOURCE_TAG;
}

export function detectCategory(title: string): string {
  const t = title.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  if (/casamento|wedding|noiv[oa]/.test(t)) return "casamento";
  if (/pre.?wedding|pre.ensaio/.test(t)) return "pre_wedding";
  if (/reuniao|meeting|visita|call|zoom|meet/.test(t)) return "reuniao";
  if (/ensaio|session/.test(t)) return "ensaio";
  if (/lealprods|corporativo|evento\s+empresarial/.test(t)) return "evento_lealprods";
  if (/entrega|delivery|album|prazo|deadline/.test(t)) return "entrega";
  if (/pessoal|dentista|medico|folga|ferias|aniversario|parabens|niver/.test(t)) return "pessoal";
  if (/feriado|holiday/.test(t)) return "feriado";
  return "outro";
}
