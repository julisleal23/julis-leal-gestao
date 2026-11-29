import { google } from "googleapis";

const SCOPES = ["https://www.googleapis.com/auth/calendar"];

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

export const CATEGORY_COLOR_MAP: Record<string, string> = {
  casamento: "9",    // blueberry (bold blue)
  reuniao: "3",      // grape (purple)
  ensaio: "10",      // basil (green)
  pre_wedding: "4",  // flamingo (pink)
  entrega: "7",      // peacock (teal)
  pessoal: "5",      // banana (yellow)
  outro: "8",        // graphite (gray)
};
