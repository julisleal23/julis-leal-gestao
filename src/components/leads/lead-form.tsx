"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  LEAD_ORIGIN_OPTIONS,
  SERVICE_TYPE_OPTIONS,
  LEAD_STATUS_OPTIONS,
} from "@/lib/constants";
import type { CreateLeadData } from "@/hooks/use-leads";
import type { Lead } from "@/types/database";

interface LeadFormProps {
  onSubmit: (data: CreateLeadData) => void;
  onCancel: () => void;
  initialData?: Lead;
}

export function LeadForm({ onSubmit, onCancel, initialData }: LeadFormProps) {
  const [form, setForm] = useState<CreateLeadData>({
    name: initialData?.name || "",
    phone: initialData?.phone || "",
    whatsapp: initialData?.whatsapp || "",
    email: initialData?.email || "",
    instagram: initialData?.instagram || "",
    wedding_date: initialData?.wedding_date || "",
    wedding_venue: initialData?.wedding_venue || "",
    ceremony_time: initialData?.ceremony_time || "",
    guest_count: initialData?.guest_count || undefined,
    service_interest: initialData?.service_interest || undefined,
    origin: initialData?.origin || "instagram",
    estimated_value: initialData?.estimated_value || undefined,
    status: initialData?.status || "novo",
    notes: initialData?.notes || "",
  });

  function handleChange(
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >
  ) {
    const { name, value, type } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]:
        type === "number" ? (value ? Number(value) : undefined) : value,
    }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    onSubmit(form);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Info pessoal */}
      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-neutral-900 border-b border-neutral-100 pb-2">
          Informações do lead
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            id="name"
            name="name"
            label="Nome *"
            placeholder="Nome completo"
            value={form.name}
            onChange={handleChange}
            required
          />
          <Input
            id="phone"
            name="phone"
            label="Telefone"
            placeholder="(00) 00000-0000"
            value={form.phone}
            onChange={handleChange}
          />
          <Input
            id="whatsapp"
            name="whatsapp"
            label="WhatsApp"
            placeholder="(00) 00000-0000"
            value={form.whatsapp}
            onChange={handleChange}
          />
          <Input
            id="email"
            name="email"
            label="E-mail"
            type="email"
            placeholder="email@exemplo.com"
            value={form.email}
            onChange={handleChange}
          />
          <Input
            id="instagram"
            name="instagram"
            label="Instagram"
            placeholder="@usuario"
            value={form.instagram}
            onChange={handleChange}
          />
          <Select
            id="origin"
            name="origin"
            label="Origem *"
            options={[...LEAD_ORIGIN_OPTIONS]}
            value={form.origin}
            onChange={handleChange}
          />
        </div>
      </div>

      {/* Casamento */}
      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-neutral-900 border-b border-neutral-100 pb-2">
          Informações do casamento
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            id="wedding_date"
            name="wedding_date"
            label="Data do casamento"
            type="date"
            value={form.wedding_date}
            onChange={handleChange}
          />
          <Input
            id="ceremony_time"
            name="ceremony_time"
            label="Horário da cerimônia"
            type="time"
            value={form.ceremony_time}
            onChange={handleChange}
          />
          <Input
            id="wedding_venue"
            name="wedding_venue"
            label="Local do evento"
            placeholder="Nome do espaço"
            value={form.wedding_venue}
            onChange={handleChange}
          />
          <Input
            id="guest_count"
            name="guest_count"
            label="Convidados"
            type="number"
            placeholder="Quantidade estimada"
            value={form.guest_count ?? ""}
            onChange={handleChange}
          />
        </div>
      </div>

      {/* Comercial */}
      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-neutral-900 border-b border-neutral-100 pb-2">
          Informações comerciais
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            id="service_interest"
            name="service_interest"
            label="Serviço de interesse"
            options={[...SERVICE_TYPE_OPTIONS]}
            placeholder="Selecione"
            value={form.service_interest || ""}
            onChange={handleChange}
          />
          <Input
            id="estimated_value"
            name="estimated_value"
            label="Valor estimado (R$)"
            type="number"
            step="0.01"
            placeholder="0,00"
            value={form.estimated_value ?? ""}
            onChange={handleChange}
          />
          <Select
            id="status"
            name="status"
            label="Status"
            options={[...LEAD_STATUS_OPTIONS]}
            value={form.status || "novo"}
            onChange={handleChange}
          />
        </div>
        <Textarea
          id="notes"
          name="notes"
          label="Observações"
          placeholder="Anotações sobre o lead..."
          value={form.notes}
          onChange={handleChange}
        />
      </div>

      {/* Actions */}
      <div className="flex justify-end gap-3 border-t border-neutral-100 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit">
          {initialData ? "Salvar alterações" : "Cadastrar lead"}
        </Button>
      </div>
    </form>
  );
}
