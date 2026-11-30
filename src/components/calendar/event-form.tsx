"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CALENDAR_CATEGORY_COLORS, EVENT_CATEGORY_OPTIONS } from "@/lib/constants";
import type { CalendarEntry } from "@/types/database";
import type { CreateCalendarEntryData } from "@/hooks/use-calendar";

interface EventFormProps {
  onSubmit: (data: CreateCalendarEntryData) => void;
  onCancel: () => void;
  defaultDate?: string;
  defaultTime?: string;
  editEntry?: CalendarEntry | null;
}

export function EventForm({ onSubmit, onCancel, defaultDate, defaultTime, editEntry }: EventFormProps) {
  const [form, setForm] = useState<CreateCalendarEntryData>({
    title: "",
    description: "",
    category: "casamento",
    start_date: defaultDate || "",
    end_date: "",
    start_time: defaultTime || "09:00",
    end_time: "10:00",
    all_day: !defaultTime,
    location: "",
  });

  useEffect(() => {
    if (editEntry) {
      setForm({
        title: editEntry.title,
        description: editEntry.description || "",
        category: editEntry.category,
        start_date: editEntry.start_date?.slice(0, 10) || "",
        end_date: editEntry.end_date?.slice(0, 10) || "",
        start_time: editEntry.start_time || "09:00",
        end_time: editEntry.end_time || "10:00",
        all_day: editEntry.all_day,
        location: editEntry.location || "",
        wedding_id: editEntry.wedding_id || undefined,
        client_id: editEntry.client_id || undefined,
        contract_id: editEntry.contract_id || undefined,
      });
    }
  }, [editEntry]);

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

  const categoryOptions = EVENT_CATEGORY_OPTIONS.map((o) => ({ value: o.value, label: o.label }));
  const selectedColor = CALENDAR_CATEGORY_COLORS[form.category] || "#6b7280";

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input
        id="title" name="title" label="Título *"
        placeholder="Nome do evento" value={form.title} onChange={handleChange} required
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1.5">Categoria *</label>
          <div className="relative">
            <span
              className="absolute left-3 top-1/2 -translate-y-1/2 h-3 w-3 rounded-full"
              style={{ backgroundColor: selectedColor }}
            />
            <select
              name="category"
              value={form.category}
              onChange={handleChange}
              className="w-full rounded-lg border border-neutral-300 bg-white pl-8 pr-3 py-2 text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
            >
              {categoryOptions.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
        </div>
        <Input
          id="location" name="location" label="Local"
          placeholder="Local do evento" value={form.location} onChange={handleChange}
        />
      </div>

      <div className="flex items-center gap-2">
        <input
          type="checkbox"
          id="all_day"
          name="all_day"
          checked={form.all_day}
          onChange={handleChange}
          className="h-4 w-4 rounded border-neutral-300 text-brand-600 focus:ring-brand-500"
        />
        <label htmlFor="all_day" className="text-sm text-neutral-700">Dia inteiro</label>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          id="start_date" name="start_date" label="Data de início *" type="date"
          value={form.start_date} onChange={handleChange} required
        />
        <Input
          id="end_date" name="end_date" label="Data de término" type="date"
          value={form.end_date} onChange={handleChange}
        />
      </div>

      {!form.all_day && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            id="start_time" name="start_time" label="Hora início" type="time"
            value={form.start_time} onChange={handleChange}
          />
          <Input
            id="end_time" name="end_time" label="Hora término" type="time"
            value={form.end_time} onChange={handleChange}
          />
        </div>
      )}

      <Textarea
        id="description" name="description" label="Descrição"
        placeholder="Detalhes do evento..." value={form.description} onChange={handleChange}
      />

      <div className="flex justify-end gap-3 border-t border-neutral-100 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
        <Button type="submit">{editEntry ? "Salvar alterações" : "Adicionar evento"}</Button>
      </div>
    </form>
  );
}
