"use client";

import { StatCard } from "@/components/dashboard/stat-card";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  Heart,
  FileText,
  FileSignature,
  DollarSign,
  Calendar,
  Clock,
  AlertTriangle,
  TrendingUp,
  Camera,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">Dashboard</h1>
        <p className="text-sm text-neutral-500 mt-1">
          Visão geral da empresa
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Leads ativos"
          value="0"
          description="este mês"
          icon={Users}
          color="brand"
        />
        <StatCard
          title="Casamentos futuros"
          value="0"
          description="agendados"
          icon={Heart}
          color="emerald"
        />
        <StatCard
          title="Propostas enviadas"
          value="0"
          description="aguardando resposta"
          icon={FileText}
          color="amber"
        />
        <StatCard
          title="Receita do mês"
          value={formatCurrency(0)}
          description="recebido"
          icon={DollarSign}
          color="sky"
        />
      </div>

      {/* Second row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Contratos assinados"
          value="0"
          description="no ano"
          icon={FileSignature}
          color="emerald"
        />
        <StatCard
          title="Entregas pendentes"
          value="0"
          description="em andamento"
          icon={Camera}
          color="amber"
        />
        <StatCard
          title="Contas a receber"
          value={formatCurrency(0)}
          description="previsto"
          icon={TrendingUp}
          color="brand"
        />
        <StatCard
          title="Contas vencidas"
          value={formatCurrency(0)}
          description="em atraso"
          icon={AlertTriangle}
          color="red"
        />
      </div>

      {/* Content area */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Próximos compromissos */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-neutral-500" />
              Próximos compromissos
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Calendar className="h-10 w-10 text-neutral-300 mb-3" />
              <p className="text-sm text-neutral-500">
                Nenhum compromisso agendado
              </p>
              <p className="text-xs text-neutral-400 mt-1">
                Eventos e reuniões aparecerão aqui
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Leads recentes */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4 text-neutral-500" />
              Leads recentes
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Users className="h-10 w-10 text-neutral-300 mb-3" />
              <p className="text-sm text-neutral-500">
                Nenhum lead cadastrado
              </p>
              <p className="text-xs text-neutral-400 mt-1">
                Novos leads aparecerão aqui
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Parcelas próximas */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-neutral-500" />
              Parcelas próximas do vencimento
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <DollarSign className="h-10 w-10 text-neutral-300 mb-3" />
              <p className="text-sm text-neutral-500">
                Nenhuma parcela próxima
              </p>
              <p className="text-xs text-neutral-400 mt-1">
                Parcelas com vencimento próximo aparecerão aqui
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Produção em andamento */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Camera className="h-4 w-4 text-neutral-500" />
              Produção em andamento
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Camera className="h-10 w-10 text-neutral-300 mb-3" />
              <p className="text-sm text-neutral-500">
                Nenhuma produção em andamento
              </p>
              <p className="text-xs text-neutral-400 mt-1">
                O status das produções aparecerá aqui
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
