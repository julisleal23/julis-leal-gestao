"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { CreateCalendarEntryData } from "@/hooks/use-calendar";

const CATEGORY_OPTIONS = [
  { value: "casamento", label: "Casamento" },
  { value: "reuniao", label: "Reunião" },
  { value: "ensaio", label: "Ensaio" },
  { value: "pre_wedding", label: "Pré-wedding" },
  { value: "entrega", label: "Entrega" },
  { value: "pessoal", label: "Pessoal" },
  { value: "outro", label: "Outro" },
];

const COLOR_OPTIONS = [
  { value: "#2554b8", label: "Azul" },
  { value: "#059669", label: "Verde" },
  { value: "#dc2626", label: "Vermelho" },
  { value: "#d97706", label: "Laranja" },
  { value: "#7c3aed", label: "Roxo" },
  { value: "#db2777", label: "Rosa" },
  { value: "#0891b2", label: "Ciano" },
];

interface EventFormProps {
  onSubmit: (data: CreateCalendarEntryData) => void;
  onCancel: () => void;
  defaultDate?: string;
}

export function EventForm({ onSubmit, onCancel, defaultDate }: EventFormProps) {
  const [form, setForm] = useState<CreateCalendarEntryData>({
    title: "",
    description: "",
    category: "casamento",
    start_date: defaultDate || "",
    end_date: "",
    all_day: true,
    color: "#2554b8",
  });

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) {
    const { name, value, type } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? (e.target as HTMLInputElement).checked : value,
    }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim() || !form.start_date) return;
    onSubmit(form);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input
        id="title" name="title" label="Título *"
        placeholder="Nome do evento" value={form.title} onChange={handleChange} required
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Select
          id="category" name="category" label="Categoria *"
          options={CATEGORY_OPTIONS} value={form.category} onChange={handleChange}
        />
        <Select
          id="color" name="color" label="Cor"
          options={COLOR_OPTIONS} value={form.color} onChange={handleChange}
        />
        <Input
          id="start_date" name="start_date" label="Data de início *" type="date"
          value={form.start_date} onChange={handleChange} required
        />
        <Input
          id="end_date" name="end_date" label="Data de término" type="date"
          value={form.end_date} onChange={handleChange}
        />
      </div>
      <Textarea
        id="description" name="description" label="Descrição"
        placeholder="Detalhes do evento..." value={form.description} onChange={handleChange}
      />
      <div className="flex justify-end gap-3 border-t border-neutral-100 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
        <Button type="submit">Adicionar evento</Button>
      </div>
    </form>
  );
}
