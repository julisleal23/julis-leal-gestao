"use client";

import { formatPhone } from "@/lib/utils";
import type { Client } from "@/types/database";
import { MoreHorizontal, Eye, Trash2 } from "lucide-react";
import { useState } from "react";

interface ClientTableProps {
  clients: Client[];
  onClientClick: (client: Client) => void;
  onDelete: (id: string) => void;
}

export function ClientTable({ clients, onClientClick, onDelete }: ClientTableProps) {
  const [menuOpen, setMenuOpen] = useState<string | null>(null);

  if (clients.length === 0) return null;

  return (
    <div className="rounded-xl border border-neutral-200 bg-white overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-neutral-100 bg-neutral-50">
              <th className="px-4 py-3 text-left font-medium text-neutral-500">Nome</th>
              <th className="px-4 py-3 text-left font-medium text-neutral-500">Contato</th>
              <th className="px-4 py-3 text-left font-medium text-neutral-500">E-mail</th>
              <th className="px-4 py-3 text-left font-medium text-neutral-500">Cidade</th>
              <th className="px-4 py-3 text-left font-medium text-neutral-500">Instagram</th>
              <th className="px-4 py-3 text-right font-medium text-neutral-500">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {clients.map((client) => (
              <tr
                key={client.id}
                className="hover:bg-neutral-50 transition-colors cursor-pointer"
                onClick={() => onClientClick(client)}
              >
                <td className="px-4 py-3">
                  <p className="font-medium text-neutral-900">{client.name}</p>
                  {client.cpf && (
                    <p className="text-xs text-neutral-500">{client.cpf}</p>
                  )}
                </td>
                <td className="px-4 py-3 text-neutral-600">
                  {client.whatsapp
                    ? formatPhone(client.whatsapp)
                    : client.phone
                      ? formatPhone(client.phone)
                      : "—"}
                </td>
                <td className="px-4 py-3 text-neutral-600">
                  {client.email || "—"}
                </td>
                <td className="px-4 py-3 text-neutral-600">
                  {client.city
                    ? `${client.city}${client.state ? ` / ${client.state}` : ""}`
                    : "—"}
                </td>
                <td className="px-4 py-3 text-neutral-600">
                  {client.instagram || "—"}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="relative inline-block">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuOpen(menuOpen === client.id ? null : client.id);
                      }}
                      className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </button>
                    {menuOpen === client.id && (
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
                              onClientClick(client);
                            }}
                            className="flex w-full items-center gap-2 px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-50"
                          >
                            <Eye className="h-4 w-4" />
                            Ver detalhes
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setMenuOpen(null);
                              onDelete(client.id);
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
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
