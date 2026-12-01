import { NextRequest, NextResponse } from "next/server";
import { canSend, downloadMedia, getMediaInfo } from "@/lib/whatsapp/graph";
import { jsonError, requireUser } from "@/lib/whatsapp/route-helpers";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (!user) return jsonError("Não autorizado", 401);
  if (!canSend()) return jsonError("WhatsApp não configurado", 503);

  const { id } = await params;
  if (!/^[\w.-]{1,128}$/.test(id)) return jsonError("Mídia inválida", 400);

  try {
    const info = await getMediaInfo(id);
    const media = await downloadMedia(info.url);
    if (!media.ok || !media.body) return jsonError("Mídia indisponível (a Meta guarda arquivos por tempo limitado)", 404);
    return new NextResponse(media.body, {
      headers: {
        "Content-Type": info.mime_type || media.headers.get("content-type") || "application/octet-stream",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Erro ao baixar mídia", 502);
  }
}
