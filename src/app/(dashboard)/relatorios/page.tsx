"use client";

import { useState, useEffect, useMemo } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs } from "@/components/ui/tabs";
import { formatCurrency } from "@/lib/utils";
import {
  BarChart3, TrendingUp, Users, DollarSign, Heart,
  FileText, Camera, PieChart, Calendar, ArrowUpRight,
  ArrowDownRight, Minus,
} from "lucide-react";
import { useLeads } from "@/hooks/use-leads";
import { useProposals } from "@/hooks/use-proposals";
import { useContracts } from "@/hooks/use-contracts";
import { useFinanceiro } from "@/hooks/use-financeiro";
import { useWeddings } from "@/hooks/use-weddings";
import { useProduction } from "@/hooks/use-production";
import { useDeliveries } from "@/hooks/use-deliveries";

const TABS = [
  { id: "visao_geral", label: "Visão geral" },
  { id: "comercial", label: "Comercial" },
  { id: "financeiro", label: "Financeiro" },
  { id: "producao", label: "Produção" },
];

function BarChartPlaceholder({ title, bars }: { title: string; bars: { label: string; value: number; max: number; color: string }[] }) {
  return (
    <div>
      {title && <h4 className="mb-3 text-sm font-medium text-neutral-700">{title}</h4>}
      <div className="space-y-2">
        {bars.map((bar) => (
          <div key={bar.label} className="flex items-center gap-3">
            <span className="w-20 text-xs text-neutral-500 text-right shrink-0">{bar.label}</span>
            <div className="flex-1 h-6 rounded bg-neutral-100 overflow-hidden">
              <div
                className="h-full rounded transition-all"
                style={{
                  width: `${bar.max > 0 ? (bar.value / bar.max) * 100 : 0}%`,
                  backgroundColor: bar.color,
                  minWidth: bar.value > 0 ? "8px" : "0",
                }}
              />
            </div>
            <span className="w-8 text-xs text-neutral-600 font-medium">{bar.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function MetricCard({ label, value, change, icon: Icon }: {
  label: string;
  value: string;
  change?: { value: string; positive: boolean | null };
  icon: typeof TrendingUp;
}) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-neutral-500">{label}</span>
        <Icon className="h-4 w-4 text-neutral-400" />
      </div>
      <p className="mt-2 text-2xl font-bold text-neutral-900">{value}</p>
      {change && (
        <div className="mt-1 flex items-center gap-1 text-xs">
          {change.positive === true && <ArrowUpRight className="h-3 w-3 text-emerald-500" />}
          {change.positive === false && <ArrowDownRight className="h-3 w-3 text-red-500" />}
          {change.positive === null && <Minus className="h-3 w-3 text-neutral-400" />}
          <span className={
            change.positive === true ? "text-emerald-600" :
            change.positive === false ? "text-red-600" :
            "text-neutral-500"
          }>
            {change.value}
          </span>
        </div>
      )}
    </div>
  );
}

export default function RelatoriosPage() {
  const [activeTab, setActiveTab] = useState("visao_geral");
  const [currentYear, setCurrentYear] = useState<number | null>(null);
  const [today, setToday] = useState("");

  useEffect(() => {
    const d = new Date();
    setCurrentYear(d.getFullYear());
    setToday(d.toISOString().slice(0, 10));
  }, []);

  const { leads } = useLeads();
  const { proposals } = useProposals();
  const { contracts } = useContracts();
  const { installments, expenses, summary: finSummary } = useFinanceiro();
  const { weddings } = useWeddings();
  const { jobs } = useProduction();
  const { summary: deliverySummary } = useDeliveries();

  const months = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

  const monthPrefix = today.slice(0, 7);

  const leadsByMonth = useMemo(() => {
    if (!currentYear) return months.map(() => 0);
    return months.map((_, i) => {
      const prefix = `${currentYear}-${String(i + 1).padStart(2, "0")}`;
      return leads.filter((l) => l.created_at.startsWith(prefix)).length;
    });
  }, [leads, currentYear, months]);

  const leadsBySource = useMemo(() => {
    const sources: Record<string, number> = {};
    leads.forEach((l) => {
      const src = l.origin || "Outro";
      sources[src] = (sources[src] || 0) + 1;
    });
    return sources;
  }, [leads]);

  const sourceColors: Record<string, string> = {
    instagram: "#e4405f", google: "#4285f4", indicacao: "#059669",
    site: "#7c3aed", whatsapp: "#25d366",
  };

  const conversionRate = leads.length > 0
    ? Math.round((leads.filter((l) => l.status === "fechado").length / leads.length) * 100)
    : 0;

  const sentProposals = proposals.filter((p) => p.status === "enviada" || p.status === "aprovada").length;
  const approvedProposals = proposals.filter((p) => p.status === "aprovada").length;
  const signedContracts = contracts.filter((c) => c.status === "assinado").length;

  const avgTicket = useMemo(() => {
    const signed = contracts.filter((c) => c.status === "assinado");
    if (signed.length === 0) return 0;
    return signed.reduce((sum, c) => sum + Number(c.total_value), 0) / signed.length;
  }, [contracts]);

  const totalRevenue = useMemo(
    () => installments.filter((i) => i.payment_status === "pago").reduce((sum, i) => sum + Number(i.paid_amount), 0),
    [installments]
  );
  const totalExpenses = useMemo(
    () => expenses.filter((e) => e.payment_status === "pago").reduce((sum, e) => sum + Number(e.amount), 0),
    [expenses]
  );

  const expensesByCategory = useMemo(() => {
    const cats: Record<string, number> = {};
    expenses.forEach((e) => {
      const cat = e.category || "Outros";
      cats[cat] = (cats[cat] || 0) + Number(e.amount);
    });
    return cats;
  }, [expenses]);

  const revenueByMonth = useMemo(() => {
    if (!currentYear) return months.map(() => 0);
    return months.map((_, i) => {
      const prefix = `${currentYear}-${String(i + 1).padStart(2, "0")}`;
      return installments
        .filter((inst) => inst.payment_status === "pago" && inst.paid_at?.startsWith(prefix))
        .reduce((sum, inst) => sum + Number(inst.paid_amount), 0);
    });
  }, [installments, currentYear, months]);

  const futureWeddings = today ? weddings.filter((w) => {
    const diff = (new Date(w.date).getTime() - new Date(today).getTime()) / (1000 * 60 * 60 * 24);
    return diff >= 0 && diff <= 90;
  }).length : 0;

  const stageCount = useMemo(() => {
    const counts: Record<string, number> = {};
    jobs.forEach((j) => { counts[j.stage] = (counts[j.stage] || 0) + 1; });
    return counts;
  }, [jobs]);

  const activeProductions = jobs.filter((j) => j.stage !== "encerrado").length;
  const waitingProductions = stageCount["aguardando"] || 0;
  const doneProductions = stageCount["encerrado"] || 0;

  const funnelData = useMemo(() => {
    const statusCount: Record<string, number> = {};
    leads.forEach((l) => { statusCount[l.status] = (statusCount[l.status] || 0) + 1; });
    return [
      { label: "Leads", value: leads.length },
      { label: "Atendimento", value: statusCount["atendimento"] || 0 },
      { label: "Reunião", value: statusCount["reuniao"] || 0 },
      { label: "Proposta", value: statusCount["proposta"] || 0 },
      { label: "Negociação", value: statusCount["negociacao"] || 0 },
      { label: "Fechado", value: statusCount["fechado"] || 0 },
    ];
  }, [leads]);

  const maxLeads = Math.max(...leadsByMonth, 1);
  const maxRevenue = Math.max(...revenueByMonth, 1);
  const funnelMax = Math.max(...funnelData.map((f) => f.value), 1);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Relatórios"
        description={`Análises e métricas do negócio${currentYear ? ` - ${currentYear}` : ""}`}
      />

      <Tabs tabs={TABS} activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === "visao_geral" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <MetricCard label="Leads no mês" value={String(monthPrefix ? leads.filter((l) => l.created_at.startsWith(monthPrefix)).length : 0)} change={{ value: "vs mês anterior", positive: null }} icon={Users} />
            <MetricCard label="Taxa de conversão" value={`${conversionRate}%`} change={{ value: "vs mês anterior", positive: null }} icon={TrendingUp} />
            <MetricCard label="Receita mensal" value={formatCurrency(finSummary.monthRevenue)} change={{ value: "vs mês anterior", positive: null }} icon={DollarSign} />
            <MetricCard label="Casamentos agendados" value={String(futureWeddings)} change={{ value: "próximos 90 dias", positive: null }} icon={Heart} />
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <BarChart3 className="h-4 w-4 text-neutral-500" />
                  Leads por mês
                </CardTitle>
              </CardHeader>
              <CardContent>
                <BarChartPlaceholder
                  title=""
                  bars={months.map((m, i) => ({ label: m, value: leadsByMonth[i], max: maxLeads, color: "#2554b8" }))}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <PieChart className="h-4 w-4 text-neutral-500" />
                  Leads por origem
                </CardTitle>
              </CardHeader>
              <CardContent>
                <BarChartPlaceholder
                  title=""
                  bars={Object.entries(leadsBySource).map(([src, count]) => ({
                    label: src.charAt(0).toUpperCase() + src.slice(1),
                    value: count,
                    max: Math.max(...Object.values(leadsBySource), 1),
                    color: sourceColors[src.toLowerCase()] || "#6b7280",
                  }))}
                />
                {Object.keys(leadsBySource).length === 0 && (
                  <p className="text-xs text-neutral-400 text-center py-4">Sem dados</p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {activeTab === "comercial" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <MetricCard label="Propostas enviadas" value={String(sentProposals)} icon={FileText} />
            <MetricCard label="Propostas aprovadas" value={String(approvedProposals)} icon={FileText} />
            <MetricCard label="Contratos assinados" value={String(signedContracts)} icon={FileText} />
            <MetricCard label="Ticket médio" value={formatCurrency(avgTicket)} icon={DollarSign} />
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <BarChart3 className="h-4 w-4 text-neutral-500" />
                  Funil de vendas
                </CardTitle>
              </CardHeader>
              <CardContent>
                <BarChartPlaceholder
                  title=""
                  bars={funnelData.map((f, i) => ({
                    label: f.label,
                    value: f.value,
                    max: funnelMax,
                    color: ["#3b82f6", "#6366f1", "#8b5cf6", "#a855f7", "#d946ef", "#059669"][i],
                  }))}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Calendar className="h-4 w-4 text-neutral-500" />
                  Receita por mês
                </CardTitle>
              </CardHeader>
              <CardContent>
                <BarChartPlaceholder
                  title=""
                  bars={months.map((m, i) => ({ label: m, value: Math.round(revenueByMonth[i]), max: maxRevenue, color: "#059669" }))}
                />
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {activeTab === "financeiro" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <MetricCard label="Receita total" value={formatCurrency(totalRevenue)} icon={DollarSign} />
            <MetricCard label="Despesas total" value={formatCurrency(totalExpenses)} icon={DollarSign} />
            <MetricCard label="Lucro líquido" value={formatCurrency(totalRevenue - totalExpenses)} icon={TrendingUp} />
            <MetricCard label="A receber" value={formatCurrency(finSummary.totalReceivable)} icon={DollarSign} />
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <BarChart3 className="h-4 w-4 text-neutral-500" />
                  Receita por mês
                </CardTitle>
              </CardHeader>
              <CardContent>
                <BarChartPlaceholder
                  title=""
                  bars={months.map((m, i) => ({ label: m, value: Math.round(revenueByMonth[i]), max: maxRevenue, color: "#2554b8" }))}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <PieChart className="h-4 w-4 text-neutral-500" />
                  Despesas por categoria
                </CardTitle>
              </CardHeader>
              <CardContent>
                {Object.keys(expensesByCategory).length > 0 ? (
                  <BarChartPlaceholder
                    title=""
                    bars={Object.entries(expensesByCategory).map(([cat, amt], i) => ({
                      label: cat.charAt(0).toUpperCase() + cat.slice(1),
                      value: Math.round(amt),
                      max: Math.max(...Object.values(expensesByCategory), 1),
                      color: ["#2554b8", "#7c3aed", "#059669", "#d97706", "#dc2626", "#6b7280"][i % 6],
                    }))}
                  />
                ) : (
                  <p className="text-xs text-neutral-400 text-center py-4">Sem despesas registradas</p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {activeTab === "producao" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <MetricCard label="Em produção" value={String(activeProductions)} icon={Camera} />
            <MetricCard label="Aguardando" value={String(waitingProductions)} icon={Camera} />
            <MetricCard label="Concluídos" value={String(doneProductions)} icon={Camera} />
            <MetricCard label="Entregas pendentes" value={String(deliverySummary.total - deliverySummary.entregue)} icon={Camera} />
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <BarChart3 className="h-4 w-4 text-neutral-500" />
                  Produções por estágio
                </CardTitle>
              </CardHeader>
              <CardContent>
                <BarChartPlaceholder
                  title=""
                  bars={[
                    { label: "Aguardando", value: stageCount["aguardando"] || 0, max: Math.max(...Object.values(stageCount), 1), color: "#6b7280" },
                    { label: "Backup", value: stageCount["backup"] || 0, max: Math.max(...Object.values(stageCount), 1), color: "#3b82f6" },
                    { label: "Seleção", value: stageCount["selecao"] || 0, max: Math.max(...Object.values(stageCount), 1), color: "#6366f1" },
                    { label: "Edição", value: stageCount["edicao"] || 0, max: Math.max(...Object.values(stageCount), 1), color: "#8b5cf6" },
                    { label: "Revisão", value: stageCount["revisao"] || 0, max: Math.max(...Object.values(stageCount), 1), color: "#d97706" },
                    { label: "Entrega", value: stageCount["entrega"] || 0, max: Math.max(...Object.values(stageCount), 1), color: "#0891b2" },
                    { label: "Encerrado", value: stageCount["encerrado"] || 0, max: Math.max(...Object.values(stageCount), 1), color: "#059669" },
                  ]}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <BarChart3 className="h-4 w-4 text-neutral-500" />
                  Status das entregas
                </CardTitle>
              </CardHeader>
              <CardContent>
                <BarChartPlaceholder
                  title=""
                  bars={[
                    { label: "Aguardando", value: deliverySummary.aguardando, max: Math.max(deliverySummary.total, 1), color: "#6b7280" },
                    { label: "Produção", value: deliverySummary.em_producao, max: Math.max(deliverySummary.total, 1), color: "#3b82f6" },
                    { label: "Revisão", value: deliverySummary.revisao, max: Math.max(deliverySummary.total, 1), color: "#d97706" },
                    { label: "Aprovado", value: deliverySummary.aprovado, max: Math.max(deliverySummary.total, 1), color: "#0891b2" },
                    { label: "Entregue", value: deliverySummary.entregue, max: Math.max(deliverySummary.total, 1), color: "#059669" },
                  ]}
                />
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
