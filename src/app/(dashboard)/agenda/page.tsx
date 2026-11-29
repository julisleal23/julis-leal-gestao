"use client";

import { useState } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { EventForm } from "@/components/calendar/event-form";
import { useCalendar } from "@/hooks/use-calendar";
import { CALENDAR_CATEGORY_COLORS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export default function AgendaPage() {
  const {
    entries, calendarDays, monthLabel,
    prevMonth, nextMonth,
    addEntry, deleteEntry,
  } = useCalendar();

  const [showForm, setShowForm] = useState(false);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedDay, setSelectedDay] = useState<typeof calendarDays[0] | null>(null);

  function handleDayClick(day: typeof calendarDays[0]) {
    if (day.entries.length > 0) {
      setSelectedDay(day);
    } else {
      setSelectedDate(day.date);
      setShowForm(true);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Agenda"
        description={`${entries.length} evento${entries.length !== 1 ? "s" : ""} registrado${entries.length !== 1 ? "s" : ""}`}
        action={{ label: "+ Novo Evento", onClick: () => { setSelectedDate(""); setShowForm(true); } }}
      />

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
          {calendarDays.map((day, i) => (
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
                    key={entry.id}
                    className="truncate rounded px-1 py-0.5 text-[10px] font-medium text-white"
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
      {entries.length > 0 && (
        <div className="rounded-xl border border-neutral-200 bg-white p-4">
          <h3 className="mb-3 text-sm font-semibold text-neutral-900">Próximos eventos</h3>
          <div className="divide-y divide-neutral-100">
            {entries
              .sort((a, b) => a.start_date.localeCompare(b.start_date))
              .slice(0, 10)
              .map((entry) => (
                <div key={entry.id} className="flex items-center justify-between py-2.5">
                  <div className="flex items-center gap-3">
                    <div
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: entry.color || CALENDAR_CATEGORY_COLORS[entry.category] || "#6b7280" }}
                    />
                    <div>
                      <p className="text-sm font-medium text-neutral-900">{entry.title}</p>
                      <p className="text-xs text-neutral-500">
                        {new Date(entry.start_date + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" })}
                        {entry.description && ` - ${entry.description}`}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => deleteEntry(entry.id)}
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
        description="Adicione um evento à sua agenda"
      >
        <EventForm
          defaultDate={selectedDate}
          onCancel={() => setShowForm(false)}
          onSubmit={(data) => {
            addEntry(data);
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
              <div key={entry.id} className="flex items-start gap-3 rounded-lg border border-neutral-200 p-3">
                <div
                  className="mt-0.5 h-3 w-3 rounded-full shrink-0"
                  style={{ backgroundColor: entry.color || CALENDAR_CATEGORY_COLORS[entry.category] || "#6b7280" }}
                />
                <div className="flex-1">
                  <p className="text-sm font-medium text-neutral-900">{entry.title}</p>
                  <p className="text-xs text-neutral-500 capitalize">{entry.category}</p>
                  {entry.description && (
                    <p className="mt-1 text-xs text-neutral-600">{entry.description}</p>
                  )}
                </div>
                <button
                  onClick={() => { deleteEntry(entry.id); setSelectedDay(null); }}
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
