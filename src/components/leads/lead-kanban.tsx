"use client";

import { cn } from "@/lib/utils";
import { LEAD_STATUS_OPTIONS, LEAD_STATUS_COLORS } from "@/lib/constants";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { Lead, LeadStatus } from "@/types/database";
import { Calendar, DollarSign, MapPin } from "lucide-react";

interface LeadKanbanProps {
  leads: Lead[];
  onStatusChange: (id: string, status: LeadStatus) => void;
  onLeadClick: (lead: Lead) => void;
}

export function LeadKanban({ leads, onStatusChange, onLeadClick }: LeadKanbanProps) {
  const columns = LEAD_STATUS_OPTIONS.map((s) => ({
    ...s,
    leads: leads.filter((l) => l.status === s.value),
  }));

  return (
    <div className="flex gap-4 overflow-x-auto pb-4 -mx-6 px-6">
      {columns.map((column) => {
        const colors = LEAD_STATUS_COLORS[column.value] || { bg: "bg-neutral-50", text: "text-neutral-700" };
        return (
          <div
            key={column.value}
            className="flex w-72 shrink-0 flex-col rounded-xl bg-neutral-50 border border-neutral-200"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              const leadId = e.dataTransfer.getData("leadId");
              if (leadId) onStatusChange(leadId, column.value as LeadStatus);
            }}
          >
            <div className="flex items-center justify-between px-3 py-2.5 border-b border-neutral-200">
              <div className="flex items-center gap-2">
                <span className={cn("rounded-md px-2 py-0.5 text-xs font-medium", colors.bg, colors.text)}>
                  {column.label}
                </span>
              </div>
              <span className="text-xs font-medium text-neutral-400">
                {column.leads.length}
              </span>
            </div>

            <div className="flex-1 space-y-2 p-2 min-h-[120px]">
              {column.leads.map((lead) => (
                <div
                  key={lead.id}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("leadId", lead.id)}
                  onClick={() => onLeadClick(lead)}
                  className="cursor-pointer rounded-lg border border-neutral-200 bg-white p-3 shadow-sm hover:shadow-md hover:border-brand-200 transition-all"
                >
                  <p className="text-sm font-medium text-neutral-900 truncate">
                    {lead.name}
                  </p>
                  <div className="mt-2 space-y-1">
                    {lead.wedding_date && (
                      <div className="flex items-center gap-1.5 text-xs text-neutral-500">
                        <Calendar className="h-3 w-3" />
                        {formatDate(lead.wedding_date)}
                      </div>
                    )}
                    {lead.wedding_venue && (
                      <div className="flex items-center gap-1.5 text-xs text-neutral-500">
                        <MapPin className="h-3 w-3" />
                        <span className="truncate">{lead.wedding_venue}</span>
                      </div>
                    )}
                    {lead.estimated_value && (
                      <div className="flex items-center gap-1.5 text-xs text-neutral-500">
                        <DollarSign className="h-3 w-3" />
                        {formatCurrency(lead.estimated_value)}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
