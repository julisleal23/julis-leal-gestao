"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { FUNNEL_STAGE_COLORS, FUNNEL_STAGE_OPTIONS } from "@/lib/constants";
import { isWindowOpen } from "@/lib/whatsapp/pricing";
import type { WhatsAppConversation } from "@/types/database";

interface ConversationListProps {
  conversations: WhatsAppConversation[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  getName: (conv: WhatsAppConversation) => string;
}

export function formatListTime(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "Ontem";
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

function initials(name: string): string {
  const parts = name.replace(/[^\p{L}\s]/gu, "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts[1]?.[0] || "")).toUpperCase();
}

export function ConversationList({ conversations, selectedId, onSelect, getName }: ConversationListProps) {
  const [search, setSearch] = useState("");
  const [stage, setStage] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, "");
    return conversations.filter((c) => {
      if (c.archived !== showArchived) return false;
      if (stage && c.funnel_stage !== stage) return false;
      if (!q) return true;
      return getName(c).toLowerCase().includes(q) || (qDigits.length >= 3 && c.phone.includes(qDigits));
    });
  }, [conversations, search, stage, showArchived, getName]);

  const unreadTotal = conversations.filter((c) => !c.archived && c.unread_count > 0).length;

  return (
    <div className="flex h-full flex-col">
      <div className="space-y-2 border-b border-neutral-100 p-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            placeholder="Buscar nome ou telefone..."
            className="w-full rounded-lg border border-neutral-300 bg-white py-2 pl-10 pr-4 text-sm placeholder:text-neutral-400 focus:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
          <button
            onClick={() => setStage(null)}
            className={cn(
              "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
              !stage ? "bg-neutral-800 text-white" : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
            )}
          >
            Todas{unreadTotal > 0 ? ` · ${unreadTotal}` : ""}
          </button>
          {FUNNEL_STAGE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setStage(stage === opt.value ? null : opt.value)}
              className={cn(
                "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                stage === opt.value
                  ? cn(FUNNEL_STAGE_COLORS[opt.value].bg, FUNNEL_STAGE_COLORS[opt.value].text, "ring-1 ring-current")
                  : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {filtered.length === 0 && (
          <p className="px-4 py-8 text-center text-sm text-neutral-400">Nenhuma conversa encontrada</p>
        )}
        {filtered.map((conv) => {
          const name = getName(conv);
          const open = isWindowOpen(conv.last_incoming_at);
          const stageColor = FUNNEL_STAGE_COLORS[conv.funnel_stage];
          const stageLabel = FUNNEL_STAGE_OPTIONS.find((o) => o.value === conv.funnel_stage)?.label;
          return (
            <button
              key={conv.id}
              onClick={() => onSelect(conv.id)}
              className={cn(
                "flex w-full items-start gap-3 border-b border-neutral-50 px-4 py-3 text-left transition-colors",
                selectedId === conv.id ? "bg-brand-50" : "hover:bg-neutral-50"
              )}
            >
              <div className="relative shrink-0">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-100 text-xs font-semibold text-neutral-600">
                  {initials(name)}
                </div>
                {open && (
                  <span
                    className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-500"
                    title="Janela de 24h aberta: responder é grátis"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className={cn("truncate text-sm text-neutral-900", conv.unread_count > 0 ? "font-semibold" : "font-medium")}>
                    {name}
                  </p>
                  <span className={cn("shrink-0 text-[11px]", conv.unread_count > 0 ? "text-emerald-600 font-medium" : "text-neutral-400")}>
                    {formatListTime(conv.last_message_at)}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center justify-between gap-2">
                  <p className="truncate text-xs text-neutral-500">{conv.last_message_preview || "Sem mensagens"}</p>
                  {conv.unread_count > 0 && (
                    <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 px-1.5 text-[10px] font-bold text-white">
                      {conv.unread_count}
                    </span>
                  )}
                </div>
                <span className={cn("mt-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-medium", stageColor?.bg, stageColor?.text)}>
                  {stageLabel}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <button
        onClick={() => setShowArchived(!showArchived)}
        className="border-t border-neutral-100 px-4 py-2 text-left text-xs text-neutral-500 hover:bg-neutral-50"
      >
        {showArchived ? "Voltar para conversas ativas" : "Ver arquivadas"}
      </button>
    </div>
  );
}
