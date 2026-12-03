"use client";

import { useState, useEffect } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { StatCard } from "@/components/dashboard/stat-card";
import { Modal } from "@/components/ui/modal";
import { Tabs } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ExpenseForm } from "@/components/financeiro/expense-form";
import { BankReconciliation } from "@/components/financeiro/bank-reconciliation";
import { useFinanceiro } from "@/hooks/use-financeiro";
import type { InstallmentWithDetails } from "@/hooks/use-financeiro";
import {
  PAYMENT_STATUS_COLORS,
  PAYMENT_STATUS_OPTIONS,
  EXPENSE_CATEGORY_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
  BRAND_OPTIONS,
  BRAND_COLORS,
} from "@/lib/constants";
import { formatCurrency, formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";
import {
  DollarSign, TrendingUp, TrendingDown, AlertTriangle,
  Plus, CheckCircle, Trash2, Calendar, User, ArrowUpRight,
  ArrowDownRight, BarChart3, Filter, Receipt,
} from "lucide-react";
import type { Brand, PaymentMethod } from "@/types/database";

function statusLabel(value: string) {
  return PAYMENT_STATUS_OPTIONS.find((s) => s.value === value)?.label || value;
}

function categoryLabel(value: string) {
  return EXPENSE_CATEGORY_OPTIONS.find((c) => c.value === value)?.label || value;
}

function methodLabel(value: string) {
  return PAYMENT_METHOD_OPTIONS.find((m) => m.value === value)?.label || value;
}

function brandLabel(value: string) {
  return BRAND_OPTIONS.find((b) => b.value === value)?.label || value;
}

function InstallmentRow({ inst, onMarkPaid }: { inst: InstallmentWithDetails; onMarkPaid: (id: string, method: PaymentMethod) => void }) {
  const colors = PAYMENT_STATUS_COLORS[inst.payment_status] || PAYMENT_STATUS_COLORS.pendente;
  const clientName = inst.contract?.client?.name;
  const weddingDate = inst.contract?.wedding?.date;
  const brand = inst.contract?.brand || "julis_leal";
  const brandColor = BRAND_COLORS[brand] || BRAND_COLORS.julis_leal;

  const [today, setToday] = useState("");
  useEffect(() => { setToday(new Date().toISOString().slice(0, 10)); }, []);

  const isOverdue = today && inst.payment_status === "pendente" && inst.due_date < today;

  return (
    <div className={cn("flex items-center justify-between py-3", isOverdue && "bg-red-50/50 -mx-4 px-4 rounded-lg")}>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-neutral-900 truncate">
            Parcela {inst.number}{clientName ? ` — ${clientName}` : ""}
          </p>
          <span className={cn("shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium", brandColor.bg, brandColor.text)}>
            {brand === "julis_leal" ? "JL" : brand === "le_cinque" ? "LC" : "LP"}
          </span>
        </div>
        <div className="flex items-center gap-2 mt-0.5 text-xs text-neutral-500">
          <Calendar className="h-3 w-3" />
          <span>Venc.: {formatDate(inst.due_date)}</span>
          {weddingDate && (
            <>
              <span>&middot;</span>
              <span>Casamento: {formatDate(weddingDate)}</span>
            </>
          )}
        </div>
      </div>
      <div className="flex items-center gap-3 shrink-0">
        <span className="text-sm font-semibold text-neutral-900">
          {formatCurrency(Number(inst.amount))}
        </span>
        <span className={cn("rounded-md px-2 py-0.5 text-xs font-medium", colors.bg, colors.text)}>
          {isOverdue ? "Vencida" : statusLabel(inst.payment_status)}
        </span>
        {inst.payment_status !== "pago" && inst.payment_status !== "cancelado" && (
          <button
            onClick={() => onMarkPaid(inst.id, "pix")}
            className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50"
            title="Marcar como pago (PIX)"
          >
            <CheckCircle className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

function CashFlowChart({ data }: { data: { month: string; label: string; revenue: number; expenses: number; balance: number }[] }) {
  const max = Math.max(...data.map((d) => Math.max(d.revenue, d.expenses)), 1);

  return (
    <div className="space-y-3">
      {data.map((m) => (
        <div key={m.month} className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-neutral-600 font-medium w-16">{m.label}</span>
            <span className={cn("font-semibold", m.balance >= 0 ? "text-emerald-600" : "text-red-600")}>
              {m.balance >= 0 ? "+" : ""}{formatCurrency(m.balance)}
            </span>
          </div>
          <div className="flex gap-1 h-5">
            <div
              className="bg-emerald-400 rounded-sm h-full transition-all"
              style={{ width: `${(m.revenue / max) * 100}%`, minWidth: m.revenue > 0 ? "4px" : "0" }}
              title={`Receita: ${formatCurrency(m.revenue)}`}
            />
            <div
              className="bg-red-400 rounded-sm h-full transition-all"
              style={{ width: `${(m.expenses / max) * 100}%`, minWidth: m.expenses > 0 ? "4px" : "0" }}
              title={`Despesas: ${formatCurrency(m.expenses)}`}
            />
          </div>
        </div>
      ))}
      <div className="flex items-center gap-4 mt-2 text-xs text-neutral-500">
        <span className="flex items-center gap-1"><span className="inline-block w-3 h-3 rounded-sm bg-emerald-400" /> Receitas</span>
        <span className="flex items-center gap-1"><span className="inline-block w-3 h-3 rounded-sm bg-red-400" /> Despesas</span>
      </div>
    </div>
  );
}

export default function FinanceiroPage() {
  const {
    installments, expenses, summary, cashFlow, loading,
    brandFilter, setBrandFilter,
    markAsPaid, addExpense, markExpensePaid, deleteExpense,
    allInstallments, refetch,
  } = useFinanceiro();

  const [view, setView] = useState("resumo");
  const [showExpenseForm, setShowExpenseForm] = useState(false);

  const pendingInstallments = installments.filter((i) => i.payment_status !== "pago" && i.payment_status !== "cancelado");
  const paidInstallments = installments.filter((i) => i.payment_status === "pago");
  const pendingExpenses = expenses.filter((e) => e.payment_status !== "pago" && e.payment_status !== "cancelado");
  const paidExpenses = expenses.filter((e) => e.payment_status === "pago");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financeiro"
        description="Controle de receitas, despesas e fluxo de caixa"
      />

      {/* Brand filter */}
      <div className="flex items-center gap-2 flex-wrap">
        <Filter className="h-4 w-4 text-neutral-400" />
        <button
          onClick={() => setBrandFilter("all")}
          className={cn(
            "rounded-full px-3 py-1 text-xs font-medium transition-colors",
            brandFilter === "all" ? "bg-neutral-900 text-white" : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
          )}
        >
          Todas
        </button>
        {BRAND_OPTIONS.map((b) => {
          const bc = BRAND_COLORS[b.value] || BRAND_COLORS.julis_leal;
          return (
            <button
              key={b.value}
              onClick={() => setBrandFilter(b.value as Brand)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                brandFilter === b.value ? cn(bc.bg, bc.text, "ring-1 ring-current") : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
              )}
            >
              {b.label}
            </button>
          );
        })}
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          title="Receita do mes"
          value={formatCurrency(summary.monthRevenue)}
          icon={TrendingUp}
          color="emerald"
        />
        <StatCard
          title="Despesas do mes"
          value={formatCurrency(summary.monthExpenses)}
          icon={TrendingDown}
          color="red"
        />
        <StatCard
          title="Lucro do mes"
          value={formatCurrency(summary.monthProfit)}
          icon={summary.monthProfit >= 0 ? ArrowUpRight : ArrowDownRight}
          color={summary.monthProfit >= 0 ? "emerald" : "red"}
        />
        <StatCard
          title="A receber"
          value={formatCurrency(summary.totalReceivable)}
          icon={DollarSign}
          color="brand"
        />
        <StatCard
          title="Vencidas"
          value={formatCurrency(summary.overdue)}
          icon={AlertTriangle}
          color="amber"
        />
      </div>

      {/* Tabs */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <Tabs
          tabs={[
            { id: "resumo", label: "Resumo" },
            { id: "receitas", label: "Receitas", count: pendingInstallments.length },
            { id: "despesas", label: "Despesas", count: pendingExpenses.length },
            { id: "fluxo", label: "Fluxo de caixa" },
            { id: "conciliacao", label: "Conciliação" },
          ]}
          activeTab={view}
          onChange={(id) => setView(id)}
        />
        {view === "despesas" && (
          <Button size="sm" onClick={() => setShowExpenseForm(true)}>
            <Plus className="mr-1 h-4 w-4" /> Nova despesa
          </Button>
        )}
      </div>

      {/* Loading */}
      {loading && (
        <div className="text-center py-8 text-neutral-500 text-sm">Carregando...</div>
      )}

      {/* TAB: Resumo */}
      {!loading && view === "resumo" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Upcoming installments */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Receipt className="h-4 w-4" />
                Proximas parcelas a receber
              </CardTitle>
            </CardHeader>
            <CardContent>
              {pendingInstallments.length === 0 ? (
                <p className="text-sm text-neutral-500 text-center py-4">Nenhuma parcela pendente</p>
              ) : (
                <div className="divide-y divide-neutral-100">
                  {pendingInstallments.slice(0, 5).map((inst) => (
                    <InstallmentRow key={inst.id} inst={inst} onMarkPaid={markAsPaid} />
                  ))}
                  {pendingInstallments.length > 5 && (
                    <button
                      onClick={() => setView("receitas")}
                      className="w-full text-center text-xs text-blue-600 hover:text-blue-700 py-2"
                    >
                      Ver todas ({pendingInstallments.length})
                    </button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Upcoming expenses */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingDown className="h-4 w-4" />
                Proximas despesas
              </CardTitle>
            </CardHeader>
            <CardContent>
              {pendingExpenses.length === 0 ? (
                <p className="text-sm text-neutral-500 text-center py-4">Nenhuma despesa pendente</p>
              ) : (
                <div className="divide-y divide-neutral-100">
                  {[...pendingExpenses].sort((a, b) => a.due_date.localeCompare(b.due_date)).slice(0, 5).map((exp) => {
                    const bc = BRAND_COLORS[exp.brand] || BRAND_COLORS.julis_leal;
                    return (
                      <div key={exp.id} className="flex items-center justify-between py-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium text-neutral-900 truncate">{exp.description}</p>
                            <span className={cn("shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium", bc.bg, bc.text)}>
                              {exp.brand === "julis_leal" ? "JL" : exp.brand === "le_cinque" ? "LC" : "LP"}
                            </span>
                          </div>
                          <p className="text-xs text-neutral-500 mt-0.5">
                            {categoryLabel(exp.category)} &middot; Venc.: {formatDate(exp.due_date)}
                          </p>
                        </div>
                        <span className="text-sm font-semibold text-neutral-900 shrink-0 ml-3">
                          {formatCurrency(Number(exp.amount))}
                        </span>
                      </div>
                    );
                  })}
                  {pendingExpenses.length > 5 && (
                    <button
                      onClick={() => setView("despesas")}
                      className="w-full text-center text-xs text-blue-600 hover:text-blue-700 py-2"
                    >
                      Ver todas ({pendingExpenses.length})
                    </button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Mini cash flow */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4" />
                Fluxo de caixa (12 meses)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <CashFlowChart data={cashFlow} />
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB: Receitas */}
      {!loading && view === "receitas" && (
        <div className="space-y-4">
          {pendingInstallments.length === 0 && paidInstallments.length === 0 ? (
            <Card>
              <CardContent>
                <p className="text-sm text-neutral-500 text-center py-8">
                  Nenhuma parcela registrada. As parcelas aparecerao quando contratos forem criados.
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              {pendingInstallments.length > 0 && (
                <Card>
                  <CardHeader><CardTitle>Parcelas pendentes ({pendingInstallments.length})</CardTitle></CardHeader>
                  <CardContent>
                    <div className="divide-y divide-neutral-100">
                      {pendingInstallments.map((inst) => (
                        <InstallmentRow key={inst.id} inst={inst} onMarkPaid={markAsPaid} />
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
              {paidInstallments.length > 0 && (
                <Card>
                  <CardHeader><CardTitle>Parcelas recebidas ({paidInstallments.length})</CardTitle></CardHeader>
                  <CardContent>
                    <div className="divide-y divide-neutral-100">
                      {paidInstallments.map((inst) => {
                        const clientName = inst.contract?.client?.name;
                        const brand = inst.contract?.brand || "julis_leal";
                        const bc = BRAND_COLORS[brand] || BRAND_COLORS.julis_leal;
                        return (
                          <div key={inst.id} className="flex items-center justify-between py-3 opacity-60">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-medium text-neutral-900 truncate">
                                  Parcela {inst.number}{clientName ? ` — ${clientName}` : ""}
                                </p>
                                <span className={cn("shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium", bc.bg, bc.text)}>
                                  {brand === "julis_leal" ? "JL" : brand === "le_cinque" ? "LC" : "LP"}
                                </span>
                              </div>
                              <p className="text-xs text-neutral-500 mt-0.5">
                                Pago em {inst.paid_at ? formatDate(inst.paid_at.slice(0, 10)) : "—"}
                                {inst.payment_method ? ` via ${methodLabel(inst.payment_method)}` : ""}
                              </p>
                            </div>
                            <span className="text-sm font-semibold text-neutral-900 shrink-0 ml-3">
                              {formatCurrency(Number(inst.paid_amount))}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB: Despesas */}
      {!loading && view === "despesas" && (
        <div className="space-y-4">
          {pendingExpenses.length === 0 && paidExpenses.length === 0 ? (
            <Card>
              <CardContent>
                <p className="text-sm text-neutral-500 text-center py-8">
                  Nenhuma despesa registrada.
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              {pendingExpenses.length > 0 && (
                <Card>
                  <CardHeader><CardTitle>Despesas pendentes ({pendingExpenses.length})</CardTitle></CardHeader>
                  <CardContent>
                    <div className="divide-y divide-neutral-100">
                      {[...pendingExpenses].sort((a, b) => a.due_date.localeCompare(b.due_date)).map((exp) => {
                        const bc = BRAND_COLORS[exp.brand] || BRAND_COLORS.julis_leal;
                        return (
                          <div key={exp.id} className="flex items-center justify-between py-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-medium text-neutral-900 truncate">{exp.description}</p>
                                <span className={cn("shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium", bc.bg, bc.text)}>
                                  {exp.brand === "julis_leal" ? "JL" : exp.brand === "le_cinque" ? "LC" : "LP"}
                                </span>
                                {exp.is_recurring && (
                                  <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium bg-cyan-50 text-cyan-700">
                                    Recorrente
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-neutral-500 mt-0.5">
                                {categoryLabel(exp.category)} &middot; Venc.: {formatDate(exp.due_date)}
                              </p>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <span className="text-sm font-semibold text-neutral-900">
                                {formatCurrency(Number(exp.amount))}
                              </span>
                              <button
                                onClick={() => markExpensePaid(exp.id)}
                                className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50"
                                title="Marcar como paga"
                              >
                                <CheckCircle className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => deleteExpense(exp.id)}
                                className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"
                                title="Excluir"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              )}
              {paidExpenses.length > 0 && (
                <Card>
                  <CardHeader><CardTitle>Despesas pagas ({paidExpenses.length})</CardTitle></CardHeader>
                  <CardContent>
                    <div className="divide-y divide-neutral-100">
                      {paidExpenses.map((exp) => {
                        const bc = BRAND_COLORS[exp.brand] || BRAND_COLORS.julis_leal;
                        return (
                          <div key={exp.id} className="flex items-center justify-between py-3 opacity-60">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-medium text-neutral-900 truncate">{exp.description}</p>
                                <span className={cn("shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium", bc.bg, bc.text)}>
                                  {exp.brand === "julis_leal" ? "JL" : exp.brand === "le_cinque" ? "LC" : "LP"}
                                </span>
                              </div>
                              <p className="text-xs text-neutral-500 mt-0.5">
                                {categoryLabel(exp.category)} &middot; Pago em {exp.paid_at ? formatDate(exp.paid_at.slice(0, 10)) : "—"}
                                {exp.payment_method ? ` via ${methodLabel(exp.payment_method)}` : ""}
                              </p>
                            </div>
                            <span className="text-sm font-semibold text-neutral-900 shrink-0 ml-3">
                              {formatCurrency(Number(exp.amount))}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB: Fluxo de caixa */}
      {!loading && view === "conciliacao" && (
        <BankReconciliation installments={allInstallments} onChanged={refetch} />
      )}

      {!loading && view === "fluxo" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4" />
                Fluxo de caixa mensal
              </CardTitle>
            </CardHeader>
            <CardContent>
              <CashFlowChart data={cashFlow} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Detalhamento mensal</CardTitle></CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-neutral-200 text-left">
                      <th className="py-2 pr-4 font-medium text-neutral-500">Mes</th>
                      <th className="py-2 pr-4 font-medium text-neutral-500 text-right">Receitas</th>
                      <th className="py-2 pr-4 font-medium text-neutral-500 text-right">Despesas</th>
                      <th className="py-2 font-medium text-neutral-500 text-right">Saldo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cashFlow.map((m) => (
                      <tr key={m.month} className="border-b border-neutral-50">
                        <td className="py-2 pr-4 text-neutral-700">{m.label}</td>
                        <td className="py-2 pr-4 text-right text-emerald-600 font-medium">{formatCurrency(m.revenue)}</td>
                        <td className="py-2 pr-4 text-right text-red-600 font-medium">{formatCurrency(m.expenses)}</td>
                        <td className={cn("py-2 text-right font-semibold", m.balance >= 0 ? "text-emerald-700" : "text-red-700")}>
                          {m.balance >= 0 ? "+" : ""}{formatCurrency(m.balance)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-neutral-200 font-semibold">
                      <td className="py-2 pr-4 text-neutral-900">Total</td>
                      <td className="py-2 pr-4 text-right text-emerald-600">
                        {formatCurrency(cashFlow.reduce((s, m) => s + m.revenue, 0))}
                      </td>
                      <td className="py-2 pr-4 text-right text-red-600">
                        {formatCurrency(cashFlow.reduce((s, m) => s + m.expenses, 0))}
                      </td>
                      <td className={cn(
                        "py-2 text-right",
                        cashFlow.reduce((s, m) => s + m.balance, 0) >= 0 ? "text-emerald-700" : "text-red-700"
                      )}>
                        {cashFlow.reduce((s, m) => s + m.balance, 0) >= 0 ? "+" : ""}
                        {formatCurrency(cashFlow.reduce((s, m) => s + m.balance, 0))}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Modal
        open={showExpenseForm}
        onClose={() => setShowExpenseForm(false)}
        title="Nova despesa"
        description="Registre uma nova despesa"
      >
        <ExpenseForm
          onCancel={() => setShowExpenseForm(false)}
          onSubmit={(data) => {
            addExpense(data);
            setShowExpenseForm(false);
          }}
        />
      </Modal>
    </div>
  );
}
