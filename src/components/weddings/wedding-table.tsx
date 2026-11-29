"use client";

import { formatDate } from "@/lib/utils";
import type { Wedding, Client } from "@/types/database";
import { MoreHorizontal, Eye, Trash2 } from "lucide-react";
import { useState } from "react";

interface WeddingTableProps {
  weddings: Wedding[];
  clients: Client[];
  onWeddingClick: (wedding: Wedding) => void;
  onDelete: (id: string) => void;
}

export function WeddingTable({ weddings, clients, onWeddingClick, onDelete }: WeddingTableProps) {
  const [menuOpen, setMenuOpen] = useState<string | null>(null);

  function clientName(id: string | null) {
    if (!id) return "—";
    return clients.find((c) => c.id === id)?.name || "—";
  }

  if (weddings.length === 0) return null;

  return (
    <div className="rounded-xl border border-neutral-200 bg-white overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-neutral-100 bg-neutral-50">
              <th className="px-4 py-3 text-left font-medium text-neutral-500">Noivos</th>
              <th className="px-4 py-3 text-left font-medium text-neutral-500">Data</th>
              <th className="px-4 py-3 text-left font-medium text-neutral-500">Cerimônia</th>
              <th className="px-4 py-3 text-left font-medium text-neutral-500">Recepção</th>
              <th className="px-4 py-3 text-left font-medium text-neutral-500">Convidados</th>
              <th className="px-4 py-3 text-right font-medium text-neutral-500">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {weddings.map((wedding) => {
              const p1 = clientName(wedding.partner1_id);
              const p2 = clientName(wedding.partner2_id);
              const names = p2 !== "—" ? `${p1} & ${p2}` : p1;
              return (
                <tr
                  key={wedding.id}
                  className="hover:bg-neutral-50 transition-colors cursor-pointer"
                  onClick={() => onWeddingClick(wedding)}
                >
                  <td className="px-4 py-3 font-medium text-neutral-900">{names}</td>
                  <td className="px-4 py-3 text-neutral-600">{formatDate(wedding.date)}</td>
                  <td className="px-4 py-3 text-neutral-600">{wedding.ceremony_venue || "—"}</td>
                  <td className="px-4 py-3 text-neutral-600">{wedding.reception_venue || "—"}</td>
                  <td className="px-4 py-3 text-neutral-600">{wedding.guest_count || "—"}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="relative inline-block">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setMenuOpen(menuOpen === wedding.id ? null : wedding.id);
                        }}
                        className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                      {menuOpen === wedding.id && (
                        <>
                          <div
                            className="fixed inset-0 z-10"
                            onClick={(e) => { e.stopPropagation(); setMenuOpen(null); }}
                          />
                          <div className="absolute right-0 top-8 z-20 w-40 rounded-lg border border-neutral-200 bg-white py-1 shadow-lg">
                            <button
                              onClick={(e) => { e.stopPropagation(); setMenuOpen(null); onWeddingClick(wedding); }}
                              className="flex w-full items-center gap-2 px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-50"
                            >
                              <Eye className="h-4 w-4" /> Ver detalhes
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); setMenuOpen(null); onDelete(wedding.id); }}
                              className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-4 w-4" /> Excluir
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
