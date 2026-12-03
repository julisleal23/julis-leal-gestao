"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, FileUp, Loader2, RotateCcw, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { cn, formatCurrency, formatDate } from "@/lib/utils";
import { decodeStatement, parseStatement } from "@/lib/bank/parse";
import { suggestMatches, type MatchableInstallment, type MatchSuggestion } from "@/lib/bank/match";
import type { InstallmentWithDetails } from "@/hooks/use-financeiro";

interface BankTransaction {
  id: string;
  posted_at: string;
  amount: number;
  description: string;
  status: "pendente" | "conciliado" | "ignorado";
  installment_id: string | null;
  source_file: string | null;
  confirmed_at: string | null;
}

interface Props {
  installments: InstallmentWithDetails[];
  onChanged: () => Promise<unknown>;
}

const CONFIDENCE_STYLE: Record<string, string> = {
  alta: "bg-emerald-50 text-emerald-700",
  media: "bg-amber-50 text-amber-700",
  baixa: "bg-neutral-100 text-neutral-600",
};

function dateBR(d: string) {
  return formatDate(`${d.slice(0, 10)}T12:00:00`);
}

function guessMethod(description: string): "pix" | "transferencia" | "boleto" | "outro" {
  const d = description.toLowerCase();
  if (d.includes("pix")) return "pix";
  if (/\bted\b|\bdoc\b|transf/.test(d)) return "transferencia";
  if (d.includes("boleto")) return "boleto";
  return "outro";
}

