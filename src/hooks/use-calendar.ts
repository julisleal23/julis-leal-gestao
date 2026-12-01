"use client";

import { useState, useCallback, useMemo, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import type { CalendarEntry } from "@/types/database";
import { CALENDAR_CATEGORY_COLORS } from "@/lib/constants";

export interface CreateCalendarEntryData {
  title: string;
  description?: string;
  category: string;
  start_date: string;
  end_date?: string;
  start_time?: string;
  end_time?: string;
  all_day?: boolean;
  location?: string;
  wedding_id?: string;
  client_id?: string;
  contract_id?: string;
  assigned_to?: string;
  color?: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  start: string;
  end?: string;
  allDay: boolean;
  color: string;
  backgroundColor: string;
  borderColor: string;
  textColor: string;
  extendedProps: CalendarEntry;
}

function entryToDate(dateStr: string): string {
  if (!dateStr) return "";
  return dateStr.slice(0, 10);
}

function entryToFullCalendarEvent(entry: CalendarEntry): CalendarEvent {
  const color = entry.color || CALENDAR_CATEGORY_COLORS[entry.category] || "#6b7280";
  const isAllDay = entry.all_day;
  const dateStr = entryToDate(entry.start_date);

  let start: string;
  let end: string | undefined;

  if (isAllDay) {
    start = dateStr;
    end = entry.end_date ? entryToDate(entry.end_date) : undefined;
  } else {
    start = entry.start_time ? `${dateStr}T${entry.start_time}:00` : `${dateStr}T09:00:00`;
    if (entry.end_date && entry.end_time) {
      end = `${entryToDate(entry.end_date)}T${entry.end_time}:00`;
    } else if (entry.end_time) {
      end = `${dateStr}T${entry.end_time}:00`;
    }
  }

  return {
    id: entry.id,
    title: entry.title,
    start,
    end,
    allDay: isAllDay,
    color,
    backgroundColor: color,
    borderColor: color,
    textColor: "#ffffff",
    extendedProps: entry,
  };
}

export function useCalendar() {
  const [entries, setEntries] = useState<CalendarEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentMonth, setCurrentMonth] = useState({ year: 2026, month: 0 });

  const supabase = createClient();

  useEffect(() => {
    const d = new Date();
    setCurrentMonth({ year: d.getFullYear(), month: d.getMonth() });
  }, []);

  const fetchEntries = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("calendar_entries")
      .select("*")
      .order("start_date", { ascending: true });

    if (!error && data) {
      setEntries(data as CalendarEntry[]);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchEntries();
  }, [fetchEntries]);

  const addEntry = useCallback(async (data: CreateCalendarEntryData) => {
    const { data: entry, error } = await supabase
      .from("calendar_entries")
      .insert({
        title: data.title,
        description: data.description || null,
        category: data.category,
        start_date: data.start_date,
        end_date: data.end_date || null,
        start_time: data.start_time || null,
        end_time: data.end_time || null,
        all_day: data.all_day ?? true,
        location: data.location || null,
        wedding_id: data.wedding_id || null,
        client_id: data.client_id || null,
        contract_id: data.contract_id || null,
        assigned_to: data.assigned_to || null,
        color: data.color || null,
      })
      .select()
      .single();

    if (!error && entry) {
      setEntries((prev) => [...prev, entry as CalendarEntry]);
      return entry as CalendarEntry;
    }
    return null;
  }, [supabase]);

  const updateEntry = useCallback(async (id: string, data: Partial<CalendarEntry>) => {
    const { error } = await supabase
      .from("calendar_entries")
      .update({ ...data, updated_at: new Date().toISOString() })
      .eq("id", id);

    if (!error) {
      setEntries((prev) =>
        prev.map((e) => (e.id === id ? { ...e, ...data, updated_at: new Date().toISOString() } : e))
      );
      return true;
    }
    return false;
  }, [supabase]);

  const deleteEntry = useCallback(async (id: string) => {
    const { error } = await supabase.from("calendar_entries").delete().eq("id", id);
    if (!error) {
      setEntries((prev) => prev.filter((e) => e.id !== id));
      return true;
    }
    return false;
  }, [supabase]);

  const calendarEvents = useMemo(() => {
    return entries.map(entryToFullCalendarEvent);
  }, [entries]);

  const calendarDays = useMemo(() => {
    const { year, month } = currentMonth;
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startOffset = firstDay.getDay();
    const totalDays = lastDay.getDate();

    const days: { date: string; day: number; isCurrentMonth: boolean; entries: CalendarEntry[] }[] = [];

    for (let i = startOffset - 1; i >= 0; i--) {
      const d = new Date(year, month, -i);
      const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      days.push({
        date: dateStr,
        day: d.getDate(),
        isCurrentMonth: false,
        entries: entries.filter((e) => entryToDate(e.start_date) === dateStr),
      });
    }

    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      days.push({
        date: dateStr,
        day: d,
        isCurrentMonth: true,
        entries: entries.filter((e) => entryToDate(e.start_date) === dateStr),
      });
    }

    const remaining = 42 - days.length;
    for (let d = 1; d <= remaining; d++) {
      const date = new Date(year, month + 1, d);
      const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      days.push({
        date: dateStr,
        day: d,
        isCurrentMonth: false,
        entries: entries.filter((e) => entryToDate(e.start_date) === dateStr),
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
    loading,
    calendarEvents,
    calendarDays,
    currentMonth,
    monthLabel,
    prevMonth,
    nextMonth,
    addEntry,
    updateEntry,
    deleteEntry,
    refetch: fetchEntries,
  };
}
