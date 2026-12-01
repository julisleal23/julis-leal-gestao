import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { jsonError } from "@/lib/whatsapp/route-helpers";
import { validateTemplateInput } from "@/lib/whatsapp/template-validation";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return jsonError("Não autorizado", 401);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return jsonError("JSON inválido", 400);
  }

  const parsed = validateTemplateInput(body, true);
  if ("error" in parsed) return jsonError(parsed.error, 400);

  const { data, error } = await supabase
    .from("whatsapp_templates")
    .insert({ ...parsed.value, category: "utility" })
    .select("*")
    .single();
  if (error) {
    return jsonError(error.code === "23505" ? "Já existe um template com esse nome." : error.message, 400);
  }
  return NextResponse.json({ template: data });
}
