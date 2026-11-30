"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { Bell, Calendar, Clock, Heart, AlertTriangle, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { CALENDAR_CATEGORY_COLORS } from "@/lib/constants";
import type { CalendarEntry } from "@/types/database";
import { createClient } from "@/lib/supabase/client";

function formatRelativeDate(dateStr: string): string {
  const date = new Date(dateStr + "T12:00:00");
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diff = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diff === 0) return "Hoje";
  if (diff === 1) return "Amanhã";
  if (diff < 0) return `${Math.abs(diff)} dia${Math.abs(diff) > 1 ? "s" : ""} atrás`;
  if (diff <= 7) return `Em ${diff} dia${diff > 1 ? "s" : ""}`;
  return date.toLocaleDateString("pt-BR", { day: "numeric", month: "short" });
}

export function NotificationBell() {
  const [entries, setEntries] = useState<CalendarEntry[]>([]);
  const [open, setOpen] = useState(false);
  const [today, setToday] = useState("");

  useEffect(() => {
    const d = new Date();
    setToday(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
  }, []);

  const fetchEntries = useCallback(async () => {
    if (!today) return;
    const supabase = createClient();
    const sevenDaysLater = new Date();
    sevenDaysLater.setDate(sevenDaysLater.getDate() + 7);
    const endDate = `${sevenDaysLater.getFullYear()}-${String(sevenDaysLater.getMonth() + 1).padStart(2, "0")}-${String(sevenDaysLater.getDate()).padStart(2, "0")}`;

    const { data } = await supabase
      .from("calendar_entries")
      .select("*")
      .gte("start_date", today)
      .lte("start_date", endDate + "T23:59:59")
      .order("start_date", { ascending: true });

    if (data) setEntries(data as CalendarEntry[]);
  }, [today]);

  useEffect(() => {
    fetchEntries();
    const interval = setInterval(fetchEntries, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [fetchEntries]);

  const groups = useMemo(() => {
    if (!today) return { today: [], tomorrow: [], week: [] };
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, "0")}-${String(tomorrow.getDate()).padStart(2, "0")}`;

    return {
      today: entries.filter((e) => (e.start_date?.slice(0, 10) || "") === today),
      tomorrow: entries.filter((e) => (e.start_date?.slice(0, 10) || "") === tomorrowStr),
      week: entries.filter((e) => {
        const d = e.start_date?.slice(0, 10) || "";
        return d > tomorrowStr;
      }),
    };
  }, [entries, today]);

  const totalCount = entries.length;
  const hasUrgent = groups.today.length > 0 || entries.some((e) => e.category === "casamento");

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className={cn(
          "relative rounded-lg p-2 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-700 transition-colors",
          open && "bg-neutral-100 text-neutral-700"
        )}
      >
        <Bell className="h-5 w-5" />
        {totalCount > 0 && (
          <span className={cn(
            "absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold text-white",
            hasUrgent ? "bg-red-500" : "bg-brand-600"
          )}>
            {totalCount > 99 ? "99+" : totalCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-2 z-40 w-80 sm:w-96 max-h-[70vh] overflow-y-auto rounded-xl bg-white shadow-2xl border border-neutral-200">
            <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-100">
              <h3 className="text-sm font-semibold text-neutral-900">Próximos eventos</h3>
              <button onClick={() => setOpen(false)} className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100">
                <X className="h-4 w-4" />
              </button>
            </div>

            {totalCount === 0 ? (
              <div className="px-4 py-8 text-center">
                <Calendar className="h-8 w-8 text-neutral-300 mx-auto mb-2" />
                <p className="text-sm text-neutral-500">Nenhum evento nos próximos 7 dias</p>
              </div>
            ) : (
              <div className="divide-y divide-neutral-50">
                {groups.today.length > 0 && (
                  <NotificationGroup label="Hoje" entries={groups.today} accent="text-red-600" />
                )}
                {groups.tomorrow.length > 0 && (
                  <NotificationGroup label="Amanhã" entries={groups.tomorrow} accent="text-amber-600" />
                )}
                {groups.week.length > 0 && (
                  <NotificationGroup label="Próximos dias" entries={groups.week} accent="text-neutral-500" />
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function NotificationGroup({ label, entries, accent }: { label: string; entries: CalendarEntry[]; accent: string }) {
  return (
    <div className="px-4 py-2">
      <p className={cn("text-xs font-semibold uppercase tracking-wide mb-1.5", accent)}>{label}</p>
      <div className="space-y-1">
        {entries.map((entry) => {
          const color = entry.color || CALENDAR_CATEGORY_COLORS[entry.category] || "#6b7280";
          const dateStr = entry.start_date?.slice(0, 10) || "";
          return (
            <div key={entry.id} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-neutral-50 transition-colors">
              <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-neutral-800 truncate">{entry.title}</p>
                <p className="text-[11px] text-neutral-400">
                  {!entry.all_day && entry.start_time ? `${entry.start_time} · ` : ""}
                  {formatRelativeDate(dateStr)}
                </p>
              </div>
              {entry.category === "casamento" && (
                <Heart className="h-3.5 w-3.5 text-brand-500 shrink-0" />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