export function BankReconciliation({ installments, onChanged }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [transactions, setTransactions] = useState<BankTransaction[]>([]);
  const [importing, setImporting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [choice, setChoice] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("bank_transactions")
      .select("id, posted_at, amount, description, status, installment_id, source_file, confirmed_at")
      .order("posted_at", { ascending: false })
      .limit(300);
    setTransactions((data || []).map((t) => ({ ...t, amount: Number(t.amount) })) as BankTransaction[]);
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  const byId = useMemo(() => new Map(installments.map((i) => [i.id, i])), [installments]);

  const open: MatchableInstallment[] = useMemo(
    () =>
      installments
        .filter((i) => i.payment_status !== "pago" && i.payment_status !== "cancelado")
        .map((i) => ({
          id: i.id,
          number: i.number,
          due_date: i.due_date,
          amount: Number(i.amount),
          paid_amount: Number(i.paid_amount || 0),
          clientName: i.contract?.client?.name || null,
        })),
    [installments]
  );

  const pending = transactions.filter((t) => t.status === "pendente");
  const done = transactions.filter((t) => t.status !== "pendente").slice(0, 30);

  const suggestions = useMemo(() => {
    const map: Record<string, MatchSuggestion[]> = {};
    for (const t of pending) map[t.id] = suggestMatches({ postedAt: t.posted_at, amount: t.amount, description: t.description }, open);
    return map;
  }, [pending, open]);

  function label(id: string) {
    const i = byId.get(id);
    if (!i) return "Parcela";
    const remaining = Number(i.amount) - Number(i.paid_amount || 0);
    return `${i.contract?.client?.name || "Cliente"} · parcela ${i.number} · ${formatCurrency(remaining)} · vence ${dateBR(i.due_date)}`;
  }

  async function handleFile(file: File) {
    setImporting(true);
    setMessage(null);
    try {
      const text = decodeStatement(await file.arrayBuffer());
      const parsed = parseStatement(text, file.name);
      const credits = parsed.transactions.filter((t) => t.amount > 0);
      if (credits.length === 0) throw new Error("Nenhuma entrada (crédito) encontrada no arquivo.");

      const { data: inserted, error } = await supabase
        .from("bank_transactions")
        .upsert(
          credits.map((t) => ({
            dedupe_key: t.dedupeKey,
            fitid: t.fitid,
            account_label: parsed.accountLabel,
            posted_at: t.postedAt,
            amount: t.amount,
            description: t.description,
            source_file: file.name,
          })),
          { onConflict: "dedupe_key", ignoreDuplicates: true }
        )
        .select("id");
      if (error) throw new Error(error.message);

      const fresh = inserted?.length || 0;
      setMessage({
        ok: true,
        text: `${credits.length} entrada(s) no arquivo: ${fresh} nova(s), ${credits.length - fresh} já importada(s) antes. Saídas foram ignoradas.`,
      });
      await load();
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : "Erro ao ler o arquivo" });
    } finally {
      setImporting(false);
    }
  }

  async function confirm(tx: BankTransaction) {
    const installmentId = choice[tx.id] ?? suggestions[tx.id]?.[0]?.installmentId;
    const inst = installmentId ? byId.get(installmentId) : null;
    if (!inst) return;

    const paid = Math.round((Number(inst.paid_amount || 0) + tx.amount) * 100) / 100;
    const fullyPaid = paid >= Number(inst.amount) - 0.01;
    const ok = window.confirm(
      `Confirmar que ${formatCurrency(tx.amount)} de ${dateBR(tx.posted_at)} pagou:\n${label(inst.id)}?\n\n` +
        (fullyPaid ? "A parcela ficará como PAGA." : `Pagamento parcial: ficam ${formatCurrency(Number(inst.amount) - paid)} em aberto.`)
    );
    if (!ok) return;

    setBusyId(tx.id);
    const { data: { user } } = await supabase.auth.getUser();
    const now = new Date().toISOString();
    const { error: instError } = await supabase
      .from("installments")
      .update({
        paid_amount: paid,
        payment_status: fullyPaid ? "pago" : inst.payment_status,
        paid_at: fullyPaid ? `${tx.posted_at}T12:00:00Z` : inst.paid_at,
        payment_method: inst.payment_method || guessMethod(tx.description),
        updated_at: now,
      })
      .eq("id", inst.id);
    if (!instError) {
      await supabase
        .from("bank_transactions")
        .update({ status: "conciliado", installment_id: inst.id, confirmed_at: now, confirmed_by: user?.id || null })
        .eq("id", tx.id);
    } else {
      setMessage({ ok: false, text: `Erro ao atualizar a parcela: ${instError.message}` });
    }
    await Promise.all([load(), onChanged()]);
    setBusyId(null);
  }

  async function ignore(tx: BankTransaction) {
    setBusyId(tx.id);
    await supabase.from("bank_transactions").update({ status: "ignorado" }).eq("id", tx.id);
    await load();
    setBusyId(null);
  }

  async function undo(tx: BankTransaction) {
    if (!window.confirm("Desfazer esta conciliação? O valor volta a ficar em aberto na parcela.")) return;
    setBusyId(tx.id);
    if (tx.status === "conciliado" && tx.installment_id) {
      const inst = byId.get(tx.installment_id);
      if (inst) {
        const paid = Math.max(0, Math.round((Number(inst.paid_amount || 0) - tx.amount) * 100) / 100);
        const overdue = inst.due_date < new Date().toISOString().slice(0, 10);
        await supabase
          .from("installments")
          .update({
            paid_amount: paid,
            payment_status: paid >= Number(inst.amount) - 0.01 ? "pago" : overdue ? "atrasado" : "pendente",
            paid_at: paid >= Number(inst.amount) - 0.01 ? inst.paid_at : null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", inst.id);
      }
    }
    await supabase
      .from("bank_transactions")
      .update({ status: "pendente", installment_id: null, confirmed_at: null, confirmed_by: null })
      .eq("id", tx.id);
    await Promise.all([load(), onChanged()]);
    setBusyId(null);
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileUp className="h-4 w-4" /> Importar extrato do banco
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-neutral-600">
            Baixe o extrato no app ou site do banco em formato <b>OFX</b> (recomendado) ou <b>CSV</b> e envie aqui. O sistema lê só as
            entradas, sugere qual parcela cada uma pagou e <b>nada é marcado como pago sem a sua confirmação</b>. Pode importar o mesmo
            extrato de novo: lançamentos repetidos são ignorados.
          </p>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
            {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
            {importing ? "Lendo extrato..." : "Escolher arquivo OFX ou CSV"}
            <input
              type="file"
              accept=".ofx,.csv,.txt,application/x-ofx,text/csv"
              className="hidden"
              disabled={importing}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
                e.target.value = "";
              }}
            />
          </label>
          {message && (
            <p className={cn("rounded-lg px-3 py-2 text-sm", message.ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700")}>
              {message.text}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Entradas para conferir ({pending.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {pending.length === 0 ? (
            <p className="py-4 text-center text-sm text-neutral-500">Nenhuma entrada pendente de conferência.</p>
          ) : (
            <div className="space-y-3">
              {pending.map((tx) => {
                const opts = suggestions[tx.id] || [];
                const selected = choice[tx.id] ?? opts[0]?.installmentId ?? "";
                const best = opts.find((o) => o.installmentId === selected);
                return (
                  <div key={tx.id} className="space-y-2 rounded-lg border border-neutral-200 p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-emerald-700">+ {formatCurrency(tx.amount)}</p>
                        <p className="text-xs text-neutral-500">{dateBR(tx.posted_at)} · {tx.description || "sem descrição"}</p>
                      </div>
                      {best && (
                        <span className={cn("rounded px-2 py-0.5 text-[11px] font-medium", CONFIDENCE_STYLE[best.confidence])}>
                          confiança {best.confidence}
                        </span>
                      )}
                    </div>
                    <select
                      value={selected}
                      onChange={(e) => setChoice((prev) => ({ ...prev, [tx.id]: e.target.value }))}
                      className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-sm"
                    >
                      <option value="">{opts.length ? "Escolha a parcela..." : "Nenhuma sugestão: escolha a parcela..."}</option>
                      {opts.length > 0 && (
                        <optgroup label="Sugestões">
                          {opts.map((o) => <option key={o.installmentId} value={o.installmentId}>{label(o.installmentId)}</option>)}
                        </optgroup>
                      )}
                      <optgroup label="Todas as parcelas em aberto">
                        {open.filter((o) => !opts.some((s) => s.installmentId === o.id)).map((o) => (
                          <option key={o.id} value={o.id}>{label(o.id)}</option>
                        ))}
                      </optgroup>
                    </select>
                    {best && <p className="text-[11px] text-neutral-500">Por quê: {best.reasons.join(", ")}.</p>}
                    <div className="flex gap-2">
                      <Button size="sm" disabled={!selected || busyId === tx.id} onClick={() => confirm(tx)}>
                        <Check className="h-3.5 w-3.5" /> Confirmar pagamento
                      </Button>
                      <Button size="sm" variant="outline" disabled={busyId === tx.id} onClick={() => ignore(tx)}>
                        <X className="h-3.5 w-3.5" /> Não é parcela
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {done.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Já conferidas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-neutral-100">
              {done.map((tx) => (
                <div key={tx.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <div className="min-w-0">
                    <p className="text-neutral-800">
                      {formatCurrency(tx.amount)} · {dateBR(tx.posted_at)}{" "}
                      <span className={cn("ml-1 rounded px-1.5 py-0.5 text-[11px]", tx.status === "conciliado" ? "bg-emerald-50 text-emerald-700" : "bg-neutral-100 text-neutral-500")}>
                        {tx.status === "conciliado" ? "conciliada" : "ignorada"}
                      </span>
                    </p>
                    <p className="truncate text-xs text-neutral-500">
                      {tx.status === "conciliado" && tx.installment_id ? label(tx.installment_id) : tx.description}
                    </p>
                  </div>
                  <button
                    onClick={() => undo(tx)}
                    disabled={busyId === tx.id}
                    className="flex items-center gap-1 text-xs text-neutral-500 hover:text-neutral-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Desfazer
                  </button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
