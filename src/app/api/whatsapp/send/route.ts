import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createClient as createServiceClient } from "@supabase/supabase-js";

const MAX_MESSAGE_LENGTH = 4096;
const PHONE_REGEX = /^\d{10,15}$/;

function getServiceSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createServiceClient(url, key);
}

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (!accessToken || !phoneNumberId) {
    return NextResponse.json(
      { error: "WHATSAPP_ACCESS_TOKEN ou WHATSAPP_PHONE_NUMBER_ID não configurados. Adicione as variáveis no Netlify." },
      { status: 503 }
    );
  }

  let body: { to: string; message: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  if (!body.to || !body.message) {
    return NextResponse.json({ error: "Campos 'to' e 'message' são obrigatórios" }, { status: 400 });
  }

  const phone = body.to.replace(/\D/g, "");
  if (!PHONE_REGEX.test(phone)) {
    return NextResponse.json({ error: "Número de telefone inválido (10-15 dígitos)" }, { status: 400 });
  }

  if (body.message.length > MAX_MESSAGE_LENGTH) {
    return NextResponse.json(
      { error: `Mensagem muito longa (máx. ${MAX_MESSAGE_LENGTH} caracteres)` },
      { status: 400 }
    );
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: phone,
          type: "text",
          text: { body: body.message },
        }),
      }
    );

    const data = await res.json();

    if (!res.ok) {
      console.error("WhatsApp send error:", data);
      const errorMsg = data?.error?.message || "Erro ao enviar mensagem";
      return NextResponse.json({ error: errorMsg }, { status: res.status });
    }

    const wamid = data?.messages?.[0]?.id || null;

    const serviceClient = getServiceSupabase();
    if (serviceClient) {
      await serviceClient.from("whatsapp_messages").insert({
        wamid,
        phone,
        direction: "outgoing",
        body: body.message,
        status: "sent",
      });
    }

    return NextResponse.json({ success: true, wamid });
  } catch (error) {
    console.error("WhatsApp send error:", error);
    return NextResponse.json({ error: "Erro de conexão com a API do WhatsApp" }, { status: 500 });
  }
}
