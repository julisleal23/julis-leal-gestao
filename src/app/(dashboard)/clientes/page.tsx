"use client";

import { useState, useMemo } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { ClientForm } from "@/components/clients/client-form";
import { ClientTable } from "@/components/clients/client-table";
import { ResponseSuggestions } from "@/components/ai/response-suggestions";
import { useClients } from "@/hooks/use-clients";
import { UserCheck, Search } from "lucide-react";
import type { Client } from "@/types/database";

export default function ClientesPage() {
  const { clients, addClient, updateClient, deleteClient } = useClients();
  const [showForm, setShowForm] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [search, setSearch] = useState("");
  const [viewingClient, setViewingClient] = useState<Client | null>(null);

  const filteredClients = useMemo(() => {
    if (!search) return clients;
    const q = search.toLowerCase();
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q) ||
        c.phone?.includes(q) ||
        c.whatsapp?.includes(q) ||
        c.cpf?.includes(q) ||
        c.city?.toLowerCase().includes(q)
    );
  }, [clients, search]);

  function handleClientClick(client: Client) {
    setViewingClient(client);
  }

  function handleCloseForm() {
    setShowForm(false);
    setEditingClient(null);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Clientes"
        description={`${clients.length} cliente${clients.length !== 1 ? "s" : ""} cadastrado${clients.length !== 1 ? "s" : ""}`}
        action={{ label: "+ Novo Cliente", onClick: () => setShowForm(true) }}
      />

      {clients.length > 0 && (
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            placeholder="Buscar por nome, e-mail, CPF, telefone ou cidade..."
            className="w-full rounded-lg border border-neutral-300 bg-white py-2 pl-10 pr-4 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      )}

      {clients.length === 0 ? (
        <EmptyState
          icon={UserCheck}
          title="Nenhum cliente cadastrado"
          description="Clientes são criados automaticamente quando um lead é convertido, ou podem ser cadastrados manualmente."
          action={{ label: "+ Novo Cliente", onClick: () => setShowForm(true) }}
        />
      ) : (
        <ClientTable
          clients={filteredClients}
          onClientClick={handleClientClick}
          onDelete={deleteClient}
        />
      )}

      <Modal
        open={showForm}
        onClose={handleCloseForm}
        title={editingClient ? "Editar cliente" : "Novo cliente"}
        description={
          editingClient
            ? "Atualize as informações do cliente"
            : "Preencha as informações do novo cliente"
        }
        size="lg"
      >
        <ClientForm
          initialData={editingClient ?? undefined}
          onCancel={handleCloseForm}
          onSubmit={(data) => {
            if (editingClient) {
              updateClient(editingClient.id, data as Partial<Client>);
            } else {
              addClient(data);
            }
            handleCloseForm();
          }}
        />
      </Modal>

      {/* Modal de detalhes + assistente IA */}
      <Modal
        open={!!viewingClient}
        onClose={() => setViewingClient(null)}
        title={viewingClient?.name || "Cliente"}
        description={viewingClient?.city ? `${viewingClient.city}${viewingClient.state ? ` - ${viewingClient.state}` : ""}` : ""}
        size="lg"
      >
        {viewingClient && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 text-sm">
              {viewingClient.phone && (
                <div>
                  <span className="text-neutral-500">Telefone:</span>{" "}
                  <span className="font-medium">{viewingClient.phone}</span>
                </div>
              )}
              {viewingClient.whatsapp && (
                <div>
                  <span className="text-neutral-500">WhatsApp:</span>{" "}
                  <span className="font-medium">{viewingClient.whatsapp}</span>
                </div>
              )}
              {viewingClient.email && (
                <div>
                  <span className="text-neutral-500">Email:</span>{" "}
                  <span className="font-medium">{viewingClient.email}</span>
                </div>
              )}
              {viewingClient.instagram && (
                <div>
                  <span className="text-neutral-500">Instagram:</span>{" "}
                  <span className="font-medium">{viewingClient.instagram}</span>
                </div>
              )}
            </div>

            {viewingClient.notes && (
              <div className="text-sm">
                <span className="text-neutral-500">Observações:</span>
                <p className="mt-1 text-neutral-700">{viewingClient.notes}</p>
              </div>
            )}

            <div className="flex gap-2 border-t border-neutral-100 pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setEditingClient(viewingClient);
                  setShowForm(true);
                  setViewingClient(null);
                }}
              >
                Editar cliente
              </Button>
            </div>

            <div className="border-t border-neutral-100 pt-4">
              <ResponseSuggestions
                context={{
                  name: viewingClient.name,
                  notes: viewingClient.notes || undefined,
                }}
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
