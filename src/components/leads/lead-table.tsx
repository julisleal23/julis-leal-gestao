"use client";

import { cn } from "@/lib/utils";
import { formatCurrency, formatDate, formatPhone } from "@/lib/utils";
import {
  LEAD_STATUS_OPTIONS,
  LEAD_STATUS_COLORS,
  LEAD_ORIGIN_OPTIONS,
} from "@/lib/constants";
import type { Lead } from "@/types/database";
import { MoreHorizontal, Eye, Trash2, UserCheck } from "lucide-react";
import { useState } from "react";

interface LeadTableProps {
  leads: Lead[];
  onLeadClick: (lead: Lead) => void;
  onDelete: (id: string) => void;
  onConvertToClient?: (lead: Lead) => void;
}

function statusLabel(value: string) {
  return LEAD_STATUS_OPTIONS.find((s) => s.value === value)?.label || value;
}

function originLabel(value: string) {
  return LEAD_ORIGIN_OPTIONS.find((o) => o.value === value)?.label || value;
}

export function LeadTable({ leads, onLeadClick, onDelete, onConvertToClient }: LeadTableProps) {
  const [menuOpen, setMenuOpen] = useState<string | null>(null);

  if (leads.length === 0) return null;

  return (
    <div className="rounded-xl border border-neutral-200 bg-white overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-neutral-100 bg-neutral-50">
              <th className="px-4 py-3 text-left font-medium text-neutral-500">
                Nome
              </th>
              <th className="px-4 py-3 text-left font-medium text-neutral-500">
                Contato
              </th>
              <th className="px-4 py-3 text-left font-medium text-neutral-500">
                Casamento
              </th>
              <th className="px-4 py-3 text-left font-medium text-neutral-500">
                Origem
              </th>
              <th className="px-4 py-3 text-left font-medium text-neutral-500">
                Valor
              </th>
              <th className="px-4 py-3 text-left font-medium text-neutral-500">
                Status
              </th>
              <th className="px-4 py-3 text-right font-medium text-neutral-500">
                Ações
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {leads.map((lead) => {
              const colors = LEAD_STATUS_COLORS[lead.status] || {
                bg: "bg-neutral-50",
                text: "text-neutral-700",
              };
              return (
                <tr
                  key={lead.id}
                  className="hover:bg-neutral-50 transition-colors cursor-pointer"
                  onClick={() => onLeadClick(lead)}
                >
                  <td className="px-4 py-3">
                    <div>
                      <p className="font-medium text-neutral-900">
                        {lead.name}
                      </p>
                      {lead.email && (
                        <p className="text-xs text-neutral-500">{lead.email}</p>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-neutral-600">
                    {lead.whatsapp
                      ? formatPhone(lead.whatsapp)
                      : lead.phone
                        ? formatPhone(lead.phone)
                        : "—"}
                  </td>
                  <td className="px-4 py-3 text-neutral-600">
                    {lead.wedding_date ? formatDate(lead.wedding_date) : "—"}
                  </td>
                  <td className="px-4 py-3 text-neutral-600">
                    {originLabel(lead.origin)}
                  </td>
                  <td className="px-4 py-3 text-neutral-600">
                    {lead.estimated_value
                      ? formatCurrency(lead.estimated_value)
                      : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        "inline-flex rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset ring-transparent",
                        colors.bg,
                        colors.text
                      )}
                    >
                      {statusLabel(lead.status)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="relative inline-block">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setMenuOpen(menuOpen === lead.id ? null : lead.id);
                        }}
                        className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                      {menuOpen === lead.id && (
                        <>
                          <div
                            className="fixed inset-0 z-10"
                            onClick={(e) => {
                              e.stopPropagation();
                              setMenuOpen(null);
                            }}
                          />
                          <div className="absolute right-0 top-8 z-20 w-40 rounded-lg border border-neutral-200 bg-white py-1 shadow-lg">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setMenuOpen(null);
                                onLeadClick(lead);
                              }}
                              className="flex w-full items-center gap-2 px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-50"
                            >
                              <Eye className="h-4 w-4" />
                              Ver detalhes
                            </button>
                            {onConvertToClient && lead.status === "fechado" && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setMenuOpen(null);
                                  onConvertToClient(lead);
                                }}
                                className="flex w-full items-center gap-2 px-3 py-2 text-sm text-emerald-700 hover:bg-emerald-50"
                              >
                                <UserCheck className="h-4 w-4" />
                                Converter em cliente
                              </button>
                            )}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setMenuOpen(null);
                                onDelete(lead.id);
                              }}
                              className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-4 w-4" />
                              Excluir
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
