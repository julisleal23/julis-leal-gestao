"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { CreateWeddingData } from "@/hooks/use-weddings";
import type { Wedding, Client } from "@/types/database";

const WEDDING_STYLES = [
  { value: "classico", label: "Clássico" },
  { value: "rustico", label: "Rústico" },
  { value: "moderno", label: "Moderno" },
  { value: "praiano", label: "Praiano" },
  { value: "minimalista", label: "Minimalista" },
  { value: "boho", label: "Boho" },
  { value: "vintage", label: "Vintage" },
  { value: "destination", label: "Destination" },
  { value: "outro", label: "Outro" },
];

interface WeddingFormProps {
  onSubmit: (data: CreateWeddingData) => void;
  onCancel: () => void;
  clients: Client[];
  initialData?: Wedding;
}

export function WeddingForm({ onSubmit, onCancel, clients, initialData }: WeddingFormProps) {
  const [form, setForm] = useState<CreateWeddingData>({
    partner1_id: initialData?.partner1_id || "",
    partner2_id: initialData?.partner2_id || "",
    date: initialData?.date || "",
    ceremony_time: initialData?.ceremony_time || "",
    ceremony_venue: initialData?.ceremony_venue || "",
    ceremony_address: initialData?.ceremony_address || "",
    reception_venue: initialData?.reception_venue || "",
    reception_address: initialData?.reception_address || "",
    guest_count: initialData?.guest_count || undefined,
    style: initialData?.style || "",
    wedding_planner: initialData?.wedding_planner || "",
    notes: initialData?.notes || "",
  });

  const clientOptions = clients.map((c) => ({
    value: c.id,
    label: c.name,
  }));

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) {
    const { name, value, type } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "number" ? (value ? Number(value) : undefined) : value,
    }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.partner1_id || !form.date) return;
    onSubmit(form);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-neutral-900 border-b border-neutral-100 pb-2">
          Noivos
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            id="partner1_id" name="partner1_id" label="Noivo(a) 1 *"
            options={clientOptions} placeholder="Selecione o cliente"
            value={form.partner1_id} onChange={handleChange}
          />
          <Select
            id="partner2_id" name="partner2_id" label="Noivo(a) 2"
            options={clientOptions} placeholder="Selecione o cliente (opcional)"
            value={form.partner2_id} onChange={handleChange}
          />
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-neutral-900 border-b border-neutral-100 pb-2">
          Cerimônia
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            id="date" name="date" label="Data do casamento *" type="date"
            value={form.date} onChange={handleChange} required
          />
          <Input
            id="ceremony_time" name="ceremony_time" label="Horário da cerimônia" type="time"
            value={form.ceremony_time} onChange={handleChange}
          />
          <Input
            id="ceremony_venue" name="ceremony_venue" label="Local da cerimônia"
            placeholder="Nome do espaço" value={form.ceremony_venue} onChange={handleChange}
          />
          <Input
            id="ceremony_address" name="ceremony_address" label="Endereço da cerimônia"
            placeholder="Endereço completo" value={form.ceremony_address} onChange={handleChange}
          />
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-neutral-900 border-b border-neutral-100 pb-2">
          Recepção
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            id="reception_venue" name="reception_venue" label="Local da recepção"
            placeholder="Nome do espaço" value={form.reception_venue} onChange={handleChange}
          />
          <Input
            id="reception_address" name="reception_address" label="Endereço da recepção"
            placeholder="Endereço completo" value={form.reception_address} onChange={handleChange}
          />
          <Input
            id="guest_count" name="guest_count" label="Convidados" type="number"
            placeholder="Quantidade estimada" value={form.guest_count ?? ""} onChange={handleChange}
          />
          <Select
            id="style" name="style" label="Estilo do casamento"
            options={[...WEDDING_STYLES]} placeholder="Selecione"
            value={form.style} onChange={handleChange}
          />
        </div>
      </div>

      <Input
        id="wedding_planner" name="wedding_planner" label="Cerimonialista / Wedding Planner"
        placeholder="Nome do profissional" value={form.wedding_planner} onChange={handleChange}
      />

      <Textarea
        id="notes" name="notes" label="Observações"
        placeholder="Detalhes adicionais sobre o casamento..."
        value={form.notes} onChange={handleChange}
      />

      <div className="flex justify-end gap-3 border-t border-neutral-100 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit">
          {initialData ? "Salvar alterações" : "Cadastrar casamento"}
        </Button>
      </div>
    </form>
  );
}
