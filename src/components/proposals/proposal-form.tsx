"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SERVICE_TYPE_OPTIONS } from "@/lib/constants";
import type { CreateProposalData } from "@/hooks/use-proposals";

interface ProposalFormProps {
  onSubmit: (data: CreateProposalData) => void;
  onCancel: () => void;
}

export function ProposalForm({ onSubmit, onCancel }: ProposalFormProps) {
  const [form, setForm] = useState({
    client_name: "",
    total_value: 0,
    discount: 0,
    valid_until: "",
    notes: "",
  });

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) {
    const { name, value, type } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "number" ? (value ? Number(value) : 0) : value,
    }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.total_value) return;
    onSubmit({
      total_value: form.total_value,
      discount: form.discount,
      valid_until: form.valid_until || undefined,
      notes: form.notes || undefined,
    });
  }

  const finalValue = form.total_value - form.discount;

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-neutral-900 border-b border-neutral-100 pb-2">
          Valores
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Input
            id="total_value" name="total_value" label="Valor total (R$) *"
            type="number" step="0.01" placeholder="0,00"
            value={form.total_value || ""} onChange={handleChange} required
          />
          <Input
            id="discount" name="discount" label="Desconto (R$)"
            type="number" step="0.01" placeholder="0,00"
            value={form.discount || ""} onChange={handleChange}
          />
          <div>
            <label className="mb-1.5 block text-sm font-medium text-neutral-700">Valor final</label>
            <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm font-semibold text-neutral-900">
              {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(finalValue)}
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-neutral-900 border-b border-neutral-100 pb-2">
          Detalhes
        </h3>
        <Input
          id="valid_until" name="valid_until" label="Válida até" type="date"
          value={form.valid_until} onChange={handleChange}
        />
        <Textarea
          id="notes" name="notes" label="Observações e condições"
          placeholder="Descreva os serviços incluídos, condições de pagamento, etc..."
          value={form.notes} onChange={handleChange}
        />
      </div>

      <div className="flex justify-end gap-3 border-t border-neutral-100 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
        <Button type="submit">Criar proposta</Button>
      </div>
    </form>
  );
}
