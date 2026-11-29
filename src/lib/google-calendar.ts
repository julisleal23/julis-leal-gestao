import { google, calendar_v3 } from "googleapis";

const SCOPES = ["https://www.googleapis.com/auth/calendar"];

export const SYSTEM_CALENDAR_NAME = "Julis Leal Gestão";
export const SYSTEM_SOURCE_TAG = "julis-leal-gestao";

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
      timeZone: "America/Sao_Paulo",
    },
  });

  return created.id!;
}

export function isSystemEvent(event: calendar_v3.Schema$Event): boolean {
  return event.extendedProperties?.private?.source === SYSTEM_SOURCE_TAG;
}

export const CATEGORY_COLOR_MAP: Record<string, string> = {
  casamento: "9",    // blueberry (bold blue)
  reuniao: "3",      // grape (purple)
  ensaio: "10",      // basil (green)
  pre_wedding: "4",  // flamingo (pink)
  entrega: "7",      // peacock (teal)
  pessoal: "5",      // banana (yellow)
  outro: "8",        // graphite (gray)
};
