"use client";

import { useState } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DeliveryForm } from "@/components/deliveries/delivery-form";
import {
  useDeliveries,
  DELIVERY_STATUS_OPTIONS,
  DELIVERY_STATUS_COLORS,
} from "@/hooks/use-deliveries";
import { formatDate, cn } from "@/lib/utils";
import {
  PackageCheck, MoreHorizontal, Trash2, ChevronRight,
  Clock, ExternalLink, FileText,
} from "lucide-react";

function statusLabel(value: string) {
  return DELIVERY_STATUS_OPTIONS.find((s) => s.value === value)?.label || value;
}

export default function EntregasPage() {
  const { deliveries, addDelivery, updateStatus, deleteDelivery, summary } = useDeliveries();
  const [showForm, setShowForm] = useState(false);
  const [menuOpen, setMenuOpen] = useState<string | null>(null);

  const statCards = [
    { label: "Aguardando", value: summary.aguardando, color: "neutral" as const },
    { label: "Em produção", value: summary.em_producao, color: "info" as const },
    { label: "Em revisão", value: summary.revisao, color: "warning" as const },
    { label: "Entregue", value: summary.entregue, color: "success" as const },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Entregas"
        description={`${deliveries.length} entrega${deliveries.length !== 1 ? "s" : ""} registrada${deliveries.length !== 1 ? "s" : ""}`}
        action={{ label: "+ Nova Entrega", onClick: () => setShowForm(true) }}
      />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardContent className="py-4 text-center">
              <p className="text-2xl font-bold text-neutral-900">{stat.value}</p>
              <Badge variant={stat.color}>{stat.label}</Badge>
            </CardContent>
          </Card>
        ))}
      </div>

      {deliveries.length === 0 ? (
        <EmptyState
          icon={PackageCheck}
          title="Nenhuma entrega registrada"
          description="Registre entregas de fotos, vídeos, álbuns e teasers para acompanhar o progresso."
          action={{ label: "+ Nova Entrega", onClick: () => setShowForm(true) }}
        />
      ) : (
        <div className="space-y-3">
          {deliveries.map((delivery) => {
            const colors = DELIVERY_STATUS_COLORS[delivery.status];
            return (
              <Card key={delivery.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-4">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50">
                        <PackageCheck className="h-5 w-5 text-brand-600" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-neutral-900">{delivery.wedding_label}</p>
                          <span className={cn("rounded-md px-2 py-0.5 text-xs font-medium", colors.bg, colors.text)}>
                            {statusLabel(delivery.status)}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {delivery.items.map((item) => (
                            <span
                              key={item.id}
                              className="inline-flex rounded bg-neutral-100 px-2 py-0.5 text-xs text-neutral-600"
                            >
                              {item.label}
                            </span>
                          ))}
                        </div>
                        <div className="mt-1.5 flex items-center gap-3 text-xs text-neutral-500">
                          {delivery.delivery_date && (
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              Previsão: {formatDate(delivery.delivery_date)}
                            </span>
                          )}
                          {delivery.tracking_link && (
                            <a
                              href={delivery.tracking_link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 text-brand-600 hover:underline"
                            >
                              <ExternalLink className="h-3 w-3" /> Link
                            </a>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="relative">
                      <button
                        onClick={() => setMenuOpen(menuOpen === delivery.id ? null : delivery.id)}
                        className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                      {menuOpen === delivery.id && (
                        <>
                          <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(null)} />
                          <div className="absolute right-0 top-8 z-20 w-52 rounded-lg border border-neutral-200 bg-white py-1 shadow-lg">
                            {DELIVERY_STATUS_OPTIONS.filter((s) => s.value !== delivery.status).map((s) => (
                              <button
                                key={s.value}
                                onClick={() => { setMenuOpen(null); updateStatus(delivery.id, s.value); }}
                                className="flex w-full items-center gap-2 px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-50"
                              >
                                <ChevronRight className="h-3 w-3" /> {s.label}
                              </button>
                            ))}
                            <div className="my-1 border-t border-neutral-100" />
                            <button
                              onClick={() => { setMenuOpen(null); deleteDelivery(delivery.id); }}
                              className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-4 w-4" /> Excluir
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={showForm}
        onClose={() => setShowForm(false)}
        title="Nova entrega"
        description="Registre uma entrega com os itens incluídos"
        size="lg"
      >
        <DeliveryForm
          onCancel={() => setShowForm(false)}
          onSubmit={(data) => { addDelivery(data); setShowForm(false); }}
        />
      </Modal>
    </div>
  );
}
