"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/classic/theme.css";
import "@fullcalendar/react/themes/classic/palette.css";
import FullCalendar from "@fullcalendar/react";
import classicThemePlugin from "@fullcalendar/react/themes/classic";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import interactionPlugin from "@fullcalendar/react/interaction";
import listPlugin from "@fullcalendar/react/list";
import ptBrLocale from "@fullcalendar/react/locales/pt-br";
import type {
  EventClickInfo, DateSelectInfo, EventDropInfo,
  EventDisplayInfo, EventResizeDoneInfo,
} from "@fullcalendar/react";

import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { EventForm } from "@/components/calendar/event-form";
import { EventDetailPanel } from "@/components/calendar/event-detail-panel";
import { useCalendar } from "@/hooks/use-calendar";
import { useGoogleCalendar } from "@/hooks/use-google-calendar";
import { CALENDAR_CATEGORY_COLORS, EVENT_CATEGORY_OPTIONS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { CalendarEntry } from "@/types/database";
import { createClient } from "@/lib/supabase/client";
import {
  Plus, RefreshCw, Calendar as CalendarIcon, Check, AlertTriangle,
  ChevronLeft, ChevronRight, Filter, List, LayoutGrid, Clock, Columns,
} from "lucide-react";

type ViewType = "dayGridMonth" | "timeGridWeek" | "timeGridDay" | "listWeek";

const VIEW_OPTIONS: { key: ViewType; label: string; icon: typeof LayoutGrid; shortcut: string }[] = [
  { key: "dayGridMonth", label: "Mês", icon: LayoutGrid, shortcut: "M" },
  { key: "timeGridWeek", label: "Semana", icon: Columns, shortcut: "S" },
  { key: "timeGridDay", label: "Dia", icon: Clock, shortcut: "D" },
  { key: "listWeek", label: "Lista", icon: List, shortcut: "L" },
];

export default function AgendaPage() {
  const {
    entries, calendarEvents, loading,
    addEntry, updateEntry, deleteEntry, refetch,
  } = useCalendar();

  const gcal = useGoogleCalendar();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const calendarRef = useRef<any>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editEntry, setEditEntry] = useState<CalendarEntry | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<CalendarEntry | null>(null);
  const [defaultDate, setDefaultDate] = useState("");
  const [defaultTime, setDefaultTime] = useState("");
  const [currentView, setCurrentView] = useState<ViewType>("dayGridMonth");
  const [filterCategory, setFilterCategory] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [weddingDetails, setWeddingDetails] = useState<Record<string, unknown> | null>(null);
  const [undoStack, setUndoStack] = useState<Array<{ action: string; data: Record<string, unknown> }>>([]);
  const [undoToast, setUndoToast] = useState<string | null>(null);

  // Auto-sync on mount
  const doSync = useCallback(async (full?: boolean) => {
    if (!gcal.status.connected || syncing) return;
    setSyncing(true);
    setSyncMessage(null);
    setSyncError(null);
    try {
      const result = await gcal.sync(full);
      if (result?.error) {
        setSyncError(result.error);
        setTimeout(() => setSyncError(null), 10000);
      } else if (result?.errors && result.errors.length > 0) {
        setSyncError(result.errors.join("; "));
        setTimeout(() => setSyncError(null), 10000);
      }
      if (result?.message) {
        setSyncMessage(result.message);
        setTimeout(() => setSyncMessage(null), 8000);
      }
      await refetch();
    } catch {
      setSyncError("Erro de conexão ao sincronizar");
      setTimeout(() => setSyncError(null), 10000);
    } finally {
      setSyncing(false);
    }
  }, [gcal, syncing, refetch]);

  useEffect(() => {
    if (gcal.status.connected && !gcal.status.loading) {
      doSync();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gcal.status.connected, gcal.status.loading]);

  // Periodic auto-sync every 5 minutes
  useEffect(() => {
    if (!gcal.status.connected) return;
    const interval = setInterval(() => {
      doSync();
    }, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [gcal.status.connected, doSync]);

  // Filter events
  const filteredEvents = useMemo(() => {
    if (!filterCategory) return calendarEvents;
    return calendarEvents.filter((e) => e.extendedProps.category === filterCategory);
  }, [calendarEvents, filterCategory]);

  // Keyboard shortcuts
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      const api = calendarRef.current?.getApi();
      if (!api) return;

      switch (e.key.toUpperCase()) {
        case "T":
          api.today();
          break;
        case "M":
          api.changeView("dayGridMonth");
          setCurrentView("dayGridMonth");
          break;
        case "S":
          api.changeView("timeGridWeek");
          setCurrentView("timeGridWeek");
          break;
        case "D":
          api.changeView("timeGridDay");
          setCurrentView("timeGridDay");
          break;
        case "L":
          api.changeView("listWeek");
          setCurrentView("listWeek");
          break;
        case "N":
          setDefaultDate("");
          setDefaultTime("");
          setEditEntry(null);
          setShowForm(true);
          break;
        case "/":
          e.preventDefault();
          setShowFilters(!showFilters);
          break;
        case "ARROWLEFT":
          api.prev();
          break;
        case "ARROWRIGHT":
          api.next();
          break;
        case "ESCAPE":
          setSelectedEntry(null);
          setShowForm(false);
          break;
        case "Z":
          if ((e.ctrlKey || e.metaKey) && undoStack.length > 0) {
            handleUndo();
          }
          break;
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [showFilters, undoStack]);

  // Fetch wedding details when selecting a wedding event
  const fetchWeddingDetails = useCallback(async (weddingId: string) => {
    const supabase = createClient();
    const { data: wedding } = await supabase
      .from("weddings")
      .select("*, partner1:clients!weddings_partner1_id_fkey(name), partner2:clients!weddings_partner2_id_fkey(name)")
      .eq("id", weddingId)
      .single();

    if (!wedding) { setWeddingDetails(null); return; }

    const { data: contracts } = await supabase
      .from("contracts")
      .select("id, status, total_value")
      .eq("wedding_id", weddingId)
      .limit(1);

    let paidAmount = 0;
    if (contracts && contracts.length > 0) {
      const { data: installments } = await supabase
        .from("installments")
        .select("paid_amount")
        .eq("contract_id", contracts[0].id)
        .eq("payment_status", "pago");
      paidAmount = (installments || []).reduce((sum, i) => sum + Number(i.paid_amount || 0), 0);
    }

    setWeddingDetails({
      id: wedding.id,
      date: wedding.date,
      ceremony_venue: wedding.ceremony_venue,
      reception_venue: wedding.reception_venue,
      partner1_name: (wedding.partner1 as { name: string })?.name || "?",
      partner2_name: (wedding.partner2 as { name: string })?.name || null,
      contract_status: contracts?.[0]?.status || null,
      contract_value: contracts?.[0]?.total_value || null,
      paid_amount: paidAmount,
      package_name: null,
      team: [],
      journey_step: null,
    });
  }, []);

  // Event click → open detail panel
  function handleEventClick(info: EventClickInfo) {
    const entry = info.event.extendedProps as CalendarEntry;
    setSelectedEntry(entry);
    if (entry.wedding_id) {
      fetchWeddingDetails(entry.wedding_id);
    } else {
      setWeddingDetails(null);
    }
  }

  // Date select → create event
  function handleDateSelect(info: DateSelectInfo) {
    const isAllDay = info.allDay;
    setDefaultDate(info.startStr.slice(0, 10));
    setDefaultTime(isAllDay ? "" : info.startStr.slice(11, 16));
    setEditEntry(null);
    setShowForm(true);
  }

  // Event drop (drag to new date/time)
  async function handleEventDrop(info: EventDropInfo) {
    const entry = info.event.extendedProps as CalendarEntry;
    const newStart = info.event.start;
    const newEnd = info.event.end;
    if (!newStart) return;

    const newDate = `${newStart.getFullYear()}-${String(newStart.getMonth() + 1).padStart(2, "0")}-${String(newStart.getDate()).padStart(2, "0")}`;
    const newStartTime = info.event.allDay ? null : `${String(newStart.getHours()).padStart(2, "0")}:${String(newStart.getMinutes()).padStart(2, "0")}`;
    const newEndDate = newEnd ? `${newEnd.getFullYear()}-${String(newEnd.getMonth() + 1).padStart(2, "0")}-${String(newEnd.getDate()).padStart(2, "0")}` : null;
    const newEndTime = (!info.event.allDay && newEnd) ? `${String(newEnd.getHours()).padStart(2, "0")}:${String(newEnd.getMinutes()).padStart(2, "0")}` : null;

    // Save old state for undo
    setUndoStack((prev) => [...prev.slice(-9), {
      action: "move",
      data: { id: entry.id, start_date: entry.start_date?.slice(0, 10), end_date: entry.end_date?.slice(0, 10), start_time: entry.start_time, end_time: entry.end_time, all_day: entry.all_day },
    }]);

    // Optimistic update local
    await updateEntry(entry.id, {
      start_date: newDate,
      end_date: newEndDate,
      start_time: newStartTime,
      end_time: newEndTime,
      all_day: info.event.allDay,
    });

    // Sync to Google
    if (entry.google_event_id && gcal.status.connected) {
      const result = await gcal.updateEvent({
        google_event_id: entry.google_event_id,
        local_id: entry.id,
        title: entry.title,
        description: entry.description || undefined,
        category: entry.category,
        start_date: newDate,
        end_date: newEndDate || undefined,
        start_time: newStartTime || undefined,
        end_time: newEndTime || undefined,
        all_day: info.event.allDay,
        location: entry.location || undefined,
      });

      if (result?.error) {
        info.revert();
        await refetch();
        setSyncError(`Erro ao mover: ${result.error}`);
        setTimeout(() => setSyncError(null), 5000);
        return;
      }
    }

    showUndoToast("Evento movido");
  }

  // Event resize
  async function handleEventResize(info: EventResizeDoneInfo) {
    const entry = info.event.extendedProps as CalendarEntry;
    const newEnd = info.event.end;
    if (!newEnd) return;

    const newEndDate = `${newEnd.getFullYear()}-${String(newEnd.getMonth() + 1).padStart(2, "0")}-${String(newEnd.getDate()).padStart(2, "0")}`;
    const newEndTime = !info.event.allDay ? `${String(newEnd.getHours()).padStart(2, "0")}:${String(newEnd.getMinutes()).padStart(2, "0")}` : null;

    setUndoStack((prev) => [...prev.slice(-9), {
      action: "resize",
      data: { id: entry.id, end_date: entry.end_date?.slice(0, 10), end_time: entry.end_time },
    }]);

    await updateEntry(entry.id, { end_date: newEndDate, end_time: newEndTime });

    if (entry.google_event_id && gcal.status.connected) {
      const startDate = entry.start_date?.slice(0, 10) || "";
      await gcal.updateEvent({
        google_event_id: entry.google_event_id,
        local_id: entry.id,
        title: entry.title,
        description: entry.description || undefined,
        category: entry.category,
        start_date: startDate,
        end_date: newEndDate,
        start_time: entry.start_time || undefined,
        end_time: newEndTime || undefined,
        all_day: entry.all_day,
        location: entry.location || undefined,
      });
    }

    showUndoToast("Duração alterada");
  }

  function showUndoToast(message: string) {
    setUndoToast(message);
    setTimeout(() => setUndoToast(null), 5000);
  }

  async function handleUndo() {
    const last = undoStack[undoStack.length - 1];
    if (!last) return;
    setUndoStack((prev) => prev.slice(0, -1));
    const d = last.data as Record<string, string | boolean | null>;
    await updateEntry(d.id as string, {
      start_date: d.start_date as string,
      end_date: (d.end_date as string) || null,
      start_time: (d.start_time as string) || null,
      end_time: (d.end_time as string) || null,
      all_day: (d.all_day as boolean) ?? true,
    });
    await refetch();
    setUndoToast(null);
  }

  // Add/Edit event
  async function handleSubmitEvent(data: Parameters<typeof addEntry>[0]) {
    if (editEntry) {
      await updateEntry(editEntry.id, {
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
      });

      if (editEntry.google_event_id && gcal.status.connected) {
        await gcal.updateEvent({
          google_event_id: editEntry.google_event_id,
          local_id: editEntry.id,
          title: data.title,
          description: data.description,
          category: data.category,
          start_date: data.start_date,
          end_date: data.end_date,
          start_time: data.start_time,
          end_time: data.end_time,
          all_day: data.all_day,
          location: data.location,
        });
      }
    } else {
      const local = await addEntry(data);
      if (gcal.status.connected && local) {
        await gcal.createEvent({
          title: data.title,
          description: data.description,
          category: data.category,
          start_date: data.start_date,
          end_date: data.end_date,
          start_time: data.start_time,
          end_time: data.end_time,
          all_day: data.all_day,
          location: data.location,
          local_id: local.id,
        });
        await refetch();
      }
    }

    setShowForm(false);
    setEditEntry(null);
    setSelectedEntry(null);
  }

  async function handleDeleteEntry(entry: CalendarEntry) {
    if (entry.google_event_id && gcal.status.connected) {
      await gcal.deleteEvent(entry.google_event_id, entry.id);
    }
    await deleteEntry(entry.id);
    setSelectedEntry(null);
  }

  function handleEditFromPanel(entry: CalendarEntry) {
    setEditEntry(entry);
    setSelectedEntry(null);
    setShowForm(true);
  }

  function handleDuplicate(entry: CalendarEntry) {
    setEditEntry(null);
    setDefaultDate(entry.start_date?.slice(0, 10) || "");
    setDefaultTime(entry.start_time || "");
    setShowForm(true);
  }

  async function handleChangeCategory(entry: CalendarEntry, category: string) {
    await updateEntry(entry.id, { category });
    if (entry.google_event_id && gcal.status.connected) {
      await gcal.updateEvent({
        google_event_id: entry.google_event_id,
        local_id: entry.id,
        title: entry.title,
        description: entry.description || undefined,
        category,
        start_date: entry.start_date?.slice(0, 10) || "",
        end_date: entry.end_date?.slice(0, 10) || undefined,
        start_time: entry.start_time || undefined,
        end_time: entry.end_time || undefined,
        all_day: entry.all_day,
        location: entry.location || undefined,
      });
    }
    setSelectedEntry({ ...entry, category });
  }

  function changeView(view: ViewType) {
    const api = calendarRef.current?.getApi();
    if (api) {
      api.changeView(view);
      setCurrentView(view);
    }
  }

  const totalEvents = entries.length;

  return (
    <div className="space-y-4">
      {/* Top bar */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">Agenda</h1>
          <p className="text-sm text-neutral-500 mt-0.5">{totalEvents} evento{totalEvents !== 1 ? "s" : ""}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {/* View switcher */}
          <div className="flex items-center rounded-lg border border-neutral-200 bg-white overflow-hidden">
            {VIEW_OPTIONS.map((v) => (
              <button
                key={v.key}
                onClick={() => changeView(v.key)}
                title={`${v.label} (${v.shortcut})`}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors",
                  currentView === v.key
                    ? "bg-brand-600 text-white"
                    : "text-neutral-600 hover:bg-neutral-50"
                )}
              >
                <v.icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{v.label}</span>
              </button>
            ))}
          </div>

          {/* Filter */}
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={cn(
              "flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
              filterCategory ? "border-brand-300 bg-brand-50 text-brand-700" : "border-neutral-200 text-neutral-600 hover:bg-neutral-50"
            )}
          >
            <Filter className="h-3.5 w-3.5" />
            Filtro
          </button>

          {/* Sync */}
          {gcal.status.connected && (
            <>
              <button
                onClick={() => doSync()}
                disabled={syncing}
                className="flex items-center gap-1.5 rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-50 transition-colors disabled:opacity-50"
              >
                <RefreshCw className={cn("h-3.5 w-3.5", syncing && "animate-spin")} />
                <span className="hidden sm:inline">{syncing ? "Sincronizando..." : "Sincronizar"}</span>
              </button>
              <button
                onClick={() => doSync(true)}
                disabled={syncing}
                className="flex items-center gap-1.5 rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-500 hover:bg-neutral-50 transition-colors disabled:opacity-50"
                title="Ressincroniza todos os eventos do Google (preenche dados faltantes)"
              >
                <RefreshCw className={cn("h-3.5 w-3.5", syncing && "animate-spin")} />
                <span className="hidden sm:inline">Ressincronizar tudo</span>
              </button>
            </>
          )}

          {/* New event */}
          <Button size="sm" onClick={() => { setDefaultDate(""); setDefaultTime(""); setEditEntry(null); setShowForm(true); }}>
            <Plus className="mr-1 h-4 w-4" /> <span className="hidden sm:inline">Novo evento</span>
          </Button>
        </div>
      </div>

      {/* Status messages */}
      <div className="flex items-center gap-2 flex-wrap">
        {!gcal.status.loading && !gcal.status.connected && (
          <button
            onClick={gcal.connect}
            className="flex items-center gap-1.5 rounded-full bg-neutral-50 border border-neutral-200 px-3 py-1 hover:bg-neutral-100 transition-colors"
          >
            <CalendarIcon className="h-3.5 w-3.5 text-neutral-500" />
            <span className="text-xs font-medium text-neutral-600">Conectar Google Calendar</span>
          </button>
        )}
        {gcal.status.connected && !syncing && (
          <div className="flex items-center gap-1.5 rounded-full bg-green-50 border border-green-200 px-3 py-1">
            <CalendarIcon className="h-3.5 w-3.5 text-green-600" />
            <span className="text-xs font-medium text-green-700">Google Calendar conectado</span>
          </div>
        )}
        {syncMessage && (
          <div className="flex items-center gap-1.5 rounded-full bg-green-50 border border-green-200 px-3 py-1">
            <Check className="h-3.5 w-3.5 text-green-600" />
            <span className="text-xs text-green-700">{syncMessage}</span>
          </div>
        )}
        {syncError && (
          <div className="flex items-center gap-1.5 rounded-lg bg-red-50 border border-red-200 px-3 py-1.5">
            <AlertTriangle className="h-3.5 w-3.5 text-red-600 shrink-0" />
            <span className="text-xs text-red-700">{syncError}</span>
          </div>
        )}
      </div>

      {/* Category filter chips */}
      {showFilters && (
        <div className="flex items-center gap-2 flex-wrap p-3 rounded-lg bg-neutral-50 border border-neutral-200">
          <button
            onClick={() => setFilterCategory(null)}
            className={cn(
              "rounded-full px-3 py-1 text-xs font-medium transition-colors",
              !filterCategory ? "bg-neutral-800 text-white" : "bg-white text-neutral-600 border border-neutral-200 hover:bg-neutral-100"
            )}
          >
            Todos
          </button>
          {EVENT_CATEGORY_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setFilterCategory(filterCategory === opt.value ? null : opt.value)}
              className={cn(
                "flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors",
                filterCategory === opt.value
                  ? "text-white"
                  : "bg-white text-neutral-600 border border-neutral-200 hover:bg-neutral-100"
              )}
              style={filterCategory === opt.value ? { backgroundColor: CALENDAR_CATEGORY_COLORS[opt.value] } : undefined}
            >
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: CALENDAR_CATEGORY_COLORS[opt.value] }} />
              {opt.label}
            </button>
          ))}
        </div>
      )}

      {/* Legend bar */}
      <div className="flex items-center gap-3 flex-wrap text-[11px]">
        {EVENT_CATEGORY_OPTIONS.map((opt) => (
          <div key={opt.value} className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: CALENDAR_CATEGORY_COLORS[opt.value] }} />
            <span className="text-neutral-500">{opt.label}</span>
          </div>
        ))}
      </div>

      {/* FullCalendar */}
      <div className="rounded-xl border border-neutral-200 bg-white overflow-hidden fc-custom">
        <FullCalendar
          ref={calendarRef}
          plugins={[classicThemePlugin, dayGridPlugin, timeGridPlugin, interactionPlugin, listPlugin]}
          initialView="dayGridMonth"
          locale={ptBrLocale}
          timeZone="local"
          headerToolbar={{
            left: "prev,next today",
            center: "title",
            right: "",
          }}
          events={filteredEvents}
          editable={true}
          selectable={true}
          selectMirror={true}
          dayMaxEvents={3}
          nowIndicator={true}
          slotMinTime="06:00:00"
          slotMaxTime="23:00:00"
          slotDuration="00:30:00"
          height="auto"
          eventClick={handleEventClick}
          select={handleDateSelect}
          eventDrop={handleEventDrop}
          eventResize={handleEventResize}
          eventContent={renderEventContent}
          eventDidMount={(info) => {
            const entry = info.event.extendedProps as CalendarEntry;
            const bg = entry.color || CALENDAR_CATEGORY_COLORS[entry.category] || "#6b7280";
            info.el.style.setProperty("background-color", bg, "important");
            info.el.style.setProperty("border-color", bg, "important");
            info.el.style.setProperty("color", "#ffffff", "important");
          }}
          firstDay={0}
        />
      </div>

      {/* Undo toast */}
      {undoToast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 rounded-lg bg-neutral-800 text-white px-4 py-2.5 shadow-lg">
          <span className="text-sm">{undoToast}</span>
          <button
            onClick={handleUndo}
            className="text-sm font-medium text-brand-300 hover:text-brand-200"
          >
            Desfazer
          </button>
        </div>
      )}

      {/* Event detail panel */}
      {selectedEntry && (
        <EventDetailPanel
          entry={selectedEntry}
          weddingDetails={weddingDetails as never}
          onClose={() => setSelectedEntry(null)}
          onEdit={handleEditFromPanel}
          onDelete={handleDeleteEntry}
          onDuplicate={handleDuplicate}
          onChangeCategory={handleChangeCategory}
        />
      )}

      {/* Modal de evento */}
      <Modal
        open={showForm}
        onClose={() => { setShowForm(false); setEditEntry(null); }}
        title={editEntry ? "Editar evento" : "Novo evento"}
        description={editEntry ? "Alterações serão sincronizadas com o Google" : (gcal.status.connected ? "O evento será sincronizado com o Google Calendar" : "Adicione um evento à sua agenda")}
      >
        <EventForm
          defaultDate={defaultDate}
          defaultTime={defaultTime}
          editEntry={editEntry}
          onCancel={() => { setShowForm(false); setEditEntry(null); }}
          onSubmit={(data) => handleSubmitEvent(data)}
        />
      </Modal>
    </div>
  );
}

function renderEventContent(eventInfo: EventDisplayInfo) {
  const entry = eventInfo.event.extendedProps as CalendarEntry;
  const hasGoogle = !!entry.google_event_id;
  const isCasamento = entry.category === "casamento";

  return (
    <div className="flex items-center gap-1 overflow-hidden px-1 py-0.5 w-full">
      {!eventInfo.event.allDay && eventInfo.timeText && (
        <span className="text-[10px] opacity-80 shrink-0">{eventInfo.timeText}</span>
      )}
      <span className={cn("truncate text-[11px] font-medium", isCasamento && "font-bold")}>
        {isCasamento && "💍 "}
        {eventInfo.event.title}
      </span>
      {hasGoogle && (
        <CalendarIcon className="h-2.5 w-2.5 opacity-60 shrink-0 ml-auto" />
      )}
    </div>
  );
}
