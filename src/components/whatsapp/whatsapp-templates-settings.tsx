"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Loader2, Plus, RefreshCw, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { WHATSAPP_TEMPLATE_TRIGGER_LABELS } from "@/lib/constants";
import {
  MATERIALS_BUCKET, MATERIALS_SETTINGS_KEY, parseMaterials, type MaterialKey, type WhatsAppMaterial,
} from "@/lib/whatsapp/materials";
import type { WhatsAppTemplate } from "@/types/database";

const META_STATUS: Record<string, { label: string; cls: string }> = {
  nao_enviado: { label: "Ainda não enviado à Meta", cls: "bg-neutral-100 text-neutral-600" },
  PENDING: { label: "Em análise na Meta", cls: "bg-amber-50 text-amber-700" },
  APPROVED: { label: "Aprovado pela Meta", cls: "bg-green-50 text-green-700" },
  REJECTED: { label: "Rejeitado pela Meta", cls: "bg-red-50 text-red-700" },
  PAUSED: { label: "Pausado pela Meta", cls: "bg-red-50 text-red-700" },
  DISABLED: { label: "Desativado pela Meta", cls: "bg-red-50 text-red-700" },
  IN_APPEAL: { label: "Em recurso", cls: "bg-amber-50 text-amber-700" },
  FLAGGED: { label: "Sinalizado pela Meta", cls: "bg-amber-50 text-amber-700" },
};

interface ReminderPreview {
  template_label: string;
  automatic: boolean;
  contact_name: string;
  description: string;
  preview: string;
  skip_reason: string | null;
}

async function api(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Erro");
  return data;
}

function slugify(label: string): string {
  return label
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 60);
}

