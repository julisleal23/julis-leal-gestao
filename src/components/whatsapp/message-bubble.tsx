"use client";

import { AlertTriangle, Check, CheckCheck, Clock, FileText, RotateCw, Smartphone } from "lucide-react";
import { cn, formatCurrency } from "@/lib/utils";
import type { WhatsAppMessage } from "@/types/database";

function StatusIcon({ status }: { status: WhatsAppMessage["status"] }) {
  switch (status) {
    case "queued":
      return <Clock className="h-3 w-3" />;
    case "sent":
      return <Check className="h-3 w-3" />;
    case "delivered":
      return <CheckCheck className="h-3 w-3" />;
    case "read":
      return <CheckCheck className="h-3 w-3 text-sky-300" />;
    case "failed":
      return <AlertTriangle className="h-3 w-3 text-red-300" />;
    default:
      return null;
  }
}

function MediaContent({ message, outgoing }: { message: WhatsAppMessage; outgoing: boolean }) {
  const mediaId = (message.metadata?.media_id as string | undefined) || null;
  if (!mediaId) return null;
  const src = `/api/whatsapp/media/${encodeURIComponent(mediaId)}`;

  switch (message.message_type) {
    case "image":
    case "sticker":
      return (
        <a href={src} target="_blank" rel="noreferrer" className="mb-1 block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="Imagem recebida" loading="lazy" className="max-h-64 max-w-full rounded-md object-cover" />
        </a>
      );
    case "audio":
      return <audio controls preload="none" src={src} className="mb-1 h-10 w-60 max-w-full" />;
    case "video":
      return <video controls preload="none" src={src} className="mb-1 max-h-64 max-w-full rounded-md" />;
    case "document":
      return (
        <a
          href={src}
          target="_blank"
          rel="noreferrer"
          className={cn(
            "mb-1 flex items-center gap-2 rounded-md px-2 py-1.5 text-xs underline-offset-2 hover:underline",
            outgoing ? "bg-white/10" : "bg-neutral-50"
          )}
        >
          <FileText className="h-4 w-4 shrink-0" />
          {(message.metadata?.filename as string) || "Abrir documento"}
        </a>
      );
    default:
      return null;
  }
}

interface MessageBubbleProps {
  message: WhatsAppMessage;
  onRetry?: (id: string) => void;
}

export function MessageBubble({ message, onRetry }: MessageBubbleProps) {
  const outgoing = message.direction === "outgoing";
  const time = new Date(message.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const hasMedia = !!message.metadata?.media_id;
  const hideBody = hasMedia && /^\[(Imagem|Vídeo|Áudio|Mensagem de voz|Figurinha)\]$/.test(message.body);
  const cost = Number(message.estimated_cost_brl || 0);

  return (
    <div className={cn("flex", outgoing ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[80%] rounded-lg px-3 py-2 text-sm shadow-sm",
          outgoing ? "bg-brand-600 text-white" : "border border-neutral-200 bg-white text-neutral-800",
          message.status === "failed" && "ring-2 ring-red-300"
        )}
      >
        {message.message_type === "template" && (
          <p className={cn("mb-1 text-[10px] font-semibold uppercase tracking-wide", outgoing ? "text-brand-200" : "text-neutral-400")}>
            Template {message.template_name ? `· ${message.template_name}` : ""}
          </p>
        )}
        <MediaContent message={message} outgoing={outgoing} />
        {!hideBody && <p className="whitespace-pre-wrap break-words">{message.body}</p>}

        <div className={cn("mt-1 flex items-center justify-end gap-1.5 text-[10px]", outgoing ? "text-brand-200" : "text-neutral-400")}>
          {message.source === "app" && (
            <span className="flex items-center gap-0.5" title="Enviada pelo app no celular (grátis)">
              <Smartphone className="h-3 w-3" /> celular
            </span>
          )}
          {message.source === "history" && <span>importada</span>}
          {outgoing && message.source === "api" && message.status !== "failed" && (
            <span title="Custo estimado pela tabela da Meta">{cost > 0 ? formatCurrency(cost) : "grátis"}</span>
          )}
          <span>{time}</span>
          {outgoing && <StatusIcon status={message.status} />}
        </div>

        {message.status === "failed" && (
          <div className="mt-1.5 rounded bg-red-50 px-2 py-1 text-[11px] text-red-700">
            <p>{message.error_message || "Falha no envio"}</p>
            {onRetry && message.source === "api" && (
              <button
                onClick={() => onRetry(message.id)}
                className="mt-1 inline-flex items-center gap-1 font-medium text-red-800 hover:underline"
              >
                <RotateCw className="h-3 w-3" /> Tentar de novo
              </button>
            )}
          </div>
        )}
        {message.status === "queued" && message.error_message && (
          <p className="mt-1 text-[10px] text-amber-200">{message.error_message}</p>
        )}
      </div>
    </div>
  );
}
