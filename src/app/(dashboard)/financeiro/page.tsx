"use client";

import { useState } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { StatCard } from "@/components/dashboard/stat-card";
import { Modal } from "@/components/ui/modal";
import { Tabs } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ExpenseForm } from "@/components/financeiro/expense-form";
import { useFinanceiro } from "@/hooks/use-financeiro";
import {
  PAYMENT_STATUS_COLORS,
  PAYMENT_STATUS_OPTIONS,
  EXPENSE_CATEGORY_OPTIONS,
} from "@/lib/constants";
import { formatCurrency, formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";
import {
  DollarSign, TrendingUp, TrendingDown, AlertTriangle,
  Plus, CheckCircle, Trash2,
} from "lucide-react";

function statusLabel(value: string) {
  return PAYMENT_STATUS_OPTIONS.find((s) => s.value === value)?.label || value;
}

function categoryLabel(value: string) {
  return EXPENSE_CATEGORY_OPTIONS.find((c) => c.value === value)?.label || value;
}

export default function FinanceiroPage() {
  const {
    installments, expenses, summary,
    markAsPaid, addExpense, markExpensePaid, deleteExpense,
  } = useFinanceiro();

  const [view, setView] = useState<"receitas" | "despesas">("receitas");
  const [showExpenseForm, setShowExpenseForm] = useState(false);

  const pendingInstallments = installments.filter((i) => i.payment_status !== "pago" && i.payment_status !== "cancelado");
  const paidInstallments = installments.filter((i) => i.payment_status === "pago");
  const pendingExpenses = expenses.filter((e) => e.payment_status !== "pago");
  const paidExpenses = expenses.filter((e) => e.payment_status === "pago");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financeiro"
        description="Controle de receitas, despesas e fluxo de caixa"
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Receita do mês"
          value={formatCurrency(summary.monthRevenue)}
          icon={TrendingUp}
          color="emerald"
        />
        <StatCard
          title="Despesas do mês"
          value={formatCurrency(summary.monthExpenses)}
          icon={TrendingDown}
          color="red"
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

      <div className="flex items-center justify-between">
        <Tabs
          tabs={[
            { id: "receitas", label: "Receitas", count: pendingInstallments.length },
            { id: "despesas", label: "Despesas", count: pendingExpenses.length },
          ]}
          activeTab={view}
          onChange={(id) => setView(id as "receitas" | "despesas")}
        />
        {view === "despesas" && (
          <Button size="sm" onClick={() => setShowExpenseForm(true)}>
            <Plus className="mr-1 h-4 w-4" /> Nova despesa
          </Button>
        )}
      </div>

      {view === "receitas" ? (
        <div className="space-y-4">
          {pendingInstallments.length === 0 && paidInstallments.length === 0 ? (
            <Card>
              <CardContent>
                <p className="text-sm text-neutral-500 text-center py-8">
                  Nenhuma parcela registrada. As parcelas aparecerão quando contratos forem criados.
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              {pendingInstallments.length > 0 && (
                <Card>
                  <CardHeader><CardTitle>Parcelas pendentes</CardTitle></CardHeader>
                  <CardContent>
                    <div className="divide-y divide-neutral-100">
                      {pendingInstallments.map((inst) => {
                        const colors = PAYMENT_STATUS_COLORS[inst.payment_status];
                        return (
                          <div key={inst.id} className="flex items-center justify-between py-3">
                            <div>
                              <p className="text-sm font-medium text-neutral-900">
                                Parcela {inst.number}
                              </p>
                              <p className="text-xs text-neutral-500">
                                Vencimento: {formatDate(inst.due_date)}
                              </p>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="text-sm font-semibold text-neutral-900">
                                {formatCurrency(inst.amount)}
                              </span>
                              <span className={cn("rounded-md px-2 py-0.5 text-xs font-medium", colors.bg, colors.text)}>
                                {statusLabel(inst.payment_status)}
                              </span>
                              <button
                                onClick={() => markAsPaid(inst.id, "pix")}
                                className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50"
                                title="Marcar como pago"
                              >
                                <CheckCircle className="h-4 w-4" />
                              </button>
                            </div>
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
      ) : (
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
                  <CardHeader><CardTitle>Despesas pendentes</CardTitle></CardHeader>
                  <CardContent>
                    <div className="divide-y divide-neutral-100">
                      {pendingExpenses.map((exp) => (
                        <div key={exp.id} className="flex items-center justify-between py-3">
                          <div>
                            <p className="text-sm font-medium text-neutral-900">{exp.description}</p>
                            <p className="text-xs text-neutral-500">
                              {categoryLabel(exp.category)} &middot; Venc.: {formatDate(exp.due_date)}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-semibold text-neutral-900">
                              {formatCurrency(exp.amount)}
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
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
              {paidExpenses.length > 0 && (
                <Card>
                  <CardHeader><CardTitle>Despesas pagas</CardTitle></CardHeader>
                  <CardContent>
                    <div className="divide-y divide-neutral-100">
                      {paidExpenses.map((exp) => (
                        <div key={exp.id} className="flex items-center justify-between py-3 opacity-60">
                          <div>
                            <p className="text-sm font-medium text-neutral-900">{exp.description}</p>
                            <p className="text-xs text-neutral-500">
                              {categoryLabel(exp.category)} &middot; Pago em {exp.paid_at ? formatDate(exp.paid_at.slice(0, 10)) : "—"}
                            </p>
                          </div>
                          <span className="text-sm font-semibold text-neutral-900">
                            {formatCurrency(exp.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          )}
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
