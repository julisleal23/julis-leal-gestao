"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { EXPENSE_CATEGORY_OPTIONS } from "@/lib/constants";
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
    if (!form.description.trim() || !form.amount || !form.due_date) return;
    onSubmit(form);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input
        id="description" name="description" label="Descrição *"
        placeholder="Descrição da despesa" value={form.description} onChange={handleChange} required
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
      </div>
      <Textarea
        id="notes" name="notes" label="Observações"
        placeholder="Detalhes da despesa..." value={form.notes} onChange={handleChange}
      />
      <div className="flex justify-end gap-3 border-t border-neutral-100 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
        <Button type="submit">Registrar despesa</Button>
      </div>
    </form>
  );
}
