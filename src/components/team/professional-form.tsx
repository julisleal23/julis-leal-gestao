"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { CreateProfessionalData } from "@/hooks/use-team";
import type { Professional } from "@/types/database";

const ROLE_OPTIONS = [
  { value: "fotografo", label: "Fotógrafo(a)" },
  { value: "videomaker", label: "Videomaker" },
  { value: "assistente", label: "Assistente" },
  { value: "editor", label: "Editor(a)" },
  { value: "drone", label: "Operador de drone" },
  { value: "segundo_fotografo", label: "Segundo fotógrafo(a)" },
  { value: "outro", label: "Outro" },
];

interface ProfessionalFormProps {
  onSubmit: (data: CreateProfessionalData) => void;
  onCancel: () => void;
  initialData?: Professional;
}

export function ProfessionalForm({ onSubmit, onCancel, initialData }: ProfessionalFormProps) {
  const [form, setForm] = useState<CreateProfessionalData>({
    name: initialData?.name || "",
    phone: initialData?.phone || "",
    email: initialData?.email || "",
    role: initialData?.role || "",
    specialty: initialData?.specialty || "",
    rate: initialData?.rate || undefined,
    notes: initialData?.notes || "",
  });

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
    if (!form.name.trim() || !form.role) return;
    onSubmit(form);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          id="name" name="name" label="Nome *"
          placeholder="Nome do profissional" value={form.name} onChange={handleChange} required
        />
        <Select
          id="role" name="role" label="Função *"
          options={ROLE_OPTIONS} placeholder="Selecione"
          value={form.role} onChange={handleChange}
        />
        <Input
          id="phone" name="phone" label="Telefone"
          placeholder="(00) 00000-0000" value={form.phone} onChange={handleChange}
        />
        <Input
          id="email" name="email" label="E-mail" type="email"
          placeholder="email@exemplo.com" value={form.email} onChange={handleChange}
        />
        <Input
          id="specialty" name="specialty" label="Especialidade"
          placeholder="Ex: casamentos, ensaios" value={form.specialty} onChange={handleChange}
        />
        <Input
          id="rate" name="rate" label="Valor por evento (R$)" type="number" step="0.01"
          placeholder="0,00" value={form.rate ?? ""} onChange={handleChange}
        />
      </div>
      <Textarea
        id="notes" name="notes" label="Observações"
        placeholder="Anotações..." value={form.notes} onChange={handleChange}
      />
      <div className="flex justify-end gap-3 border-t border-neutral-100 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
        <Button type="submit">
          {initialData ? "Salvar alterações" : "Cadastrar profissional"}
        </Button>
      </div>
    </form>
  );
}
