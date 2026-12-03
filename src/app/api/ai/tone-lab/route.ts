import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { SuggestionError, suggestForTranscript, type LabMessage } from "@/lib/whatsapp/ai-suggestions";

export const dynamic = "force-dynamic";

// Replays a past conversation for tone tuning. Nothing is stored or sent to anyone.
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  let body: { messages?: LabMessage[]; clientName?: string; weddingDate?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const messages = (body.messages || [])
    .filter((m) => (m.from === "cliente" || m.from === "julis") && typeof m.text === "string" && m.text.trim())
    .slice(-30)
    .map((m) => ({ from: m.from, text: m.text.slice(0, 2000), at: typeof m.at === "string" ? m.at.slice(0, 16) : null }));
  if (messages.length === 0) return NextResponse.json({ error: "Conversa vazia" }, { status: 400 });

  try {
    const result = await suggestForTranscript(supabase, {
      messages,
      clientName: body.clientName?.slice(0, 80) || null,
      weddingDate: body.weddingDate && /^\d{4}-\d{2}-\d{2}$/.test(body.weddingDate) ? body.weddingDate : null,
    });
    return NextResponse.json({ details: result.suggestions, firstReply: result.firstReply });
  } catch (error) {
    if (error instanceof SuggestionError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Tone lab error:", error);
    return NextResponse.json({ error: "Erro ao gerar sugestões" }, { status: 500 });
  }
}
