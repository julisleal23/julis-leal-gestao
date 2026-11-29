"use client";

import { useState, useCallback, useMemo, useEffect } from "react";
import type { Installment, Expense, PaymentStatus, PaymentMethod } from "@/types/database";

function generateId(): string {
  return crypto.randomUUID();
}

function now(): string {
  return new Date().toISOString();
}

export interface CreateInstallmentData {
  contract_id: string;
  number: number;
  due_date: string;
  amount: number;
  payment_method?: PaymentMethod;
  notes?: string;
}

export interface CreateExpenseData {
  description: string;
  category: string;
  amount: number;
  due_date: string;
  wedding_id?: string;
  notes?: string;
}

export function useFinanceiro() {
  const [installments, setInstallments] = useState<Installment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);

  const addInstallment = useCallback((data: CreateInstallmentData) => {
    const installment: Installment = {
      id: generateId(),
      contract_id: data.contract_id,
      number: data.number,
      due_date: data.due_date,
      amount: data.amount,
      paid_amount: 0,
      payment_status: "pendente",
      payment_method: data.payment_method || null,
      paid_at: null,
      notes: data.notes || null,
      created_at: now(),
      updated_at: now(),
    };
    setInstallments((prev) => [...prev, installment]);
    return installment;
  }, []);

  const markAsPaid = useCallback(
    (id: string, method: PaymentMethod, amount?: number) => {
      setInstallments((prev) =>
        prev.map((inst) =>
          inst.id === id
            ? {
                ...inst,
                payment_status: "pago" as PaymentStatus,
                payment_method: method,
                paid_amount: amount ?? inst.amount,
                paid_at: now(),
                updated_at: now(),
              }
            : inst
        )
      );
    },
    []
  );

  const addExpense = useCallback((data: CreateExpenseData) => {
    const expense: Expense = {
      id: generateId(),
      description: data.description,
      category: data.category,
      amount: data.amount,
      due_date: data.due_date,
      paid_at: null,
      payment_status: "pendente",
      supplier_id: null,
      wedding_id: data.wedding_id || null,
      notes: data.notes || null,
      created_at: now(),
      updated_at: now(),
    };
    setExpenses((prev) => [expense, ...prev]);
    return expense;
  }, []);

  const markExpensePaid = useCallback((id: string) => {
    setExpenses((prev) =>
      prev.map((exp) =>
        exp.id === id
          ? { ...exp, payment_status: "pago" as PaymentStatus, paid_at: now(), updated_at: now() }
          : exp
      )
    );
  }, []);

  const deleteExpense = useCallback((id: string) => {
    setExpenses((prev) => prev.filter((exp) => exp.id !== id));
  }, []);

  const [today, setToday] = useState("");
  useEffect(() => {
    setToday(new Date().toISOString().slice(0, 10));
  }, []);

  const summary = useMemo(() => {
    const monthStart = today.slice(0, 7);

    const totalReceivable = installments
      .filter((i) => i.payment_status === "pendente")
      .reduce((sum, i) => sum + i.amount, 0);

    const overdue = today
      ? installments
          .filter((i) => i.payment_status === "pendente" && i.due_date < today)
          .reduce((sum, i) => sum + i.amount, 0)
      : 0;

    const monthRevenue = monthStart
      ? installments
          .filter((i) => i.payment_status === "pago" && i.paid_at?.startsWith(monthStart))
          .reduce((sum, i) => sum + i.paid_amount, 0)
      : 0;

    const monthExpenses = monthStart
      ? expenses
          .filter((e) => e.payment_status === "pago" && e.paid_at?.startsWith(monthStart))
          .reduce((sum, e) => sum + e.amount, 0)
      : 0;

    const pendingExpenses = expenses
      .filter((e) => e.payment_status === "pendente")
      .reduce((sum, e) => sum + e.amount, 0);

    return { totalReceivable, overdue, monthRevenue, monthExpenses, pendingExpenses };
  }, [installments, expenses, today]);

  return {
    installments,
    expenses,
    summary,
    addInstallment,
    markAsPaid,
    addExpense,
    markExpensePaid,
    deleteExpense,
  };
}
