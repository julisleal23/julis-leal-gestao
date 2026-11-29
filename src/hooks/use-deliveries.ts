"use client";

import { useState, useCallback, useMemo, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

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

interface DbDelivery {
  id: string;
  wedding_id: string;
  wedding_label: string;
  status: DeliveryStatus;
  delivery_date: string | null;
  tracking_link: string;
  notes: string;
  created_at: string;
  delivered_at: string | null;
}

interface DbDeliveryItem {
  id: string;
  delivery_id: string;
  type: DeliveryItem["type"];
  label: string;
  description: string;
}

export function useDeliveries() {
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);

  const supabase = createClient();

  const fetchDeliveries = useCallback(async () => {
    setLoading(true);
    const { data: rows, error } = await supabase
      .from("deliveries")
      .select("*, delivery_items(*)")
      .order("created_at", { ascending: false });

    if (!error && rows) {
      const mapped: Delivery[] = (rows as (DbDelivery & { delivery_items: DbDeliveryItem[] })[]).map((r) => ({
        id: r.id,
        wedding_id: r.wedding_id,
        wedding_label: r.wedding_label,
        status: r.status,
        items: (r.delivery_items || []).map((i) => ({
          id: i.id,
          type: i.type,
          label: i.label,
          description: i.description,
        })),
        delivery_date: r.delivery_date,
        tracking_link: r.tracking_link,
        notes: r.notes,
        created_at: r.created_at,
        delivered_at: r.delivered_at,
      }));
      setDeliveries(mapped);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchDeliveries();
  }, [fetchDeliveries]);

  const addDelivery = useCallback(async (data: CreateDeliveryData) => {
    const { data: row, error } = await supabase
      .from("deliveries")
      .insert({
        wedding_id: data.wedding_id,
        wedding_label: data.wedding_label,
        status: data.status || "aguardando",
        delivery_date: data.delivery_date || null,
        tracking_link: data.tracking_link || "",
        notes: data.notes || "",
      })
      .select()
      .single();

    if (error || !row) return null;

    const dbRow = row as DbDelivery;

    if (data.items.length > 0) {
      await supabase.from("delivery_items").insert(
        data.items.map((item) => ({
          delivery_id: dbRow.id,
          type: item.type,
          label: item.label,
          description: item.description || "",
        }))
      );
    }

    await fetchDeliveries();
    return deliveries.find((d) => d.id === dbRow.id) || null;
  }, [supabase, fetchDeliveries, deliveries]);

  const updateStatus = useCallback(async (id: string, status: DeliveryStatus) => {
    const now = new Date().toISOString();
    const updates: Record<string, unknown> = { status, updated_at: now };
    if (status === "entregue") {
      updates.delivered_at = now;
    }

    const { error } = await supabase
      .from("deliveries")
      .update(updates)
      .eq("id", id);

    if (!error) {
      setDeliveries((prev) =>
        prev.map((d) =>
          d.id === id
            ? {
                ...d,
                status,
                delivered_at: status === "entregue" ? now : d.delivered_at,
              }
            : d
        )
      );
    }
  }, [supabase]);

  const deleteDelivery = useCallback(async (id: string) => {
    const { error } = await supabase.from("deliveries").delete().eq("id", id);
    if (!error) {
      setDeliveries((prev) => prev.filter((d) => d.id !== id));
    }
  }, [supabase]);

  const summary = useMemo(() => ({
    aguardando: deliveries.filter((d) => d.status === "aguardando").length,
    em_producao: deliveries.filter((d) => d.status === "em_producao").length,
    revisao: deliveries.filter((d) => d.status === "revisao").length,
    aprovado: deliveries.filter((d) => d.status === "aprovado").length,
    entregue: deliveries.filter((d) => d.status === "entregue").length,
    total: deliveries.length,
  }), [deliveries]);

  return { deliveries, loading, addDelivery, updateStatus, deleteDelivery, summary, refetch: fetchDeliveries };
}
