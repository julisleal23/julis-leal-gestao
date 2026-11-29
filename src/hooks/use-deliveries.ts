"use client";

import { useState, useCallback } from "react";

export type DeliveryStatus = "aguardando" | "em_producao" | "revisao" | "aprovado" | "entregue";

export interface DeliveryItem {
  id: string;
  type: "fotos" | "video" | "teaser" | "album" | "filme" | "highlights" | "making_of";
  label: string;
  description: string;
}

export interface Delivery {
  id: string;
  wedding_id: string;
  wedding_label: string;
  status: DeliveryStatus;
  items: DeliveryItem[];
  delivery_date: string | null;
  tracking_link: string;
  notes: string;
  created_at: string;
  delivered_at: string | null;
}

export type CreateDeliveryData = Omit<Delivery, "id" | "created_at" | "delivered_at">;

export const DELIVERY_STATUS_OPTIONS = [
  { value: "aguardando", label: "Aguardando produção" },
  { value: "em_producao", label: "Em produção" },
  { value: "revisao", label: "Em revisão" },
  { value: "aprovado", label: "Aprovado" },
  { value: "entregue", label: "Entregue" },
] as const;

export const DELIVERY_STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  aguardando: { bg: "bg-neutral-100", text: "text-neutral-600" },
  em_producao: { bg: "bg-blue-50", text: "text-blue-700" },
  revisao: { bg: "bg-amber-50", text: "text-amber-700" },
  aprovado: { bg: "bg-teal-50", text: "text-teal-700" },
  entregue: { bg: "bg-emerald-50", text: "text-emerald-700" },
};

export const DELIVERY_ITEM_TYPES = [
  { value: "fotos", label: "Fotos editadas" },
  { value: "video", label: "Vídeo completo" },
  { value: "teaser", label: "Teaser" },
  { value: "album", label: "Álbum" },
  { value: "filme", label: "Filme" },
  { value: "highlights", label: "Highlights" },
  { value: "making_of", label: "Making of" },
] as const;

export function useDeliveries() {
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);

  const addDelivery = useCallback((data: CreateDeliveryData) => {
    const delivery: Delivery = {
      ...data,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
      delivered_at: null,
    };
    setDeliveries((prev) => [delivery, ...prev]);
    return delivery;
  }, []);

  const updateStatus = useCallback((id: string, status: DeliveryStatus) => {
    setDeliveries((prev) =>
      prev.map((d) =>
        d.id === id
          ? {
              ...d,
              status,
              delivered_at: status === "entregue" ? new Date().toISOString() : d.delivered_at,
            }
          : d
      )
    );
  }, []);

  const deleteDelivery = useCallback((id: string) => {
    setDeliveries((prev) => prev.filter((d) => d.id !== id));
  }, []);

  const summary = {
    aguardando: deliveries.filter((d) => d.status === "aguardando").length,
    em_producao: deliveries.filter((d) => d.status === "em_producao").length,
    revisao: deliveries.filter((d) => d.status === "revisao").length,
    aprovado: deliveries.filter((d) => d.status === "aprovado").length,
    entregue: deliveries.filter((d) => d.status === "entregue").length,
    total: deliveries.length,
  };

  return { deliveries, addDelivery, updateStatus, deleteDelivery, summary };
}
