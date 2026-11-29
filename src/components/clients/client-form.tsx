"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { CreateClientData } from "@/hooks/use-clients";
import type { Client } from "@/types/database";

const BRAZIL_STATES = [
  { value: "AC", label: "AC" }, { value: "AL", label: "AL" },
  { value: "AM", label: "AM" }, { value: "AP", label: "AP" },
  { value: "BA", label: "BA" }, { value: "CE", label: "CE" },
  { value: "DF", label: "DF" }, { value: "ES", label: "ES" },
  { value: "GO", label: "GO" }, { value: "MA", label: "MA" },
  { value: "MG", label: "MG" }, { value: "MS", label: "MS" },
  { value: "MT", label: "MT" }, { value: "PA", label: "PA" },
  { value: "PB", label: "PB" }, { value: "PE", label: "PE" },
  { value: "PI", label: "PI" }, { value: "PR", label: "PR" },
  { value: "RJ", label: "RJ" }, { value: "RN", label: "RN" },
  { value: "RO", label: "RO" }, { value: "RR", label: "RR" },
  { value: "RS", label: "RS" }, { value: "SC", label: "SC" },
  { value: "SE", label: "SE" }, { value: "SP", label: "SP" },
  { value: "TO", label: "TO" },
];

interface ClientFormProps {
  onSubmit: (data: CreateClientData) => void;
  onCancel: () => void;
  initialData?: Client;
}

export function ClientForm({ onSubmit, onCancel, initialData }: ClientFormProps) {
  const [form, setForm] = useState<CreateClientData>({
    name: initialData?.name || "",
    cpf: initialData?.cpf || "",
    rg: initialData?.rg || "",
    email: initialData?.email || "",
    phone: initialData?.phone || "",
    whatsapp: initialData?.whatsapp || "",
    instagram: initialData?.instagram || "",
    address: initialData?.address || "",
    city: initialData?.city || "",
    state: initialData?.state || "",
    zip_code: initialData?.zip_code || "",
    notes: initialData?.notes || "",
  });

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    onSubmit(form);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-neutral-900 border-b border-neutral-100 pb-2">
          Dados pessoais
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            id="name" name="name" label="Nome completo *"
            placeholder="Nome do cliente" value={form.name} onChange={handleChange} required
          />
          <Input
            id="cpf" name="cpf" label="CPF"
            placeholder="000.000.000-00" value={form.cpf} onChange={handleChange}
          />
          <Input
            id="rg" name="rg" label="RG"
            placeholder="00.000.000-0" value={form.rg} onChange={handleChange}
          />
          <Input
            id="email" name="email" label="E-mail" type="email"
            placeholder="email@exemplo.com" value={form.email} onChange={handleChange}
          />
          <Input
            id="phone" name="phone" label="Telefone"
            placeholder="(00) 00000-0000" value={form.phone} onChange={handleChange}
          />
          <Input
            id="whatsapp" name="whatsapp" label="WhatsApp"
            placeholder="(00) 00000-0000" value={form.whatsapp} onChange={handleChange}
          />
          <Input
            id="instagram" name="instagram" label="Instagram"
            placeholder="@usuario" value={form.instagram} onChange={handleChange}
          />
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-neutral-900 border-b border-neutral-100 pb-2">
          Endereço
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Input
              id="address" name="address" label="Endereço"
              placeholder="Rua, número, complemento" value={form.address} onChange={handleChange}
            />
          </div>
          <Input
            id="city" name="city" label="Cidade"
            placeholder="Cidade" value={form.city} onChange={handleChange}
          />
          <div className="grid grid-cols-2 gap-4">
            <Select
              id="state" name="state" label="UF"
              options={[...BRAZIL_STATES]} placeholder="UF"
              value={form.state} onChange={handleChange}
            />
            <Input
              id="zip_code" name="zip_code" label="CEP"
              placeholder="00000-000" value={form.zip_code} onChange={handleChange}
            />
          </div>
        </div>
      </div>

      <Textarea
        id="notes" name="notes" label="Observações"
        placeholder="Anotações sobre o cliente..."
        value={form.notes} onChange={handleChange}
      />

      <div className="flex justify-end gap-3 border-t border-neutral-100 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit">
          {initialData ? "Salvar alterações" : "Cadastrar cliente"}
        </Button>
      </div>
    </form>
  );
}
