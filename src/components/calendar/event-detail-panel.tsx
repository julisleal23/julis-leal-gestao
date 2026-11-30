"use client";

import { useState } from "react";
import type { CalendarEntry } from "@/types/database";
import { CALENDAR_CATEGORY_COLORS, EVENT_CATEGORY_OPTIONS, GOOGLE_COLOR_ID_MAP } from "@/lib/constants";
import { formatCurrency } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  X, MapPin, Clock, Users, ExternalLink, Calendar, Pencil,
  Trash2, Heart, FileSignature, DollarSign, Tag, Video,
  ChevronRight, AlertTriangle, Copy,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface WeddingDetails {
  id: string;
  date: string;
  ceremony_venue: string | null;
  reception_venue: string | null;
  partner1_name: string;
  partner2_name: string | null;
  contract_status: string | null;
  contract_value: number | null;
  paid_amount: number | null;
  package_name: string | null;
  team: string[];
  journey_step: string | null;
}

interface EventDetailPanelProps {
  entry: CalendarEntry | null;
  weddingDetails: WeddingDetails | null;
  onClose: () => void;
  onEdit: (entry: CalendarEntry) => void;
  onDelete: (entry: CalendarEntry) => void;
  onDuplicate: (entry: CalendarEntry) => void;
  onChangeCategory: (entry: CalendarEntry, category: string) => void;
}

