"use client";

import { useState, useEffect, useCallback } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { EventForm } from "@/components/calendar/event-form";
import { useCalendar } from "@/hooks/use-calendar";
import { useGoogleCalendar } from "@/hooks/use-google-calendar";
import { CALENDAR_CATEGORY_COLORS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight, Plus, Trash2, RefreshCw, Calendar as CalendarIcon } from "lucide-react";

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

interface MergedEntry {
  id: string;
  title: string;
  description: string | null;
  category: string;
  start_date: string;
  end_date: string | null;
  all_day: boolean;
  color: string | null;
  google_event_id?: string;
  synced?: boolean;
}

export default function AgendaPage() {
  const {
    entries: localEntries, calendarDays, monthLabel,
    currentMonth, prevMonth, nextMonth,
    addEntry, deleteEntry: deleteLocalEntry,
  } = useCalendar();

  const gcal = useGoogleCalendar();
  const [gcalEvents, setGcalEvents] = useState<MergedEntry[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedDay, setSelectedDay] = useState<{ date: string; day: number; entries: MergedEntry[] } | null>(null);

  const fetchGoogleEvents = useCallback(async () => {
    if (!gcal.status.connected) return;
    setSyncing(true);
    try {
      const { year, month } = currentMonth;
      const timeMin = new Date(year, month, 1).toISOString();
      const timeMax = new Date(year, month + 2, 0).toISOString();
      const events = await gcal.fetchEvents(timeMin, timeMax);
      setGcalEvents(events.map((e) => ({
        ...e,
        color: null,
      })));
    } finally {
      setSyncing(false);
    }
  }, [gcal, currentMonth]);

  useEffect(() => {
    if (gcal.status.connected) {
      fetchGoogleEvents();
    }
  }, [gcal.status.connected, currentMonth, fetchGoogleEvents]);

  const allEntries: MergedEntry[] = [
    ...localEntries.filter((e) => !gcalEvents.some((g) => g.google_event_id && g.title === e.title && g.start_date === e.start_date)),
    ...gcalEvents,
  ];

  const enrichedDays = calendarDays.map((day) => ({
    ...day,
    entries: allEntries.filter((e) => e.start_date.startsWith(day.date)) as MergedEntry[],
  }));

  async function handleAddEvent(data: Parameters<typeof addEntry>[0]) {
    const local = await addEntry(data);

    if (gcal.status.connected) {
      const result = await gcal.createEvent({
        title: data.title,
        description: data.description,
        category: data.category,
        start_date: data.start_date,
        end_date: data.end_date,
        all_day: data.all_day,
      });
      if (result?.google_event_id) {
        fetchGoogleEvents();
      }
    }

    return local;
  }

  async function handleDeleteEntry(entry: MergedEntry) {
    if (entry.google_event_id && gcal.status.connected) {
      await gcal.deleteEvent(entry.google_event_id);
      setGcalEvents((prev) => prev.filter((e) => e.google_event_id !== entry.google_event_id));
    }
    deleteLocalEntry(entry.id);
  }

  function handleDayClick(day: typeof enrichedDays[0]) {
    if (day.entries.length > 0) {
      setSelectedDay(day);
    } else {
      setSelectedDate(day.date);
      setShowForm(true);
    }
  }

  const totalEvents = allEntries.length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Agenda"
        description={`${totalEvents} evento${totalEvents !== 1 ? "s" : ""} registrado${totalEvents !== 1 ? "s" : ""}`}
        action={{ label: "+ Novo Evento", onClick: () => { setSelectedDate(""); setShowForm(true); } }}
      />

      {/* Google Calendar status */}
      <div className="flex items-center gap-3">
        {gcal.status.loading ? (
          <div className="text-xs text-neutral-400">Verificando Google Calendar...</div>
        ) : gcal.status.connected ? (
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-full bg-green-50 border border-green-200 px-3 py-1">
              <CalendarIcon className="h-3.5 w-3.5 text-green-600" />
              <span className="text-xs font-medium text-green-700">
                Google Calendar conectado
              </span>
              {gcal.status.email && (
                <span className="text-xs text-green-500">({gcal.status.email})</span>
              )}
            </div>
            <button
              onClick={fetchGoogleEvents}
              disabled={syncing}
              className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600"
              title="Sincronizar eventos"
            >
              <RefreshCw className={cn("h-4 w-4", syncing && "animate-spin")} />
            </button>
          </div>
        ) : (
          <button
            onClick={gcal.connect}
            className="flex items-center gap-1.5 rounded-full bg-neutral-50 border border-neutral-200 px-3 py-1 hover:bg-neutral-100 transition-colors"
          >
            <CalendarIcon className="h-3.5 w-3.5 text-neutral-500" />
            <span className="text-xs font-medium text-neutral-600">
              Conectar Google Calendar
            </span>
          </button>
        )}
      </div>

      {/* Calendar header */}
      <div className="flex items-center justify-between">
        <button
          onClick={prevMonth}
          className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-700"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h2 className="text-lg font-semibold text-neutral-900 capitalize">{monthLabel}</h2>
        <button
          onClick={nextMonth}
          className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-700"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Calendar grid */}
      <div className="rounded-xl border border-neutral-200 bg-white overflow-hidden">
        <div className="grid grid-cols-7 border-b border-neutral-200 bg-neutral-50">
          {WEEKDAYS.map((day) => (
            <div key={day} className="px-2 py-2.5 text-center text-xs font-medium text-neutral-500">
              {day}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {enrichedDays.map((day, i) => (
            <button
              key={day.date}
              onClick={() => handleDayClick(day)}
              className={cn(
                "relative min-h-[80px] border-b border-r border-neutral-100 p-1.5 text-left transition-colors hover:bg-brand-50/50",
                !day.isCurrentMonth && "bg-neutral-50/50",
                i % 7 === 6 && "border-r-0",
              )}
            >
              <span
                className={cn(
                  "inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium",
                  day.isCurrentMonth ? "text-neutral-900" : "text-neutral-400",
                )}
              >
                {day.day}
              </span>
              <div className="mt-0.5 space-y-0.5">
                {day.entries.slice(0, 3).map((entry) => (
                  <div
                    key={entry.id || entry.google_event_id}
                    className={cn(
                      "truncate rounded px-1 py-0.5 text-[10px] font-medium text-white",
                      entry.synced && "ring-1 ring-green-400/30"
                    )}
                    style={{ backgroundColor: entry.color || CALENDAR_CATEGORY_COLORS[entry.category] || "#6b7280" }}
                  >
                    {entry.title}
                  </div>
                ))}
                {day.entries.length > 3 && (
                  <p className="text-[10px] text-neutral-400 pl-1">
                    +{day.entries.length - 3} mais
                  </p>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Upcoming events list */}
      {allEntries.length > 0 && (
        <div className="rounded-xl border border-neutral-200 bg-white p-4">
          <h3 className="mb-3 text-sm font-semibold text-neutral-900">Próximos eventos</h3>
          <div className="divide-y divide-neutral-100">
            {allEntries
              .sort((a, b) => a.start_date.localeCompare(b.start_date))
              .slice(0, 10)
              .map((entry) => (
                <div key={entry.id || entry.google_event_id} className="flex items-center justify-between py-2.5">
                  <div className="flex items-center gap-3">
                    <div
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: entry.color || CALENDAR_CATEGORY_COLORS[entry.category] || "#6b7280" }}
                    />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-medium text-neutral-900">{entry.title}</p>
                        {entry.synced && (
                          <span title="Sincronizado com Google Calendar"><CalendarIcon className="h-3 w-3 text-green-500" /></span>
                        )}
                      </div>
                      <p className="text-xs text-neutral-500">
                        {new Date(entry.start_date + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" })}
                        {entry.description && ` - ${entry.description}`}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleDeleteEntry(entry)}
                    className="rounded-lg p-1.5 text-neutral-400 hover:bg-red-50 hover:text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Modal de novo evento */}
      <Modal
        open={showForm}
        onClose={() => setShowForm(false)}
        title="Novo evento"
        description={gcal.status.connected ? "O evento será sincronizado com o Google Calendar" : "Adicione um evento à sua agenda"}
      >
        <EventForm
          defaultDate={selectedDate}
          onCancel={() => setShowForm(false)}
          onSubmit={(data) => {
            handleAddEvent(data);
            setShowForm(false);
          }}
        />
      </Modal>

      {/* Modal de dia selecionado */}
      <Modal
        open={!!selectedDay}
        onClose={() => setSelectedDay(null)}
        title={selectedDay ? new Date(selectedDay.date + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }) : ""}
        description={`${selectedDay?.entries.length || 0} evento(s)`}
      >
        {selectedDay && (
          <div className="space-y-3">
            {selectedDay.entries.map((entry) => (
              <div key={entry.id || entry.google_event_id} className="flex items-start gap-3 rounded-lg border border-neutral-200 p-3">
                <div
                  className="mt-0.5 h-3 w-3 rounded-full shrink-0"
                  style={{ backgroundColor: entry.color || CALENDAR_CATEGORY_COLORS[entry.category] || "#6b7280" }}
                />
                <div className="flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-medium text-neutral-900">{entry.title}</p>
                    {entry.synced && (
                      <CalendarIcon className="h-3 w-3 text-green-500" />
                    )}
                  </div>
                  <p className="text-xs text-neutral-500 capitalize">{entry.category}</p>
                  {entry.description && (
                    <p className="mt-1 text-xs text-neutral-600">{entry.description}</p>
                  )}
                </div>
                <button
                  onClick={() => { handleDeleteEntry(entry); setSelectedDay(null); }}
                  className="rounded-lg p-1 text-neutral-400 hover:bg-red-50 hover:text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            <Button
              size="sm"
              onClick={() => { setSelectedDate(selectedDay.date); setSelectedDay(null); setShowForm(true); }}
            >
              <Plus className="mr-1 h-4 w-4" /> Adicionar evento neste dia
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
