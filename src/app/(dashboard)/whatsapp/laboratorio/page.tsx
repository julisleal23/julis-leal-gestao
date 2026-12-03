"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, FileUp, FlaskConical, Loader2, Play, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { buildLabCases, guessJulis, parseWhatsAppExport, type ExportMessage, type LabCase } from "@/lib/whatsapp/chat-export";
import { AI_PROFILE_SETTINGS_KEY, MAX_TONE_EXAMPLES, parseAiProfile, type AiProfile } from "@/lib/whatsapp/ai-profile";

const MAX_CONVERSATIONS = 10;

interface LabConversation {
  id: string;
  name: string;
  messages: ExportMessage[];
  authors: string[];
  julis: string;
}

interface CaseResult {
  loading: boolean;
  error: string | null;
  suggestions: { text: string; note: string }[];
}

function lastClientText(c: LabCase): string {
  const tail: string[] = [];
  for (let i = c.history.length - 1; i >= 0 && c.history[i].from === "cliente"; i--) tail.unshift(c.history[i].text);
  return tail.join("\n");
}

export default function ToneLabPage() {
  const supabase = useMemo(() => createClient(), []);
  const [conversations, setConversations] = useState<LabConversation[]>([]);
  const [results, setResults] = useState<Record<string, CaseResult>>({});
  const [profile, setProfile] = useState<AiProfile | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [flash, setFlash] = useState<string | null>(null);
  const [paste, setPaste] = useState("");
  const [runningAll, setRunningAll] = useState(false);

  useEffect(() => {
    supabase.from("settings").select("value").eq("key", AI_PROFILE_SETTINGS_KEY).maybeSingle()
      .then(({ data }) => setProfile(parseAiProfile(data?.value)));
  }, [supabase]);

  function addConversation(name: string, raw: string) {
    const parsed = parseWhatsAppExport(raw);
    if (parsed.messages.length < 2 || parsed.authors.length < 2) {
      setFlash(`Não reconheci "${name}" como conversa exportada do WhatsApp.`);
      return;
    }
    setConversations((prev) =>
      prev.length >= MAX_CONVERSATIONS
        ? prev
        : [...prev, { id: crypto.randomUUID(), name, messages: parsed.messages, authors: parsed.authors, julis: guessJulis(parsed.authors) }]
    );
  }

  async function handleFiles(files: FileList) {
    setFlash(null);
    for (const file of Array.from(files).slice(0, MAX_CONVERSATIONS)) {
      addConversation(file.name.replace(/\.txt$/i, "").replace(/^Conversa do WhatsApp com /i, ""), await file.text());
    }
  }

  const cases = useMemo(
    () => conversations.flatMap((c) => buildLabCases(c.messages, c.julis).map((lc) => ({ key: `${c.id}:${lc.index}`, conv: c, lc }))),
    [conversations]
  );

  async function run(key: string, conv: LabConversation, lc: LabCase) {
    setResults((prev) => ({ ...prev, [key]: { loading: true, error: null, suggestions: [] } }));
    try {
      const clientName = conv.authors.find((a) => a !== conv.julis) || conv.name;
      const res = await fetch("/api/ai/tone-lab", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: lc.history, clientName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro");
      setResults((prev) => ({ ...prev, [key]: { loading: false, error: null, suggestions: data.details || [] } }));
    } catch (err) {
      setResults((prev) => ({ ...prev, [key]: { loading: false, error: err instanceof Error ? err.message : "Erro", suggestions: [] } }));
    }
  }

  async function runAll() {
    const pending = cases.filter((c) => !results[c.key]?.suggestions.length);
    if (pending.length === 0) return;
    if (!window.confirm(`Rodar a IA em ${pending.length} momento(s)? Cada um é uma chamada paga à API da Anthropic (centavos cada).`)) return;
    setRunningAll(true);
    for (const c of pending) await run(c.key, c.conv, c.lc);
    setRunningAll(false);
  }

  async function saveProfile(next: AiProfile, message: string) {
    setProfile(next);
    await supabase.from("settings").upsert(
      { key: AI_PROFILE_SETTINGS_KEY, value: JSON.stringify(next), updated_at: new Date().toISOString() },
      { onConflict: "key" }
    );
    setFlash(message);
    setTimeout(() => setFlash(null), 3000);
  }

  function addExample(client: string, reply: string) {
    if (!profile) return;
    if (profile.examples.length >= MAX_TONE_EXAMPLES) {
      setFlash(`Limite de ${MAX_TONE_EXAMPLES} exemplos. Remova algum em Configurações > Integrações > WhatsApp.`);
      return;
    }
    saveProfile({ ...profile, examples: [...profile.examples, { client: client.slice(0, 600), reply: reply.slice(0, 600) }] }, "Exemplo salvo: a IA passa a usar como referência de tom.");
  }

  function addNote(key: string) {
    const note = (notes[key] || "").trim();
    if (!profile || !note) return;
    const tone = profile.tone_notes.trim() ? `${profile.tone_notes.trim()}\n- ${note}` : `- ${note}`;
    saveProfile({ ...profile, tone_notes: tone }, "Ajuste de tom salvo no perfil da IA.");
    setNotes((prev) => ({ ...prev, [key]: "" }));
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <Link href="/whatsapp" className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100" aria-label="Voltar">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <PageHeader title="Laboratório de tom" description="Compare o que a IA sugeriria com o que você realmente respondeu" />
      </div>

      <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          Modo de teste: nada é enviado para ninguém e as conversas não ficam salvas no sistema. Elas vão só para a IA da Anthropic
          gerar as sugestões (cobrado por uso). Só fica salvo o que você marcar como exemplo ou ajuste de tom.
        </p>
      </div>

      <div className="space-y-3 rounded-lg border border-neutral-200 bg-white p-4">
        <p className="text-sm font-medium text-neutral-900">1. Adicione até {MAX_CONVERSATIONS} conversas antigas</p>
        <p className="text-xs text-neutral-500">
          No WhatsApp do celular: abra a conversa &gt; menu (⋮ ou nome do contato) &gt; Mais &gt; <b>Exportar conversa</b> &gt; <b>Sem mídia</b>.
          Mande o arquivo .txt para você mesma e envie aqui. Prefira conversas que viraram contrato e algumas que não fecharam.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700">
            <FileUp className="h-4 w-4" /> Enviar arquivos .txt
            <input type="file" accept=".txt,text/plain" multiple className="hidden" onChange={(e) => { if (e.target.files) handleFiles(e.target.files); e.target.value = ""; }} />
          </label>
          <span className="text-xs text-neutral-400">{conversations.length}/{MAX_CONVERSATIONS} conversas</span>
        </div>
        <details>
          <summary className="cursor-pointer text-xs text-neutral-500">Ou colar o texto da conversa</summary>
          <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={4} className="mt-2 w-full rounded-md border border-neutral-300 px-2.5 py-1.5 text-xs" placeholder="12/03/2025 21:04 - Cliente: Oi!..." />
          <Button size="sm" variant="outline" disabled={!paste.trim()} onClick={() => { addConversation(`Conversa ${conversations.length + 1}`, paste); setPaste(""); }}>
            <Plus className="h-3.5 w-3.5" /> Adicionar
          </Button>
        </details>
        {conversations.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center gap-2 rounded-md bg-neutral-50 px-3 py-2 text-xs">
            <span className="font-medium text-neutral-800">{c.name}</span>
            <span className="text-neutral-400">{c.messages.length} mensagens · quem é você:</span>
            <select
              value={c.julis}
              onChange={(e) => setConversations((prev) => prev.map((x) => (x.id === c.id ? { ...x, julis: e.target.value } : x)))}
              className="rounded border border-neutral-300 bg-white px-1.5 py-0.5"
            >
              {c.authors.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
            <button onClick={() => setConversations((prev) => prev.filter((x) => x.id !== c.id))} className="ml-auto text-neutral-400 hover:text-red-600" aria-label="Remover">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      {flash && <p className="rounded-lg bg-neutral-800 px-3 py-2 text-sm text-white">{flash}</p>}

      {cases.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-neutral-900">2. Compare ({cases.length} momentos em que você respondeu)</p>
            <Button size="sm" onClick={runAll} disabled={runningAll}>
              {runningAll ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              Rodar IA em todos
            </Button>
          </div>

          {cases.map(({ key, conv, lc }) => {
            const r = results[key];
            const clientText = lastClientText(lc);
            return (
              <div key={key} className="space-y-3 rounded-lg border border-neutral-200 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-neutral-400">{conv.name} · {lc.history.some((h) => h.from === "julis") ? "meio da conversa" : "primeira resposta"}</p>
                  <Button size="sm" variant="outline" disabled={r?.loading} onClick={() => run(key, conv, lc)}>
                    {r?.loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FlaskConical className="h-3.5 w-3.5" />}
                    {r?.suggestions.length ? "Gerar de novo" : "Rodar IA"}
                  </Button>
                </div>
                <div className="rounded-md bg-neutral-50 p-2.5 text-xs text-neutral-700 whitespace-pre-wrap">
                  <span className="font-medium text-neutral-500">Cliente: </span>{clientText}
                </div>
                <div className="grid gap-3 lg:grid-cols-2">
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-400">O que você respondeu</p>
                    <p className="rounded-md border border-brand-200 bg-brand-50 p-2.5 text-sm text-neutral-800 whitespace-pre-wrap">{lc.actual}</p>
                    <button onClick={() => addExample(clientText, lc.actual)} className="flex items-center gap-1 text-[11px] font-medium text-brand-700 hover:underline">
                      <Check className="h-3.5 w-3.5" /> Usar minha resposta como exemplo para a IA
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-400">O que a IA sugeriria</p>
                    {!r && <p className="text-xs text-neutral-400">Clique em Rodar IA.</p>}
                    {r?.error && <p className="rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">{r.error}</p>}
                    {r?.suggestions.map((s, i) => (
                      <div key={i} className="rounded-md border border-neutral-200 p-2.5">
                        <p className="text-sm text-neutral-800 whitespace-pre-wrap">{s.text}</p>
                        <div className="mt-1 flex items-center justify-between">
                          <span className="text-[10px] text-neutral-400">{s.note}</span>
                          <button onClick={() => addExample(clientText, s.text)} className="text-[11px] text-neutral-500 hover:text-brand-700">ficou ótima, usar como exemplo</button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                {r?.suggestions.length ? (
                  <div className={cn("flex gap-2")}>
                    <input
                      value={notes[key] || ""}
                      onChange={(e) => setNotes((prev) => ({ ...prev, [key]: e.target.value }))}
                      placeholder="O que ajustar? Ex.: mais curta; não perguntar orçamento logo; usar 'vocês'"
                      className="min-w-0 flex-1 rounded-md border border-neutral-300 px-2.5 py-1.5 text-xs"
                    />
                    <Button size="sm" variant="outline" disabled={!notes[key]?.trim()} onClick={() => addNote(key)}>Salvar ajuste</Button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
