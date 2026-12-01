import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { SuggestionError, suggestForConversation, suggestForMessage } from "@/lib/whatsapp/ai-suggestions";

export const dynamic = "force-dynamic";

const MAX_MESSAGE_LENGTH = 2000;

interface LegacyContext {
  name: string;
  status?: string;
  eventType?: string;
  eventDate?: string;
  venue?: string;
  estimatedValue?: number;
  notes?: string;
  origin?: string;
}

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  let body: { conversationId?: string; message?: string; context?: LegacyContext };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  try {
    if (body.conversationId) {
      const result = await suggestForConversation(supabase, body.conversationId);
      return NextResponse.json({
        suggestions: result.suggestions.map((s) => s.text),
        details: result.suggestions,
        firstReply: result.firstReply,
        availability: result.availability,
      });
    }

    if (!body.message || typeof body.message !== "string") {
      return NextResponse.json({ error: "Mensagem obrigatória" }, { status: 400 });
    }
    if (body.message.length > MAX_MESSAGE_LENGTH) {
      return NextResponse.json({ error: `Mensagem muito longa (máx. ${MAX_MESSAGE_LENGTH} caracteres)` }, { status: 400 });
    }

    const ctx = body.context || { name: "Cliente" };
    const result = await suggestForMessage(
      body.message,
      {
        Nome: ctx.name,
        Status: ctx.status,
        "Tipo de evento": ctx.eventType,
        "Data do evento": ctx.eventDate,
        "Valor estimado": ctx.estimatedValue,
        Origem: ctx.origin,
        Observações: ctx.notes,
      },
      supabase
    );
    return NextResponse.json({ suggestions: result.suggestions.map((s) => s.text), details: result.suggestions });
  } catch (error) {
    if (error instanceof SuggestionError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("AI suggestion error:", error);
    return NextResponse.json({ error: "Erro ao gerar sugestões" }, { status: 500 });
  }
}
