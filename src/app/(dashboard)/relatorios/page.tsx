"use client";

import { useState, useEffect } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs } from "@/components/ui/tabs";
import { formatCurrency } from "@/lib/utils";
import {
  BarChart3, TrendingUp, Users, DollarSign, Heart,
  FileText, Camera, PieChart, Calendar, ArrowUpRight,
  ArrowDownRight, Minus,
} from "lucide-react";

const TABS = [
  { id: "visao_geral", label: "Visão geral" },
  { id: "comercial", label: "Comercial" },
  { id: "financeiro", label: "Financeiro" },
  { id: "producao", label: "Produção" },
];

function BarChartPlaceholder({ title, bars }: { title: string; bars: { label: string; value: number; max: number; color: string }[] }) {
  return (
    <div>
      <h4 className="mb-3 text-sm font-medium text-neutral-700">{title}</h4>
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

  useEffect(() => {
    setCurrentYear(new Date().getFullYear());
  }, []);

  const months = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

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
            <MetricCard label="Leads no mês" value="0" change={{ value: "vs mês anterior", positive: null }} icon={Users} />
            <MetricCard label="Taxa de conversão" value="0%" change={{ value: "vs mês anterior", positive: null }} icon={TrendingUp} />
            <MetricCard label="Receita mensal" value={formatCurrency(0)} change={{ value: "vs mês anterior", positive: null }} icon={DollarSign} />
            <MetricCard label="Casamentos agendados" value="0" change={{ value: "próximos 90 dias", positive: null }} icon={Heart} />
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
                  bars={months.map((m) => ({ label: m, value: 0, max: 1, color: "#2554b8" }))}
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
                  bars={[
                    { label: "Instagram", value: 0, max: 1, color: "#e4405f" },
                    { label: "Google", value: 0, max: 1, color: "#4285f4" },
                    { label: "Indicação", value: 0, max: 1, color: "#059669" },
                    { label: "Site", value: 0, max: 1, color: "#7c3aed" },
                    { label: "WhatsApp", value: 0, max: 1, color: "#25d366" },
                    { label: "Outro", value: 0, max: 1, color: "#6b7280" },
                  ]}
                />
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {activeTab === "comercial" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <MetricCard label="Propostas enviadas" value="0" icon={FileText} />
            <MetricCard label="Propostas aprovadas" value="0" icon={FileText} />
            <MetricCard label="Contratos assinados" value="0" icon={FileText} />
            <MetricCard label="Ticket médio" value={formatCurrency(0)} icon={DollarSign} />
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
                  bars={[
                    { label: "Leads", value: 0, max: 1, color: "#3b82f6" },
                    { label: "Atendimento", value: 0, max: 1, color: "#6366f1" },
                    { label: "Reunião", value: 0, max: 1, color: "#8b5cf6" },
                    { label: "Proposta", value: 0, max: 1, color: "#a855f7" },
                    { label: "Negociação", value: 0, max: 1, color: "#d946ef" },
                    { label: "Fechado", value: 0, max: 1, color: "#059669" },
                  ]}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Calendar className="h-4 w-4 text-neutral-500" />
                  Conversões por mês
                </CardTitle>
              </CardHeader>
              <CardContent>
                <BarChartPlaceholder
                  title=""
                  bars={months.map((m) => ({ label: m, value: 0, max: 1, color: "#059669" }))}
                />
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {activeTab === "financeiro" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <MetricCard label="Receita total" value={formatCurrency(0)} icon={DollarSign} />
            <MetricCard label="Despesas total" value={formatCurrency(0)} icon={DollarSign} />
            <MetricCard label="Lucro líquido" value={formatCurrency(0)} icon={TrendingUp} />
            <MetricCard label="A receber" value={formatCurrency(0)} icon={DollarSign} />
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <BarChart3 className="h-4 w-4 text-neutral-500" />
                  Receita vs Despesas por mês
                </CardTitle>
              </CardHeader>
              <CardContent>
                <BarChartPlaceholder
                  title=""
                  bars={months.map((m) => ({ label: m, value: 0, max: 1, color: "#2554b8" }))}
                />
                <p className="mt-3 text-xs text-neutral-400">Os gráficos serão populados quando o Supabase for conectado</p>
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
                <BarChartPlaceholder
                  title=""
                  bars={[
                    { label: "Equipamento", value: 0, max: 1, color: "#2554b8" },
                    { label: "Software", value: 0, max: 1, color: "#7c3aed" },
                    { label: "Transporte", value: 0, max: 1, color: "#059669" },
                    { label: "Marketing", value: 0, max: 1, color: "#d97706" },
                    { label: "Terceiros", value: 0, max: 1, color: "#dc2626" },
                    { label: "Outros", value: 0, max: 1, color: "#6b7280" },
                  ]}
                />
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {activeTab === "producao" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <MetricCard label="Em produção" value="0" icon={Camera} />
            <MetricCard label="Aguardando" value="0" icon={Camera} />
            <MetricCard label="Concluídos" value="0" icon={Camera} />
            <MetricCard label="Tempo médio" value="0 dias" icon={Calendar} />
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
                    { label: "Aguardando", value: 0, max: 1, color: "#6b7280" },
                    { label: "Backup", value: 0, max: 1, color: "#3b82f6" },
                    { label: "Seleção", value: 0, max: 1, color: "#6366f1" },
                    { label: "Edição", value: 0, max: 1, color: "#8b5cf6" },
                    { label: "Revisão", value: 0, max: 1, color: "#d97706" },
                    { label: "Entrega", value: 0, max: 1, color: "#0891b2" },
                    { label: "Encerrado", value: 0, max: 1, color: "#059669" },
                  ]}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <BarChart3 className="h-4 w-4 text-neutral-500" />
                  Entregas por mês
                </CardTitle>
              </CardHeader>
              <CardContent>
                <BarChartPlaceholder
                  title=""
                  bars={months.map((m) => ({ label: m, value: 0, max: 1, color: "#0891b2" }))}
                />
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
