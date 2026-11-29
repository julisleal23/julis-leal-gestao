"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DELIVERY_ITEM_TYPES, type CreateDeliveryData } from "@/hooks/use-deliveries";
import { useWeddings } from "@/hooks/use-weddings";
import { formatDate } from "@/lib/utils";
import { Plus, X } from "lucide-react";

interface DeliveryFormProps {
  onSubmit: (data: CreateDeliveryData) => void;
  onCancel: () => void;
}

export function DeliveryForm({ onSubmit, onCancel }: DeliveryFormProps) {
  const { weddings } = useWeddings();
  const [selectedWeddingId, setSelectedWeddingId] = useState("");
  const [weddingLabel, setWeddingLabel] = useState("");
  const [trackingLink, setTrackingLink] = useState("");
  const [notes, setNotes] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [items, setItems] = useState<
    { type: string; label: string; description: string }[]
  >([]);
  const [newItemType, setNewItemType] = useState("fotos");

  function addItem() {
    const typeObj = DELIVERY_ITEM_TYPES.find((t) => t.value === newItemType);
    if (!typeObj) return;
    setItems((prev) => [
      ...prev,
      {
        type: newItemType,
        label: typeObj.label,
        description: "",
      },
    ]);
  }

  function removeItem(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedWeddingId || !weddingLabel.trim() || items.length === 0) return;
    onSubmit({
      wedding_id: selectedWeddingId,
      wedding_label: weddingLabel,
      status: "aguardando",
      items: items.map((item) => ({ ...item, id: "", type: item.type as "fotos" | "video" | "teaser" | "album" | "filme" | "highlights" | "making_of" })),
      delivery_date: deliveryDate || null,
      tracking_link: trackingLink,
      notes,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="mb-1.5 block text-sm font-medium text-neutral-700">Casamento / Evento *</label>
        {weddings.length > 0 && (
          <select
            value={selectedWeddingId}
            onChange={(e) => {
              setSelectedWeddingId(e.target.value);
              const w = weddings.find((w) => w.id === e.target.value);
              if (w) setWeddingLabel(w.ceremony_venue || `Casamento ${formatDate(w.date)}`);
            }}
            className="mb-2 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Selecionar casamento cadastrado...</option>
            {weddings.map((w) => (
              <option key={w.id} value={w.id}>
                {w.ceremony_venue || "Casamento"} — {w.date ? formatDate(w.date) : "Sem data"}
              </option>
            ))}
          </select>
        )}
        <Input
          id="wedding_label"
          name="wedding_label"
          label=""
          placeholder="Ou digite o nome do evento"
          value={weddingLabel}
          onChange={(e) => setWeddingLabel(e.target.value)}
          required
        />
      </div>

      <Input
        id="delivery_date"
        name="delivery_date"
        label="Previsão de entrega"
        type="date"
        value={deliveryDate}
        onChange={(e) => setDeliveryDate(e.target.value)}
      />

      <div>
        <label className="mb-1.5 block text-sm font-medium text-neutral-700">
          Itens da entrega *
        </label>
        <div className="flex gap-2">
          <select
            value={newItemType}
            onChange={(e) => setNewItemType(e.target.value)}
            className="flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
          >
            {DELIVERY_ITEM_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
          <Button type="button" size="sm" onClick={addItem}>
            <Plus className="mr-1 h-4 w-4" /> Adicionar
          </Button>
        </div>

        {items.length > 0 && (
          <div className="mt-2 space-y-2">
            {items.map((item, i) => (
              <div
                key={i}
                className="flex items-center gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2"
              >
                <span className="flex-1 text-sm text-neutral-700">{item.label}</span>
                <input
                  type="text"
                  placeholder="Descrição (opcional)"
                  value={item.description}
                  onChange={(e) => {
                    const val = e.target.value;
                    setItems((prev) =>
                      prev.map((it, idx) => (idx === i ? { ...it, description: val } : it))
                    );
                  }}
                  className="w-48 rounded border border-neutral-200 px-2 py-1 text-xs"
                />
                <button
                  type="button"
                  onClick={() => removeItem(i)}
                  className="rounded p-1 text-neutral-400 hover:bg-red-50 hover:text-red-500"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
        {items.length === 0 && (
          <p className="mt-2 text-xs text-neutral-400">Adicione pelo menos um item</p>
        )}
      </div>

      <Input
        id="tracking_link"
        name="tracking_link"
        label="Link de entrega / galeria"
        placeholder="https://..."
        value={trackingLink}
        onChange={(e) => setTrackingLink(e.target.value)}
      />

      <Textarea
        id="notes"
        name="notes"
        label="Observações"
        placeholder="Detalhes sobre a entrega..."
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />

      <div className="flex justify-end gap-3 border-t border-neutral-100 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!selectedWeddingId || !weddingLabel.trim() || items.length === 0}>
          Criar entrega
        </Button>
      </div>
    </form>
  );
}
