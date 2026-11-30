"use client";

import { useState, useCallback, useMemo, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Installment, Expense, PaymentStatus, PaymentMethod, Brand, RecurrenceFrequency } from "@/types/database";

export interface InstallmentWithDetails extends Installment {
  contract?: {
    id: string;
    total_value: number;
    status: string;
    brand?: Brand;
    client?: { id: string; name: string } | null;
    wedding?: { id: string; date: string } | null;
  };
}

export interface CreateExpenseData {
  description: string;
  category: string;
  amount: number;
  due_date: string;
  wedding_id?: string;
  brand?: Brand;
  payment_method?: PaymentMethod;
  is_recurring?: boolean;
  recurrence_frequency?: RecurrenceFrequency;
  notes?: string;
}

export interface CashFlowMonth {
  month: string;
  label: string;
  revenue: number;
  expenses: number;
  balance: number;
}

export function useFinanceiro() {
  const [installments, setInstallments] = useState<InstallmentWithDetails[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [brandFilter, setBrandFilter] = useState<Brand | "all">("all");

  const supabase = createClient();

  const fetchInstallments = useCallback(async () => {
    const { data, error } = await supabase
      .from("installments")
      .select(`
        *,
        contract:contracts(id, total_value, status, brand,
          client:clients(id, name),
          wedding:weddings(id, date)
        )
      `)
      .order("due_date", { ascending: true });

    if (!error && data) {
      const mapped = data.map((row: Record<string, unknown>) => {
        const contract = row.contract as Record<string, unknown> | null;
        return {
          ...row,
          amount: Number(row.amount),
          paid_amount: Number(row.paid_amount),
          contract: contract ? {
            id: contract.id as string,
            total_value: Number(contract.total_value),
            status: contract.status as string,
            brand: (contract.brand || "julis_leal") as Brand,
            client: contract.client as { id: string; name: string } | null,
            wedding: contract.wedding as { id: string; date: string } | null,
          } : undefined,
        } as InstallmentWithDetails;
      });
      setInstallments(mapped);
    }
  }, [supabase]);

  const fetchExpenses = useCallback(async () => {
    const { data, error } = await supabase
      .from("expenses")
      .select("*")
      .order("due_date", { ascending: false });

    if (!error && data) {
      setExpenses(
        data.map((e: Record<string, unknown>) => ({
          ...e,
          amount: Number(e.amount),
          brand: (e.brand || "julis_leal") as Brand,
        })) as Expense[]
      );
    }
  }, [supabase]);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchInstallments(), fetchExpenses()]).finally(() => setLoading(false));
  }, [fetchInstallments, fetchExpenses]);

  const filteredInstallments = useMemo(() => {
    if (brandFilter === "all") return installments;
    return installments.filter((i) => (i.contract?.brand || "julis_leal") === brandFilter);
  }, [installments, brandFilter]);

  const filteredExpenses = useMemo(() => {
    if (brandFilter === "all") return expenses;
    return expenses.filter((e) => e.brand === brandFilter);
  }, [expenses, brandFilter]);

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
        brand: data.brand || "julis_leal",
        payment_method: data.payment_method || null,
        is_recurring: data.is_recurring || false,
        recurrence_frequency: data.recurrence_frequency || null,
        notes: data.notes || null,
      })
      .select()
      .single();

    if (!error && expense) {
      const mapped = { ...expense, amount: Number(expense.amount), brand: (expense.brand || "julis_leal") as Brand } as Expense;
      setExpenses((prev) => [mapped, ...prev]);
      return mapped;
    }
    return null;
  }, [supabase]);

  const markExpensePaid = useCallback(async (id: string, method?: PaymentMethod) => {
    const now = new Date().toISOString();
    const updateData: Record<string, unknown> = {
      payment_status: "pago" as PaymentStatus,
      paid_at: now,
      updated_at: now,
    };
    if (method) updateData.payment_method = method;

    const { error } = await supabase
      .from("expenses")
      .update(updateData)
      .eq("id", id);

    if (!error) {
      setExpenses((prev) =>
        prev.map((exp) =>
          exp.id === id
            ? { ...exp, payment_status: "pago" as PaymentStatus, paid_at: now, updated_at: now, ...(method ? { payment_method: method } : {}) }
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
    const fi = filteredInstallments;
    const fe = filteredExpenses;

    const totalReceivable = fi
      .filter((i) => i.payment_status === "pendente" || i.payment_status === "atrasado")
      .reduce((sum, i) => sum + Number(i.amount), 0);

    const overdue = today
      ? fi
          .filter((i) => (i.payment_status === "pendente" || i.payment_status === "atrasado") && i.due_date < today)
          .reduce((sum, i) => sum + Number(i.amount), 0)
      : 0;

    const monthRevenue = monthStart
      ? fi
          .filter((i) => i.payment_status === "pago" && i.paid_at?.startsWith(monthStart))
          .reduce((sum, i) => sum + Number(i.paid_amount), 0)
      : 0;

    const monthExpenses = monthStart
      ? fe
          .filter((e) => e.payment_status === "pago" && e.paid_at?.startsWith(monthStart))
          .reduce((sum, e) => sum + Number(e.amount), 0)
      : 0;

    const pendingExpenses = fe
      .filter((e) => e.payment_status === "pendente" || e.payment_status === "atrasado")
      .reduce((sum, e) => sum + Number(e.amount), 0);

    const monthProfit = monthRevenue - monthExpenses;

    const totalPaid = fi
      .filter((i) => i.payment_status === "pago")
      .reduce((sum, i) => sum + Number(i.paid_amount), 0);

    const totalExpensesPaid = fe
      .filter((e) => e.payment_status === "pago")
      .reduce((sum, e) => sum + Number(e.amount), 0);

    return { totalReceivable, overdue, monthRevenue, monthExpenses, pendingExpenses, monthProfit, totalPaid, totalExpensesPaid };
  }, [filteredInstallments, filteredExpenses, today]);

  const cashFlow = useMemo((): CashFlowMonth[] => {
    if (!today) return [];
    const months: CashFlowMonth[] = [];
    const currentMonth = today.slice(0, 7);

    for (let offset = -5; offset <= 6; offset++) {
      const d = new Date(Number(currentMonth.slice(0, 4)), Number(currentMonth.slice(5, 7)) - 1 + offset, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("pt-BR", { month: "short", year: "2-digit" });

      const revenue = filteredInstallments
        .filter((i) => i.payment_status === "pago" && i.paid_at?.startsWith(key))
        .reduce((s, i) => s + Number(i.paid_amount), 0);

      const expTotal = filteredExpenses
        .filter((e) => e.payment_status === "pago" && e.paid_at?.startsWith(key))
        .reduce((s, e) => s + Number(e.amount), 0);

      months.push({ month: key, label, revenue, expenses: expTotal, balance: revenue - expTotal });
    }
    return months;
  }, [filteredInstallments, filteredExpenses, today]);

  return {
    installments: filteredInstallments,
    expenses: filteredExpenses,
    allInstallments: installments,
    allExpenses: expenses,
    summary,
    cashFlow,
    loading,
    brandFilter,
    setBrandFilter,
    markAsPaid,
    addExpense,
    markExpensePaid,
    deleteExpense,
    refetch: () => Promise.all([fetchInstallments(), fetchExpenses()]),
  };
}
