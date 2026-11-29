"use client";

import { useState, useCallback, useMemo, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Installment, Expense, PaymentStatus, PaymentMethod } from "@/types/database";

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
  const [loading, setLoading] = useState(true);

  const supabase = createClient();

  const fetchInstallments = useCallback(async () => {
    const { data, error } = await supabase
      .from("installments")
      .select("*")
      .order("due_date", { ascending: true });

    if (!error && data) {
      setInstallments(data as Installment[]);
    }
  }, [supabase]);

  const fetchExpenses = useCallback(async () => {
    const { data, error } = await supabase
      .from("expenses")
      .select("*")
      .order("due_date", { ascending: false });

    if (!error && data) {
      setExpenses(data as Expense[]);
    }
  }, [supabase]);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchInstallments(), fetchExpenses()]).finally(() => setLoading(false));
  }, [fetchInstallments, fetchExpenses]);

  const addInstallment = useCallback(async (data: CreateInstallmentData) => {
    const { data: installment, error } = await supabase
      .from("installments")
      .insert({
        contract_id: data.contract_id,
        number: data.number,
        due_date: data.due_date,
        amount: data.amount,
        paid_amount: 0,
        payment_status: "pendente",
        payment_method: data.payment_method || null,
        notes: data.notes || null,
      })
      .select()
      .single();

    if (!error && installment) {
      setInstallments((prev) => [...prev, installment as Installment]);
      return installment as Installment;
    }
    return null;
  }, [supabase]);

  const markAsPaid = useCallback(
    async (id: string, method: PaymentMethod, amount?: number) => {
      const inst = installments.find((i) => i.id === id);
      const paidAmount = amount ?? inst?.amount ?? 0;
      const now = new Date().toISOString();

      const { error } = await supabase
        .from("installments")
        .update({
          payment_status: "pago" as PaymentStatus,
          payment_method: method,
          paid_amount: paidAmount,
          paid_at: now,
          updated_at: now,
        })
        .eq("id", id);

      if (!error) {
        setInstallments((prev) =>
          prev.map((i) =>
            i.id === id
              ? { ...i, payment_status: "pago" as PaymentStatus, payment_method: method, paid_amount: paidAmount, paid_at: now, updated_at: now }
              : i
          )
        );
      }
    },
    [supabase, installments]
  );

  const addExpense = useCallback(async (data: CreateExpenseData) => {
    const { data: expense, error } = await supabase
      .from("expenses")
      .insert({
        description: data.description,
        category: data.category,
        amount: data.amount,
        due_date: data.due_date,
        payment_status: "pendente",
        wedding_id: data.wedding_id || null,
        notes: data.notes || null,
      })
      .select()
      .single();

    if (!error && expense) {
      setExpenses((prev) => [expense as Expense, ...prev]);
      return expense as Expense;
    }
    return null;
  }, [supabase]);

  const markExpensePaid = useCallback(async (id: string) => {
    const now = new Date().toISOString();
    const { error } = await supabase
      .from("expenses")
      .update({ payment_status: "pago" as PaymentStatus, paid_at: now, updated_at: now })
      .eq("id", id);

    if (!error) {
      setExpenses((prev) =>
        prev.map((exp) =>
          exp.id === id
            ? { ...exp, payment_status: "pago" as PaymentStatus, paid_at: now, updated_at: now }
            : exp
        )
      );
    }
  }, [supabase]);

  const deleteExpense = useCallback(async (id: string) => {
    const { error } = await supabase.from("expenses").delete().eq("id", id);
    if (!error) {
      setExpenses((prev) => prev.filter((exp) => exp.id !== id));
    }
  }, [supabase]);

  const [today, setToday] = useState("");
  useEffect(() => {
    setToday(new Date().toISOString().slice(0, 10));
  }, []);

  const summary = useMemo(() => {
    const monthStart = today.slice(0, 7);

    const totalReceivable = installments
      .filter((i) => i.payment_status === "pendente")
      .reduce((sum, i) => sum + Number(i.amount), 0);

    const overdue = today
      ? installments
          .filter((i) => i.payment_status === "pendente" && i.due_date < today)
          .reduce((sum, i) => sum + Number(i.amount), 0)
      : 0;

    const monthRevenue = monthStart
      ? installments
          .filter((i) => i.payment_status === "pago" && i.paid_at?.startsWith(monthStart))
          .reduce((sum, i) => sum + Number(i.paid_amount), 0)
      : 0;

    const monthExpenses = monthStart
      ? expenses
          .filter((e) => e.payment_status === "pago" && e.paid_at?.startsWith(monthStart))
          .reduce((sum, e) => sum + Number(e.amount), 0)
      : 0;

    const pendingExpenses = expenses
      .filter((e) => e.payment_status === "pendente")
      .reduce((sum, e) => sum + Number(e.amount), 0);

    return { totalReceivable, overdue, monthRevenue, monthExpenses, pendingExpenses };
  }, [installments, expenses, today]);

  return {
    installments,
    expenses,
    summary,
    loading,
    addInstallment,
    markAsPaid,
    addExpense,
    markExpensePaid,
    deleteExpense,
    refetch: () => Promise.all([fetchInstallments(), fetchExpenses()]),
  };
}