export function EventDetailPanel({
  entry,
  weddingDetails,
  onClose,
  onEdit,
  onDelete,
  onDuplicate,
  onChangeCategory,
}: EventDetailPanelProps) {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);

  if (!entry) return null;

  const color = entry.color || CALENDAR_CATEGORY_COLORS[entry.category] || "#6b7280";
  const categoryLabel = EVENT_CATEGORY_OPTIONS.find((o) => o.value === entry.category)?.label || entry.category;
  const isPrimary = entry.google_calendar_origin === "primary";
  const dateStr = entry.start_date?.slice(0, 10) || "";

  const formatDisplayDate = (d: string) => {
    if (!d) return "";
    const date = new Date(d + "T12:00:00");
    return date.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  };

  const attendees = Array.isArray(entry.attendees) ? entry.attendees : [];

  return (
    <div className="fixed inset-y-0 right-0 z-40 w-full max-w-md bg-white shadow-2xl border-l border-neutral-200 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100" style={{ borderTopColor: color, borderTopWidth: 4 }}>
        <div className="flex-1 min-w-0">
          <h2 className="text-lg font-semibold text-neutral-900 truncate">{entry.title}</h2>
          <div className="flex items-center gap-2 mt-1">
            <span
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-white"
              style={{ backgroundColor: color }}
            >
              {categoryLabel}
            </span>
            {isPrimary && (
              <span className="text-[11px] text-neutral-400">Agenda principal</span>
            )}
            {entry.google_calendar_origin === "system" && (
              <span className="text-[11px] text-neutral-400">Julis Leal Gestão</span>
            )}
          </div>
        </div>
        <button onClick={onClose} className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600">
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
        {/* Date & Time */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm text-neutral-700">
            <Calendar className="h-4 w-4 text-neutral-400 shrink-0" />
            <span className="capitalize">{formatDisplayDate(dateStr)}</span>
          </div>
          {!entry.all_day && entry.start_time && (
            <div className="flex items-center gap-2 text-sm text-neutral-700">
              <Clock className="h-4 w-4 text-neutral-400 shrink-0" />
              <span>
                {entry.start_time}
                {entry.end_time && ` — ${entry.end_time}`}
              </span>
            </div>
          )}
          {entry.all_day && (
            <div className="flex items-center gap-2 text-sm text-neutral-500">
              <Clock className="h-4 w-4 text-neutral-400 shrink-0" />
              <span>Dia inteiro</span>
            </div>
          )}
        </div>

        {/* Location */}
        {entry.location && (
          <div className="flex items-start gap-2 text-sm text-neutral-700">
            <MapPin className="h-4 w-4 text-neutral-400 shrink-0 mt-0.5" />
            <div>
              <p>{entry.location}</p>
              <a
                href={`https://www.google.com/maps/search/${encodeURIComponent(entry.location)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-brand-600 hover:underline inline-flex items-center gap-0.5 mt-0.5"
              >
                Ver no Maps <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        )}

        {/* Description */}
        {entry.description && (
          <div className="text-sm text-neutral-600 whitespace-pre-wrap bg-neutral-50 rounded-lg px-3 py-2.5">
            {entry.description}
          </div>
        )}

        {/* Attendees */}
        {attendees.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium text-neutral-700">
              <Users className="h-4 w-4 text-neutral-400" />
              <span>Convidados ({attendees.length})</span>
            </div>
            <div className="space-y-1 ml-6">
              {attendees.slice(0, 10).map((a, i) => (
                <div key={i} className="flex items-center gap-2 text-xs text-neutral-600">
                  <span className={cn(
                    "h-1.5 w-1.5 rounded-full shrink-0",
                    a.responseStatus === "accepted" ? "bg-green-500" :
                    a.responseStatus === "declined" ? "bg-red-500" :
                    a.responseStatus === "tentative" ? "bg-yellow-500" : "bg-neutral-300"
                  )} />
                  <span>{a.name || a.email}</span>
                </div>
              ))}
              {attendees.length > 10 && (
                <span className="text-xs text-neutral-400">+{attendees.length - 10} mais</span>
              )}
            </div>
          </div>
        )}

        {/* Wedding details */}
        {weddingDetails && (
          <div className="rounded-lg border border-brand-100 bg-brand-50/50 p-3 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-brand-800">
              <Heart className="h-4 w-4" />
              Casamento vinculado
            </div>
            <div className="text-sm text-brand-700">
              {weddingDetails.partner1_name}
              {weddingDetails.partner2_name && ` & ${weddingDetails.partner2_name}`}
            </div>
            {weddingDetails.ceremony_venue && (
              <div className="flex items-center gap-1.5 text-xs text-brand-600">
                <MapPin className="h-3 w-3" />
                {weddingDetails.ceremony_venue}
              </div>
            )}
            {weddingDetails.package_name && (
              <div className="flex items-center gap-1.5 text-xs text-brand-600">
                <Tag className="h-3 w-3" />
                Pacote: {weddingDetails.package_name}
              </div>
            )}
            {weddingDetails.team.length > 0 && (
              <div className="flex items-center gap-1.5 text-xs text-brand-600">
                <Users className="h-3 w-3" />
                Equipe: {weddingDetails.team.join(", ")}
              </div>
            )}
            {weddingDetails.contract_status && (
              <div className="flex items-center gap-1.5 text-xs text-brand-600">
                <FileSignature className="h-3 w-3" />
                Contrato: {weddingDetails.contract_status}
              </div>
            )}
            {weddingDetails.contract_value != null && (
              <div className="flex items-center gap-1.5 text-xs text-brand-600">
                <DollarSign className="h-3 w-3" />
                {formatCurrency(Number(weddingDetails.paid_amount || 0))} / {formatCurrency(Number(weddingDetails.contract_value))}
                {Number(weddingDetails.contract_value) - Number(weddingDetails.paid_amount || 0) > 0 && (
                  <span className="text-amber-600 ml-1">
                    (falta {formatCurrency(Number(weddingDetails.contract_value) - Number(weddingDetails.paid_amount || 0))})
                  </span>
                )}
              </div>
            )}
            {weddingDetails.journey_step && (
              <div className="flex items-center gap-1.5 text-xs text-brand-600">
                <ChevronRight className="h-3 w-3" />
                Próxima etapa: {weddingDetails.journey_step}
              </div>
            )}
            <a
              href={`/casamentos`}
              className="inline-flex items-center gap-1 text-xs text-brand-700 font-medium hover:underline mt-1"
            >
              Ver casamento <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        )}

        {/* Google link */}
        {entry.google_html_link && (
          <a
            href={entry.google_html_link}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs text-neutral-500 hover:text-neutral-700"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Abrir no Google Calendar
          </a>
        )}

        {/* Category picker */}
        {showCategoryPicker && (
          <div className="rounded-lg border border-neutral-200 bg-white p-3 space-y-1">
            <p className="text-xs font-medium text-neutral-500 mb-2">Alterar tipo/cor</p>
            {EVENT_CATEGORY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => { onChangeCategory(entry, opt.value); setShowCategoryPicker(false); }}
                className={cn(
                  "flex items-center gap-2 w-full rounded-md px-2 py-1.5 text-sm text-left hover:bg-neutral-50",
                  entry.category === opt.value && "bg-neutral-100 font-medium"
                )}
              >
                <span
                  className="h-3 w-3 rounded-full shrink-0"
                  style={{ backgroundColor: CALENDAR_CATEGORY_COLORS[opt.value] || "#6b7280" }}
                />
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="border-t border-neutral-100 px-5 py-3 flex items-center gap-2 flex-wrap">
        <Button size="sm" onClick={() => onEdit(entry)}>
          <Pencil className="mr-1 h-3.5 w-3.5" /> Editar
        </Button>
        <Button size="sm" variant="outline" onClick={() => setShowCategoryPicker(!showCategoryPicker)}>
          <Tag className="mr-1 h-3.5 w-3.5" /> Tipo/Cor
        </Button>
        <Button size="sm" variant="outline" onClick={() => onDuplicate(entry)}>
          <Copy className="mr-1 h-3.5 w-3.5" /> Duplicar
        </Button>
        {!showDeleteConfirm ? (
          <Button size="sm" variant="outline" onClick={() => setShowDeleteConfirm(true)} className="text-red-600 hover:text-red-700 hover:bg-red-50 ml-auto">
            <Trash2 className="mr-1 h-3.5 w-3.5" /> Excluir
          </Button>
        ) : (
          <div className="flex items-center gap-2 ml-auto rounded-lg bg-red-50 border border-red-200 px-3 py-1.5">
            <AlertTriangle className="h-4 w-4 text-red-500" />
            <span className="text-xs text-red-700">
              {isPrimary ? "Excluir da agenda principal do Google?" : "Confirma exclusão?"}
            </span>
            <Button size="sm" variant="outline" onClick={() => { onDelete(entry); setShowDeleteConfirm(false); }} className="text-red-600 border-red-300 hover:bg-red-100 h-7 text-xs">
              Sim
            </Button>
            <Button size="sm" variant="outline" onClick={() => setShowDeleteConfirm(false)} className="h-7 text-xs">
              Não
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
