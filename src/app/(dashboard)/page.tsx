"use client";

import { useState, useEffect, useMemo } from "react";
import { StatCard } from "@/components/dashboard/stat-card";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Users, Heart, FileText, FileSignature, DollarSign,
  Calendar, Clock, AlertTriangle, TrendingUp, Camera,
  Plus, ArrowRight,
} from "lucide-react";
import Link from "next/link";
import { formatCurrency, formatDate } from "@/lib/utils";
import { useLeads } from "@/hooks/use-leads";
import { useWeddings } from "@/hooks/use-weddings";
import { useProposals } from "@/hooks/use-proposals";
import { useContracts } from "@/hooks/use-contracts";
import { useFinanceiro } from "@/hooks/use-financeiro";
import { useCalendar } from "@/hooks/use-calendar";
import { useProduction } from "@/hooks/use-production";
import { useDeliveries } from "@/hooks/use-deliveries";

export default function DashboardPage() {
  const { leads } = useLeads();
  const { weddings } = useWeddings();
  const { proposals } = useProposals();
  const { contracts } = useContracts();
  const { installments, summary: finSummary } = useFinanceiro();
  const { entries } = useCalendar();
  const { jobs } = useProduction();
  const { summary: deliverySummary } = useDeliveries();

  const [today, setToday] = useState("");
  useEffect(() => {
    const d = new Date();
    setToday(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
  }, []);

  const monthPrefix = today.slice(0, 7);

  const activeLeads = leads.filter((l) => l.status !== "perdido" && l.status !== "fechado").length;
  const futureWeddings = today ? weddings.filter((w) => w.date >= today).length : 0;
  const pendingProposals = proposals.filter((p) => p.status === "enviada").length;
  const signedContracts = contracts.filter((c) => c.status === "assinado").length;
  const pendingDeliveries = deliverySummary.total - deliverySummary.entregue;

  const upcomingEntries = useMemo(() => {
    if (!today) return [];
    return entries
      .filter((e) => e.start_date.slice(0, 10) >= today)
      .sort((a, b) => a.start_date.localeCompare(b.start_date))
      .slice(0, 5);
  }, [entries, today]);

  const recentLeads = useMemo(
    () => [...leads].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5),
    [leads]
  );

  const upcomingInstallments = useMemo(() => {
    if (!today) return [];
    return installments
      .filter((i) => i.payment_status === "pendente" && i.due_date >= today)
      .sort((a, b) => a.due_date.localeCompare(b.due_date))
      .slice(0, 5);
  }, [installments, today]);

  const activeJobs = useMemo(
    () => jobs.filter((j) => j.stage !== "encerrado" && j.stage !== "entrega").slice(0, 5),
    [jobs]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Dashboard</h1>
        <p className="text-sm text-neutral-500 mt-1">Visão geral da empresa</p>
      </div>

      {/* Quick actions */}
      <div className="flex items-center gap-2 flex-wrap">
        <Link
          href="/leads"
          className="flex items-center gap-1.5 rounded-full bg-brand-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-700 transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          Novo lead
        </Link>
        <Link
          href="/agenda"
          className="flex items-center gap-1.5 rounded-full bg-neutral-100 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-200 transition-colors"
        >
          <Calendar className="h-3.5 w-3.5" />
          Agenda
        </Link>
        <Link
          href="/financeiro"
          className="flex items-center gap-1.5 rounded-full bg-neutral-100 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-200 transition-colors"
        >
          <DollarSign className="h-3.5 w-3.5" />
          Financeiro
        </Link>
        <Link
          href="/casamentos"
          className="flex items-center gap-1.5 rounded-full bg-neutral-100 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-200 transition-colors"
        >
          <Heart className="h-3.5 w-3.5" />
          Casamentos
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Leads ativos" value={String(activeLeads)} description="em andamento" icon={Users} color="brand" />
        <StatCard title="Casamentos futuros" value={String(futureWeddings)} description="agendados" icon={Heart} color="emerald" />
        <StatCard title="Propostas enviadas" value={String(pendingProposals)} description="aguardando resposta" icon={FileText} color="amber" />
        <StatCard title="Receita do mês" value={formatCurrency(finSummary.monthRevenue)} description="recebido" icon={DollarSign} color="sky" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Contratos assinados" value={String(signedContracts)} description="total" icon={FileSignature} color="emerald" />
        <StatCard title="Entregas pendentes" value={String(pendingDeliveries)} description="em andamento" icon={Camera} color="amber" />
        <StatCard title="Contas a receber" value={formatCurrency(finSummary.totalReceivable)} description="previsto" icon={TrendingUp} color="brand" />
        <StatCard title="Contas vencidas" value={formatCurrency(finSummary.overdue)} description="em atraso" icon={AlertTriangle} color="red" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-neutral-500" />
              Próximos compromissos
            </CardTitle>
          </CardHeader>
          <CardContent>
            {upcomingEntries.length > 0 ? (
              <div className="space-y-3">
                {upcomingEntries.map((e) => (
                  <div key={e.id} className="flex items-center justify-between rounded-lg border border-neutral-100 px-3 py-2">
                    <div>
                      <p className="text-sm font-medium text-neutral-900">{e.title}</p>
                      <p className="text-xs text-neutral-500">
                        {e.category}
                        {!e.all_day && e.start_time ? ` · ${e.start_time}` : ""}
                      </p>
                    </div>
                    <Badge variant="info">{formatDate(e.start_date?.slice(0, 10) || "")}</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <Calendar className="h-10 w-10 text-neutral-300 mb-3" />
                <p className="text-sm text-neutral-500">Nenhum compromisso agendado</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4 text-neutral-500" />
              Leads recentes
            </CardTitle>
          </CardHeader>
          <CardContent>
            {recentLeads.length > 0 ? (
              <div className="space-y-3">
                {recentLeads.map((l) => (
                  <div key={l.id} className="flex items-center justify-between rounded-lg border border-neutral-100 px-3 py-2">
                    <div>
                      <p className="text-sm font-medium text-neutral-900">{l.name}</p>
                      <p className="text-xs text-neutral-500">{l.origin || "Sem origem"}</p>
                    </div>
                    <Badge variant="info">{l.status}</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <Users className="h-10 w-10 text-neutral-300 mb-3" />
                <p className="text-sm text-neutral-500">Nenhum lead cadastrado</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-neutral-500" />
              Parcelas próximas do vencimento
            </CardTitle>
          </CardHeader>
          <CardContent>
            {upcomingInstallments.length > 0 ? (
              <div className="space-y-3">
                {upcomingInstallments.map((i) => (
                  <div key={i.id} className="flex items-center justify-between rounded-lg border border-neutral-100 px-3 py-2">
                    <div>
                      <p className="text-sm font-medium text-neutral-900">Parcela {i.number}</p>
                      <p className="text-xs text-neutral-500">{formatCurrency(Number(i.amount))}</p>
                    </div>
                    <Badge variant="warning">{formatDate(i.due_date)}</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <DollarSign className="h-10 w-10 text-neutral-300 mb-3" />
                <p className="text-sm text-neutral-500">Nenhuma parcela próxima</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Camera className="h-4 w-4 text-neutral-500" />
              Produção em andamento
            </CardTitle>
          </CardHeader>
          <CardContent>
            {activeJobs.length > 0 ? (
              <div className="space-y-3">
                {activeJobs.map((j) => (
                  <div key={j.id} className="flex items-center justify-between rounded-lg border border-neutral-100 px-3 py-2">
                    <div>
                      <p className="text-sm font-medium text-neutral-900">Produção</p>
                      <p className="text-xs text-neutral-500">{j.deadline ? formatDate(j.deadline) : "Sem prazo"}</p>
                    </div>
                    <Badge variant="info">{j.stage}</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <Camera className="h-10 w-10 text-neutral-300 mb-3" />
                <p className="text-sm text-neutral-500">Nenhuma produção em andamento</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
