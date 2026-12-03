"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, FlaskConical, MessageCircle } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { ConversationList } from "@/components/whatsapp/conversation-list";
import { ChatThread } from "@/components/whatsapp/chat-thread";
import { ContactPanel, type Option } from "@/components/whatsapp/contact-panel";
import { useWhatsAppInbox } from "@/hooks/use-whatsapp";
import { useLeads } from "@/hooks/use-leads";
import { useClients } from "@/hooks/use-clients";
import { createClient } from "@/lib/supabase/client";
import { cn, formatDate } from "@/lib/utils";
import { formatWhatsAppPhone } from "@/lib/whatsapp/phone";
import type { WhatsAppConversation } from "@/types/database";

interface IntegrationStatus {
  ready: boolean;
  vars: Record<string, boolean>;
  phone_error: string | null;
}

export default function WhatsAppPage() {
  const inbox = useWhatsAppInbox();
  const { leads } = useLeads();
  const { clients } = useClients();
  const [weddings, setWeddings] = useState<Option[]>([]);
  const [status, setStatus] = useState<IntegrationStatus | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);

  useEffect(() => {
    setInfoOpen(window.matchMedia("(min-width: 1280px)").matches);
  }, []);

  useEffect(() => {
    fetch("/api/whatsapp/status")
      .then((r) => (r.ok ? r.json() : null))
      .then(setStatus)
      .catch(() => setStatus(null));

    createClient()
      .from("weddings")
      .select("id, date, partner1:clients!weddings_partner1_id_fkey(name), partner2:clients!weddings_partner2_id_fkey(name)")
      .order("date", { ascending: false })
      .then(({ data }) => {
        setWeddings(
          (data || []).map((w) => {
            const p1 = (w.partner1 as unknown as { name?: string } | null)?.name;
            const p2 = (w.partner2 as unknown as { name?: string } | null)?.name;
            return { id: w.id, label: `${[p1, p2].filter(Boolean).join(" & ") || "Casamento"} · ${formatDate(`${w.date}T12:00:00`)}` };
          })
        );
      });
  }, []);

  const getName = useCallback(
    (conv: WhatsAppConversation) => {
      if (conv.client_id) {
        const c = clients.find((x) => x.id === conv.client_id);
        if (c) return c.name;
      }
      if (conv.lead_id) {
        const l = leads.find((x) => x.id === conv.lead_id);
        if (l && !l.name.startsWith("WhatsApp +")) return l.name;
      }
      return conv.contact_name || formatWhatsAppPhone(conv.phone);
    },
    [clients, leads]
  );

  const leadOptions = useMemo<Option[]>(
    () =>
      [...leads]
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
        .map((l) => ({ id: l.id, label: l.wedding_date ? `${l.name} · ${formatDate(`${l.wedding_date}T12:00:00`)}` : l.name })),
    [leads]
  );
  const clientOptions = useMemo<Option[]>(
    () => [...clients].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")).map((c) => ({ id: c.id, label: c.name })),
    [clients]
  );

  const selected = inbox.selected;
  const missingVars = status ? Object.entries(status.vars).filter(([, ok]) => !ok).map(([k]) => k) : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader
          title="WhatsApp"
          description={`${inbox.conversations.filter((c) => !c.archived).length} conversas · respostas dentro de 24h são grátis`}
        />
        <Link
          href="/whatsapp/laboratorio"
          className="flex items-center gap-1.5 rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-50"
        >
          <FlaskConical className="h-3.5 w-3.5" /> Laboratório de tom da IA
        </Link>
      </div>

      {status && !status.ready && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">WhatsApp ainda não conectado</p>
            <p className="mt-0.5 text-xs">
              {missingVars.length > 0
                ? `Faltam no Netlify: ${missingVars.join(", ")}.`
                : status.phone_error || "Verifique a conexão com a Meta."}{" "}
              <Link href="/configuracoes?tab=whatsapp" className="font-medium underline">Ver passo a passo</Link>
            </p>
          </div>
        </div>
      )}

      {inbox.loading ? (
        <div className="py-12 text-center text-sm text-neutral-500">Carregando conversas...</div>
      ) : inbox.conversations.length === 0 ? (
        <EmptyState
          icon={MessageCircle}
          title="Nenhuma conversa ainda"
          description="Quando clientes escreverem no WhatsApp, as conversas aparecem aqui e viram leads automaticamente."
        />
      ) : (
        <div className="flex h-[calc(100vh-12rem)] min-h-[520px] overflow-hidden rounded-lg border border-neutral-200 bg-white">
          <div className={cn("w-full border-r border-neutral-200 md:w-80 md:min-w-[300px] md:max-w-[340px]", selected && "hidden md:block")}>
            <ConversationList
              conversations={inbox.conversations}
              selectedId={inbox.selectedId}
              onSelect={inbox.select}
              getName={getName}
            />
          </div>

          {selected ? (
            <>
              <ChatThread
                conversation={selected}
                name={getName(selected)}
                messages={inbox.messages}
                loading={inbox.messagesLoading}
                templates={inbox.templates}
                materials={inbox.materials}
                onBack={() => inbox.select(null)}
                onToggleInfo={() => setInfoOpen((v) => !v)}
                onSendText={inbox.sendText}
                onSendMaterial={inbox.sendMaterial}
                onSendTemplate={inbox.sendTemplate}
                onRetry={inbox.retryMessage}
                onSuggest={inbox.suggest}
              />
              {infoOpen && (
                <>
                  <div className="fixed inset-0 z-30 bg-black/30 xl:hidden" onClick={() => setInfoOpen(false)} />
                  <aside className="fixed inset-y-0 right-0 z-40 w-80 max-w-[90vw] border-l border-neutral-200 shadow-xl xl:static xl:z-auto xl:shadow-none">
                    <ContactPanel
                      conversation={selected}
                      name={getName(selected)}
                      messages={inbox.messages}
                      leads={leadOptions}
                      clients={clientOptions}
                      weddings={weddings}
                      onUpdate={(patch) => inbox.updateConversation(selected.id, patch)}
                      onCheckAvailability={inbox.checkAvailability}
                      onClose={() => setInfoOpen(false)}
                    />
                  </aside>
                </>
              )}
            </>
          ) : (
            <div className="hidden flex-1 items-center justify-center text-neutral-400 md:flex">
              <div className="text-center">
                <MessageCircle className="mx-auto h-12 w-12 text-neutral-300" />
                <p className="mt-2 text-sm">Selecione uma conversa</p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
