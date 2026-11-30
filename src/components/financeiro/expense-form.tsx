"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  EXPENSE_CATEGORY_OPTIONS,
  BRAND_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
  RECURRENCE_OPTIONS,
} from "@/lib/constants";
import type { CreateExpenseData } from "@/hooks/use-financeiro";

interface ExpenseFormProps {
  onSubmit: (data: CreateExpenseData) => void;
  onCancel: () => void;
}

export function ExpenseForm({ onSubmit, onCancel }: ExpenseFormProps) {
  const [form, setForm] = useState<CreateExpenseData>({
    description: "",
    category: "",
    amount: 0,
    due_date: "",
    brand: "julis_leal",
    notes: "",
  });
  const [isRecurring, setIsRecurring] = useState(false);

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
    if (!form.description.trim() || !form.amount || !form.due_date) return;
    onSubmit({ ...form, is_recurring: isRecurring });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input
        id="description" name="description" label="Descricao *"
        placeholder="Descricao da despesa" value={form.description} onChange={handleChange} required
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Select
          id="category" name="category" label="Categoria *"
          options={[...EXPENSE_CATEGORY_OPTIONS]} placeholder="Selecione"
          value={form.category} onChange={handleChange}
        />
        <Input
          id="amount" name="amount" label="Valor (R$) *" type="number" step="0.01"
          placeholder="0,00" value={form.amount || ""} onChange={handleChange} required
        />
        <Input
          id="due_date" name="due_date" label="Data de vencimento *" type="date"
          value={form.due_date} onChange={handleChange} required
        />
        <Select
          id="brand" name="brand" label="Marca"
          options={[...BRAND_OPTIONS]} placeholder="Selecione"
          value={form.brand || "julis_leal"} onChange={handleChange}
        />
        <Select
          id="payment_method" name="payment_method" label="Forma de pagamento"
          options={[...PAYMENT_METHOD_OPTIONS]} placeholder="Selecione"
          value={form.payment_method || ""} onChange={handleChange}
        />
      </div>

      <div className="flex items-center gap-3">
        <label className="flex items-center gap-2 text-sm text-neutral-700">
          <input
            type="checkbox"
            checked={isRecurring}
            onChange={(e) => setIsRecurring(e.target.checked)}
            className="rounded border-neutral-300"
          />
          Despesa recorrente
        </label>
        {isRecurring && (
          <Select
            id="recurrence_frequency" name="recurrence_frequency" label=""
            options={[...RECURRENCE_OPTIONS]} placeholder="Frequencia"
            value={form.recurrence_frequency || ""} onChange={handleChange}
          />
        )}
      </div>

      <Textarea
        id="notes" name="notes" label="Observacoes"
        placeholder="Detalhes da despesa..." value={form.notes} onChange={handleChange}
      />
      <div className="flex justify-end gap-3 border-t border-neutral-100 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
        <Button type="submit">Registrar despesa</Button>
      </div>
    </form>
  );
}