function TemplateCard({ template, onChanged }: { template: WhatsAppTemplate; onChanged: () => void }) {
  const editable = template.meta_status === "nao_enviado" || template.meta_status === "REJECTED";
  const [body, setBody] = useState(template.body);
  const [examples, setExamples] = useState(template.variables.map((v) => v.example));
  const [days, setDays] = useState(template.days_before);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const status = META_STATUS[template.meta_status] || META_STATUS.nao_enviado;
  const canAutomate =
    template.trigger_type !== "manual" && template.meta_status === "APPROVED" && template.approved_by_julis && template.category === "utility";
  const placeholderCount = useMemo(() => {
    const nums = [...body.matchAll(/\{\{(\d+)\}\}/g)].map((m) => Number(m[1]));
    return nums.length ? Math.max(...nums) : 0;
  }, [body]);

  async function act(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro");
    } finally {
      setBusy(false);
    }
  }

  const variables = Array.from({ length: placeholderCount }, (_, i) => ({
    key: template.variables[i]?.key || `variavel_${i + 1}`,
    example: examples[i] || "",
  }));

  return (
    <div className="space-y-2 rounded-md border border-neutral-200 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-neutral-900">{template.label}</p>
          <p className="font-mono text-[10px] text-neutral-400">{template.name} · {WHATSAPP_TEMPLATE_TRIGGER_LABELS[template.trigger_type]}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <span className={cn("rounded px-2 py-0.5 text-[10px] font-medium", status.cls)}>{status.label}</span>
          {template.category !== "utility" && (
            <span className="rounded bg-red-50 px-2 py-0.5 text-[10px] font-medium text-red-700">Meta classificou como {template.category}</span>
          )}
          {template.approved_by_julis && (
            <span className="rounded bg-brand-50 px-2 py-0.5 text-[10px] font-medium text-brand-700">Texto aprovado por você</span>
          )}
        </div>
      </div>

      {editable ? (
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={3}
          className="w-full rounded-md border border-neutral-300 px-2.5 py-2 text-xs focus:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
        />
      ) : (
        <p className="whitespace-pre-wrap rounded-md bg-neutral-50 px-2.5 py-2 text-xs text-neutral-700">{template.body}</p>
      )}
      {template.meta_rejection_reason && (
        <p className="text-[11px] text-red-600">Motivo da Meta: {template.meta_rejection_reason}</p>
      )}

      {editable && placeholderCount > 0 && (
        <div className="grid gap-1.5 sm:grid-cols-2">
          {variables.map((v, i) => (
            <label key={i} className="text-[11px] text-neutral-500">
              Exemplo para {`{{${i + 1}}}`} ({v.key})
              <input
                value={examples[i] || ""}
                onChange={(e) => setExamples((prev) => {
                  const next = [...prev];
                  next[i] = e.target.value;
                  return next;
                })}
                className="mt-0.5 w-full rounded-md border border-neutral-300 px-2 py-1 text-xs"
              />
            </label>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {(template.trigger_type === "parcela_vencendo" || template.trigger_type === "reuniao_pre_casamento") && (
          <label className="flex items-center gap-1.5 text-[11px] text-neutral-600">
            Enviar
            <input
              type="number"
              min={0}
              max={30}
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              onBlur={() => days !== template.days_before && act(() => api(`/api/whatsapp/templates/${template.id}`, "PATCH", { days_before: days }))}
              className="w-14 rounded-md border border-neutral-300 px-1.5 py-0.5 text-xs"
            />
            dia(s) antes
          </label>
        )}
        {editable && (body !== template.body || examples.join("|") !== template.variables.map((v) => v.example).join("|")) && (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => act(() => api(`/api/whatsapp/templates/${template.id}`, "PATCH", { body, variables }))}>
            Salvar texto
          </Button>
        )}
        {editable && (
          <Button
            size="sm"
            disabled={busy || body !== template.body}
            onClick={() => {
              if (!window.confirm("Ao enviar, você aprova este texto e ele vai para análise da Meta como mensagem de UTILIDADE. Continuar?")) return;
              act(() => api(`/api/whatsapp/templates/${template.id}/submit`, "POST"));
            }}
          >
            Aprovar texto e enviar para a Meta
          </Button>
        )}
        {template.trigger_type !== "manual" && (
          <button
            disabled={busy || (!canAutomate && !template.automation_enabled)}
            onClick={() => {
              const next = !template.automation_enabled;
              if (next && !window.confirm(`Ligar o envio automático de "${template.label}"? O sistema passa a enviar sozinho, uma vez por dia às 9h, só para os casos cadastrados.`)) return;
              act(() => api(`/api/whatsapp/templates/${template.id}`, "PATCH", { automation_enabled: next }));
            }}
            className="ml-auto flex items-center gap-2 text-[11px] text-neutral-600 disabled:opacity-40"
            title={canAutomate ? undefined : "Disponível depois que a Meta aprovar o template"}
          >
            Automação
            <span className={cn("relative h-5 w-9 rounded-full transition-colors", template.automation_enabled ? "bg-brand-600" : "bg-neutral-300")}>
              <span className={cn("absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform", template.automation_enabled && "translate-x-4")} />
            </span>
          </button>
        )}
      </div>
      {error && <p className="rounded-md bg-red-50 px-2.5 py-1.5 text-[11px] text-red-700">{error}</p>}
    </div>
  );
}

function NewTemplateForm({ onCreated }: { onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [body, setBody] = useState("");
  const [trigger, setTrigger] = useState("manual");
  const [examples, setExamples] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const count = useMemo(() => {
    const nums = [...body.matchAll(/\{\{(\d+)\}\}/g)].map((m) => Number(m[1]));
    return nums.length ? Math.max(...nums) : 0;
  }, [body]);

  async function create() {
    setError(null);
    try {
      await api("/api/whatsapp/templates", "POST", {
        label,
        name: slugify(label),
        body,
        trigger_type: trigger,
        variables: Array.from({ length: count }, (_, i) => ({ key: i === 0 ? "nome" : `variavel_${i + 1}`, example: examples[i] || "" })),
      });
      setOpen(false);
      setLabel("");
      setBody("");
      setExamples([]);
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro");
    }
  }

  if (!open) {
    return (
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        <Plus className="h-3.5 w-3.5" /> Novo template de utilidade
      </Button>
    );
  }

  return (
    <div className="space-y-2 rounded-md border border-dashed border-neutral-300 p-3">
      <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Nome (ex.: Lembrete do ensaio)" className="w-full rounded-md border border-neutral-300 px-2.5 py-1.5 text-sm" />
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={3}
        placeholder="Texto com variáveis {{1}}, {{2}}... Ex.: Olá, {{1}}! Lembrete do seu ensaio em {{2}}."
        className="w-full rounded-md border border-neutral-300 px-2.5 py-1.5 text-sm"
      />
      {Array.from({ length: count }, (_, i) => (
        <input
          key={i}
          value={examples[i] || ""}
          onChange={(e) => setExamples((prev) => { const n = [...prev]; n[i] = e.target.value; return n; })}
          placeholder={`Exemplo para {{${i + 1}}} (a Meta exige)`}
          className="w-full rounded-md border border-neutral-300 px-2.5 py-1 text-xs"
        />
      ))}
      <select value={trigger} onChange={(e) => setTrigger(e.target.value)} className="w-full rounded-md border border-neutral-300 px-2.5 py-1.5 text-sm">
        {Object.entries(WHATSAPP_TEMPLATE_TRIGGER_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      <p className="text-[11px] text-neutral-500">
        Use só texto informativo (lembretes, avisos de entrega). Texto com promoção ou oferta a Meta classifica como marketing, que custa cerca de 9 vezes mais.
      </p>
      {error && <p className="rounded-md bg-red-50 px-2.5 py-1.5 text-[11px] text-red-700">{error}</p>}
      <div className="flex gap-2">
        <Button size="sm" onClick={create} disabled={!label || !body}>Criar</Button>
        <Button size="sm" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
      </div>
    </div>
  );
}

function MaterialsEditor() {
  const supabase = useMemo(() => createClient(), []);
  const [materials, setMaterials] = useState<Record<MaterialKey, WhatsAppMaterial> | null>(null);
  const [uploading, setUploading] = useState<MaterialKey | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.from("settings").select("value").eq("key", MATERIALS_SETTINGS_KEY).maybeSingle()
      .then(({ data }) => setMaterials(parseMaterials(data?.value)));
  }, [supabase]);

  function patch(key: MaterialKey, value: Partial<WhatsAppMaterial>) {
    setMaterials((prev) => (prev ? { ...prev, [key]: { ...prev[key], ...value } } : prev));
  }

  async function upload(key: MaterialKey, file: File) {
    setError(null);
    if (file.type !== "application/pdf") { setError("Envie um arquivo PDF."); return; }
    setUploading(key);
    const path = `whatsapp/materiais/${key}-${Date.now()}.pdf`;
    const { error: upErr } = await supabase.storage.from(MATERIALS_BUCKET).upload(path, file, { contentType: "application/pdf" });
    setUploading(null);
    if (upErr) { setError(`Erro no upload: ${upErr.message}`); return; }
    patch(key, { path, filename: file.name, kind: "pdf" });
  }

  async function save() {
    if (!materials) return;
    if (materials.contrato.url && !materials.contrato.message.includes("{link}")) {
      setError("A mensagem do contrato precisa ter {link} no lugar onde o link vai aparecer.");
      return;
    }
    await supabase.from("settings").upsert(
      { key: MATERIALS_SETTINGS_KEY, value: JSON.stringify(materials), updated_at: new Date().toISOString() },
      { onConflict: "key" }
    );
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  if (!materials) return null;

  return (
    <div className="space-y-3">
      {(["orcamento", "checklist"] as const).map((key) => (
        <div key={key} className="space-y-1.5 rounded-md bg-neutral-50 p-2.5">
          <p className="text-xs font-medium text-neutral-800">{materials[key].label}</p>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-neutral-300 bg-white px-2.5 py-1 text-xs text-neutral-700 hover:bg-neutral-50">
              {uploading === key ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              {materials[key].path ? "Trocar PDF" : "Enviar PDF"}
              <input type="file" accept="application/pdf" className="hidden" onChange={(e) => e.target.files?.[0] && upload(key, e.target.files[0])} />
            </label>
            <span className="text-[11px] text-neutral-500">{materials[key].filename || "nenhum arquivo"}</span>
          </div>
          {key === "checklist" && (
            <input
              value={materials.checklist.url || ""}
              onChange={(e) => patch("checklist", { url: e.target.value || null })}
              placeholder="Ou um link (Canva, Drive...) se preferir não usar PDF"
              className="w-full rounded-md border border-neutral-300 px-2 py-1 text-xs"
            />
          )}
          <textarea
            value={materials[key].message}
            onChange={(e) => patch(key, { message: e.target.value })}
            rows={2}
            className="w-full rounded-md border border-neutral-300 px-2 py-1 text-xs"
          />
        </div>
      ))}
      <div className="space-y-1.5 rounded-md bg-neutral-50 p-2.5">
        <p className="text-xs font-medium text-neutral-800">{materials.contrato.label}</p>
        <input
          value={materials.contrato.url || ""}
          onChange={(e) => patch("contrato", { url: e.target.value || null })}
          placeholder="Link de assinatura (ex.: Autentique, ZapSign, Clicksign)"
          className="w-full rounded-md border border-neutral-300 px-2 py-1 text-xs"
        />
        <textarea
          value={materials.contrato.message}
          onChange={(e) => patch("contrato", { message: e.target.value })}
          rows={2}
          className="w-full rounded-md border border-neutral-300 px-2 py-1 text-xs"
        />
        <p className="text-[11px] text-neutral-500">O botão coloca a mensagem na caixa de texto para você conferir e trocar o link pelo da cliente antes de enviar.</p>
      </div>
      {error && <p className="rounded-md bg-red-50 px-2.5 py-1.5 text-[11px] text-red-700">{error}</p>}
      <Button size="sm" variant="outline" onClick={save}>
        {saved ? <Check className="h-3.5 w-3.5" /> : null} Salvar materiais
      </Button>
    </div>
  );
}

export function WhatsAppTemplatesSettings() {
  const supabase = useMemo(() => createClient(), []);
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([]);
  const [reminders, setReminders] = useState<ReminderPreview[] | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.from("whatsapp_templates").select("*").order("created_at");
    setTemplates((data || []) as WhatsAppTemplate[]);
  }, [supabase]);

  const loadReminders = useCallback(async () => {
    try {
      const data = await api("/api/whatsapp/reminders", "GET");
      setReminders(data.reminders || []);
    } catch {
      setReminders([]);
    }
  }, []);

  useEffect(() => {
    load();
    loadReminders();
  }, [load, loadReminders]);

  async function sync() {
    setSyncing(true);
    setMessage(null);
    try {
      const data = await api("/api/whatsapp/templates/sync", "POST");
      setMessage(`${data.updated} template(s) atualizados com o status da Meta.`);
      load();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Erro");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <>
      <details className="rounded-md border border-neutral-200 p-3">
        <summary className="cursor-pointer text-sm font-medium text-neutral-900">Botões rápidos: orçamento, checklist e contrato</summary>
        <div className="mt-3"><MaterialsEditor /></div>
      </details>

      <details className="rounded-md border border-neutral-200 p-3">
        <summary className="cursor-pointer text-sm font-medium text-neutral-900">
          Templates de utilidade e lembretes automáticos ({templates.filter((t) => t.automation_enabled).length} ligado{templates.filter((t) => t.automation_enabled).length === 1 ? "" : "s"})
        </summary>
        <div className="mt-3 space-y-3">
          <p className="text-[11px] leading-relaxed text-neutral-500">
            Nada sai sozinho até você: 1) aprovar o texto e enviar para a Meta, 2) a Meta aprovar, 3) ligar a automação. Os lembretes saem uma vez por dia às 9h, um por cliente, no máximo 30 por dia. Não existe envio em massa.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={sync} disabled={syncing}>
              {syncing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              Sincronizar status com a Meta
            </Button>
            <NewTemplateForm onCreated={load} />
          </div>
          {message && <p className="rounded-md bg-neutral-50 px-2.5 py-1.5 text-[11px] text-neutral-600">{message}</p>}
          {templates.map((t) => (
            <TemplateCard key={`${t.id}-${t.updated_at}`} template={t} onChanged={() => { load(); loadReminders(); }} />
          ))}

          <div className="space-y-1.5 rounded-md bg-neutral-50 p-2.5">
            <p className="text-xs font-medium text-neutral-800">Lembretes que venceriam hoje</p>
            <p className="text-[11px] text-neutral-500">
              Parcelas pendentes do Financeiro; reuniões da Agenda na categoria Reunião, ligadas a um casamento e com &ldquo;pré-casamento&rdquo; no título; entregas marcadas como entregues com link da galeria (escreva &ldquo;prévia&rdquo; num item para usar o template de prévia).
            </p>
            {reminders === null && <Loader2 className="h-4 w-4 animate-spin text-neutral-400" />}
            {reminders?.length === 0 && <p className="text-[11px] text-neutral-500">Nenhum lembrete para hoje.</p>}
            {reminders?.map((r, i) => (
              <div key={i} className="rounded-md bg-white px-2.5 py-1.5 text-[11px]">
                <p className="font-medium text-neutral-800">
                  {r.template_label} · {r.contact_name}{" "}
                  <span className={cn("ml-1 rounded px-1.5 py-0.5", r.skip_reason ? "bg-neutral-100 text-neutral-500" : r.automatic ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700")}>
                    {r.skip_reason || (r.automatic ? "sai às 9h" : "automação desligada")}
                  </span>
                </p>
                <p className="text-neutral-500">{r.description}</p>
                <p className="mt-0.5 text-neutral-600">{r.preview}</p>
              </div>
            ))}
          </div>
        </div>
      </details>
    </>
  );
}
