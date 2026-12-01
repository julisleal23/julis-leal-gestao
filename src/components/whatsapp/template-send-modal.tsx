"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import type { WhatsAppTemplate } from "@/types/database";

interface TemplateSendModalProps {
  open: boolean;
  onClose: () => void;
  templates: WhatsAppTemplate[];
  contactFirstName: string;
  windowOpen: boolean;
  onSend: (templateId: string, variables: string[]) => Promise<void>;
}

function render(body: string, vars: string[]): string {
  return body.replace(/\{\{(\d+)\}\}/g, (_, n) => vars[Number(n) - 1] || `{{${n}}}`);
}

export function TemplateSendModal({ open, onClose, templates, contactFirstName, windowOpen, onSend }: TemplateSendModalProps) {
  const [templateId, setTemplateId] = useState("");
  const [vars, setVars] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const template = useMemo(() => templates.find((t) => t.id === templateId) || null, [templates, templateId]);

  useEffect(() => {
    if (!template) return;
    setVars(template.variables.map((v) => (v.key === "nome" ? contactFirstName : "")));
  }, [template, contactFirstName]);

  useEffect(() => {
    if (open) {
      setError(null);
      setTemplateId(templates[0]?.id || "");
    }
  }, [open, templates]);

  async function handleSend() {
    if (!template) return;
    setSending(true);
    setError(null);
    try {
      await onSend(template.id, vars);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao enviar");
    } finally {
      setSending(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Enviar template de utilidade" description="Para falar com a cliente fora da janela de 24h">
      {templates.length === 0 ? (
        <div className="space-y-3 text-sm text-neutral-600">
          <p>Nenhum template aprovado pela Meta ainda.</p>
          <Link href="/configuracoes?tab=whatsapp" className="font-medium text-brand-600 hover:underline">
            Ver templates em Configurações &gt; Integrações &gt; WhatsApp
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          <Select
            id="template"
            label="Template"
            value={templateId}
            onChange={(e) => setTemplateId(e.target.value)}
            options={templates.map((t) => ({ value: t.id, label: t.label }))}
          />
          {template?.variables.map((v, i) => (
            <div key={i} className="space-y-1">
              <label className="block text-xs font-medium text-neutral-600">
                {`{{${i + 1}}}`} · {v.key}
              </label>
              <input
                value={vars[i] || ""}
                onChange={(e) => setVars((prev) => prev.map((p, j) => (j === i ? e.target.value : p)))}
                placeholder={v.example}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
          ))}
          {template && (
            <div className="rounded-lg bg-neutral-50 p-3 text-sm text-neutral-700 whitespace-pre-wrap">
              {render(template.body, vars)}
            </div>
          )}
          <p className="text-xs text-neutral-500">
            {windowOpen
              ? "Janela de 24h aberta: template de utilidade sai grátis."
              : "Fora da janela de 24h: custo estimado de cerca de R$ 0,04 (utilidade)."}
          </p>
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={onClose}>Cancelar</Button>
            <Button size="sm" onClick={handleSend} disabled={sending || !template || vars.some((v) => !v.trim())}>
              {sending ? "Enviando..." : "Aprovar e enviar"}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
