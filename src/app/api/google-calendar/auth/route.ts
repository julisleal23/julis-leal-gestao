import { NextRequest, NextResponse } from "next/server";
import { getAuthUrl } from "@/lib/google-calendar";

export async function GET(req: NextRequest) {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return NextResponse.json(
      { error: "Google Calendar não configurado. Adicione GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET no Netlify." },
      { status: 503 }
    );
  }

  if (!process.env.GOOGLE_REDIRECT_URI) {
    return NextResponse.json(
      { error: "GOOGLE_REDIRECT_URI não configurado no Netlify." },
      { status: 503 }
    );
  }

  try {
    const url = getAuthUrl();
    return NextResponse.json({ url });
  } catch (err) {
    console.error("Error generating auth URL:", err);
    return NextResponse.json(
      { error: "Erro ao gerar URL de autenticação" },
      { status: 500 }
    );
  }
}
