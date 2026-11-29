"use client";

import { useState, useCallback, useMemo, useEffect } from "react";
import type { CalendarEntry } from "@/types/database";

function generateId(): string {
  return crypto.randomUUID();
}

function now(): string {
  return new Date().toISOString();
}

export interface CreateCalendarEntryData {
  title: string;
  description?: string;
  category: string;
  start_date: string;
  end_date?: string;
  all_day?: boolean;
  wedding_id?: string;
  assigned_to?: string;
  color?: string;
}

export function useCalendar() {
  const [entries, setEntries] = useState<CalendarEntry[]>([]);
  const [currentMonth, setCurrentMonth] = useState({ year: 2026, month: 0 });

  useEffect(() => {
    const d = new Date();
    setCurrentMonth({ year: d.getFullYear(), month: d.getMonth() });
  }, []);

  const addEntry = useCallback((data: CreateCalendarEntryData) => {
    const entry: CalendarEntry = {
      id: generateId(),
      title: data.title,
      description: data.description || null,
      category: data.category,
      start_date: data.start_date,
      end_date: data.end_date || null,
      all_day: data.all_day ?? true,
      wedding_id: data.wedding_id || null,
      assigned_to: data.assigned_to || null,
      color: data.color || null,
      created_at: now(),
      updated_at: now(),
    };
    setEntries((prev) => [...prev, entry]);
    return entry;
  }, []);

  const updateEntry = useCallback((id: string, data: Partial<CalendarEntry>) => {
    setEntries((prev) =>
      prev.map((e) => (e.id === id ? { ...e, ...data, updated_at: now() } : e))
    );
  }, []);

  const deleteEntry = useCallback((id: string) => {
    setEntries((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const calendarDays = useMemo(() => {
    const { year, month } = currentMonth;
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startOffset = firstDay.getDay();
    const totalDays = lastDay.getDate();

    const days: { date: string; day: number; isCurrentMonth: boolean; entries: CalendarEntry[] }[] = [];

    for (let i = startOffset - 1; i >= 0; i--) {
      const d = new Date(year, month, -i);
      const dateStr = d.toISOString().slice(0, 10);
      days.push({
        date: dateStr,
        day: d.getDate(),
        isCurrentMonth: false,
        entries: entries.filter((e) => e.start_date.startsWith(dateStr)),
      });
    }

    for (let d = 1; d <= totalDays; d++) {
      const dateStr = new Date(year, month, d).toISOString().slice(0, 10);
      days.push({
        date: dateStr,
        day: d,
        isCurrentMonth: true,
        entries: entries.filter((e) => e.start_date.startsWith(dateStr)),
      });
    }

    const remaining = 42 - days.length;
    for (let d = 1; d <= remaining; d++) {
      const date = new Date(year, month + 1, d);
      const dateStr = date.toISOString().slice(0, 10);
      days.push({
        date: dateStr,
        day: d,
        isCurrentMonth: false,
        entries: entries.filter((e) => e.start_date.startsWith(dateStr)),
      });
    }

    return days;
  }, [currentMonth, entries]);

  function prevMonth() {
    setCurrentMonth((prev) => {
      if (prev.month === 0) return { year: prev.year - 1, month: 11 };
      return { ...prev, month: prev.month - 1 };
    });
  }

  function nextMonth() {
    setCurrentMonth((prev) => {
      if (prev.month === 11) return { year: prev.year + 1, month: 0 };
      return { ...prev, month: prev.month + 1 };
    });
  }

  const monthLabel = useMemo(() => {
    const { year, month } = currentMonth;
    const d = new Date(year, month);
    return d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  }, [currentMonth]);

  return {
    entries,
    calendarDays,
    currentMonth,
    monthLabel,
    prevMonth,
    nextMonth,
    addEntry,
    updateEntry,
    deleteEntry,
  };
}
