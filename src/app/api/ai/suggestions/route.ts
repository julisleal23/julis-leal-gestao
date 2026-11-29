import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import Anthropic from "@anthropic-ai/sdk";

const MAX_MESSAGE_LENGTH = 2000;

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "ANTHROPIC_API_KEY não configurada. Adicione a variável no Netlify." },
      { status: 503 }
    );
  }

  let body: {
    message: string;
    context: {
      name: string;
      status?: string;
      eventType?: string;
      eventDate?: string;
      venue?: string;
      estimatedValue?: number;
      notes?: string;
      origin?: string;
    };
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  if (!body.message || typeof body.message !== "string") {
    return NextResponse.json({ error: "Mensagem obrigatória" }, { status: 400 });
  }

  if (body.message.length > MAX_MESSAGE_LENGTH) {
    return NextResponse.json(
      { error: `Mensagem muito longa (máx. ${MAX_MESSAGE_LENGTH} caracteres)` },
      { status: 400 }
    );
  }

  const ctx = body.context || { name: "Cliente" };

  const contextLines = [
    `Nome: ${ctx.name}`,
    ctx.status && `Status: ${ctx.status}`,
    ctx.eventType && `Tipo de evento: ${ctx.eventType}`,
    ctx.eventDate && `Data do evento: ${ctx.eventDate}`,
    ctx.venue && `Local: ${ctx.venue}`,
    ctx.estimatedValue && `Valor estimado: R$ ${ctx.estimatedValue}`,
    ctx.origin && `Origem: ${ctx.origin}`,
    ctx.notes && `Observações: ${ctx.notes}`,
  ]
    .filter(Boolean)
    .join("\n");

  const client = new Anthropic({ apiKey });

  try {
    const response = await client.messages.create({
      model: "claude-sonnet-5-5",
      max_tokens: 1024,
      system: `Você é a assistente de respostas da Julis Leal Fotografia. A Julis é fotógrafa de casamentos e eventos.

Regras de tom:
- Português do Brasil, direto e informal (como conversa no WhatsApp)
- Sem emojis
- Sem enrolação ou formalidade excessiva
- Nunca cite o nome do local do evento na resposta (o cliente já sabe onde é)
- Nunca chame os pacotes da Julis de "genéricos" ou use termos vagos tipo "nossos pacotes"
- Seja acolhedora mas objetiva
- Respostas curtas (2-4 frases no máximo)

Dados do lead/cliente para contexto:
${contextLines}

Gere exatamente 3 sugestões de resposta para a mensagem do cliente. Cada sugestão deve ter um tom levemente diferente (uma mais direta, uma mais acolhedora, uma mais detalhada). Responda APENAS em formato JSON, sem markdown, sem code blocks:
{"suggestions":["resposta1","resposta2","resposta3"]}`,
      messages: [
        {
          role: "user",
          content: `Mensagem do cliente:\n"${body.message}"`,
        },
      ],
    });

    const textBlock = response.content.find(
      (b): b is Anthropic.TextBlock => b.type === "text"
    );

    if (!textBlock) {
      return NextResponse.json(
        { error: "Resposta vazia da IA" },
        { status: 500 }
      );
    }

    let parsed: { suggestions: string[] };
    try {
      parsed = JSON.parse(textBlock.text);
    } catch {
      return NextResponse.json(
        { error: "Formato de resposta inesperado" },
        { status: 500 }
      );
    }

    return NextResponse.json({ suggestions: parsed.suggestions });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      return NextResponse.json(
        { error: "ANTHROPIC_API_KEY inválida. Verifique a variável no Netlify." },
        { status: 503 }
      );
    }
    if (error instanceof Anthropic.RateLimitError) {
      return NextResponse.json(
        { error: "Limite de requisições atingido. Tente novamente em alguns segundos." },
        { status: 429 }
      );
    }
    console.error("AI suggestion error:", error);
    return NextResponse.json(
      { error: "Erro ao gerar sugestões" },
      { status: 500 }
    );
  }
}
