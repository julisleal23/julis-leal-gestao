"use client";

import { useState, useMemo } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Tabs } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { LeadForm } from "@/components/leads/lead-form";
import { LeadTable } from "@/components/leads/lead-table";
import { LeadKanban } from "@/components/leads/lead-kanban";
import { ResponseSuggestions } from "@/components/ai/response-suggestions";
import { useLeads } from "@/hooks/use-leads";
import { useClients } from "@/hooks/use-clients";
import {
  LEAD_STATUS_OPTIONS,
  LEAD_ORIGIN_OPTIONS,
  SERVICE_TYPE_OPTIONS,
} from "@/lib/constants";
import { formatDate, formatCurrency } from "@/lib/utils";
import { Users, Search, Filter } from "lucide-react";
import type { Lead } from "@/types/database";

export default function LeadsPage() {
  const { leads, addLead, updateLead, updateLeadStatus, deleteLead } = useLeads();
  const { convertFromLead } = useClients();
  const [showForm, setShowForm] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [view, setView] = useState<"lista" | "kanban">("lista");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [originFilter, setOriginFilter] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [viewingLead, setViewingLead] = useState<Lead | null>(null);

  const filteredLeads = useMemo(() => {
    return leads.filter((lead) => {
      const matchesSearch =
        !search ||
        lead.name.toLowerCase().includes(search.toLowerCase()) ||
        lead.email?.toLowerCase().includes(search.toLowerCase()) ||
        lead.phone?.includes(search) ||
        lead.whatsapp?.includes(search) ||
        lead.wedding_venue?.toLowerCase().includes(search.toLowerCase());

      const matchesStatus = !statusFilter || lead.status === statusFilter;
      const matchesOrigin = !originFilter || lead.origin === originFilter;

      return matchesSearch && matchesStatus && matchesOrigin;
    });
  }, [leads, search, statusFilter, originFilter]);

  function handleLeadClick(lead: Lead) {
    setViewingLead(lead);
  }

  function handleCloseForm() {
    setShowForm(false);
    setEditingLead(null);
  }

  const activeFilters = [statusFilter, originFilter].filter(Boolean).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Leads"
        description={`${leads.length} lead${leads.length !== 1 ? "s" : ""} cadastrado${leads.length !== 1 ? "s" : ""}`}
        action={{ label: "+ Novo Lead", onClick: () => setShowForm(true) }}
      >
        <Tabs
          tabs={[
            { id: "lista", label: "Lista" },
            { id: "kanban", label: "Funil" },
          ]}
          activeTab={view}
          onChange={(id) => setView(id as "lista" | "kanban")}
        />
      </PageHeader>

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            placeholder="Buscar por nome, e-mail, telefone ou local..."
            className="w-full rounded-lg border border-neutral-300 bg-white py-2 pl-10 pr-4 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
            activeFilters > 0
              ? "border-brand-300 bg-brand-50 text-brand-700"
              : "border-neutral-300 text-neutral-600 hover:bg-neutral-50"
          }`}
        >
          <Filter className="h-4 w-4" />
          Filtros
          {activeFilters > 0 && (
            <span className="rounded-full bg-brand-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
              {activeFilters}
            </span>
          )}
        </button>
      </div>

      {showFilters && (
        <div className="flex flex-wrap gap-3 rounded-lg border border-neutral-200 bg-white p-4">
          <div className="w-48">
            <Select
              id="status-filter"
              options={[...LEAD_STATUS_OPTIONS]}
              placeholder="Todos os status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            />
          </div>
          <div className="w-48">
            <Select
              id="origin-filter"
              options={[...LEAD_ORIGIN_OPTIONS]}
              placeholder="Todas as origens"
              value={originFilter}
              onChange={(e) => setOriginFilter(e.target.value)}
            />
          </div>
          {activeFilters > 0 && (
            <button
              onClick={() => {
                setStatusFilter("");
                setOriginFilter("");
              }}
              className="self-center text-sm text-brand-600 hover:text-brand-700 font-medium"
            >
              Limpar filtros
            </button>
          )}
        </div>
      )}

      {/* Content */}
      {leads.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Nenhum lead cadastrado"
          description="Comece adicionando seu primeiro lead para acompanhar o funil comercial."
          action={{
            label: "+ Novo Lead",
            onClick: () => setShowForm(true),
          }}
        />
      ) : view === "lista" ? (
        <LeadTable
          leads={filteredLeads}
          onLeadClick={handleLeadClick}
          onDelete={deleteLead}
          onConvertToClient={(lead) => {
            convertFromLead(lead);
            alert(`${lead.name} foi convertido(a) em cliente com sucesso!`);
          }}
        />
      ) : (
        <LeadKanban
          leads={filteredLeads}
          onStatusChange={updateLeadStatus}
          onLeadClick={handleLeadClick}
        />
      )}

      {/* Modal de formulário */}
      <Modal
        open={showForm}
        onClose={handleCloseForm}
        title={editingLead ? "Editar lead" : "Novo lead"}
        description={
          editingLead
            ? "Atualize as informações do lead"
            : "Preencha as informações do novo lead"
        }
        size="lg"
      >
        <LeadForm
          initialData={editingLead ?? undefined}
          onCancel={handleCloseForm}
          onSubmit={(data) => {
            if (editingLead) {
              updateLead(editingLead.id, data as Partial<Lead>);
            } else {
              addLead(data);
            }
            handleCloseForm();
          }}
        />
      </Modal>

      {/* Modal de detalhes + assistente IA */}
      <Modal
        open={!!viewingLead}
        onClose={() => setViewingLead(null)}
        title={viewingLead?.name || "Lead"}
        description={
          viewingLead
            ? `${LEAD_STATUS_OPTIONS.find((s) => s.value === viewingLead.status)?.label || viewingLead.status} · ${LEAD_ORIGIN_OPTIONS.find((o) => o.value === viewingLead.origin)?.label || viewingLead.origin}`
            : ""
        }
        size="lg"
      >
        {viewingLead && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 text-sm">
              {viewingLead.phone && (
                <div>
                  <span className="text-neutral-500">Telefone:</span>{" "}
                  <span className="font-medium">{viewingLead.phone}</span>
                </div>
              )}
              {viewingLead.whatsapp && (
                <div>
                  <span className="text-neutral-500">WhatsApp:</span>{" "}
                  <span className="font-medium">{viewingLead.whatsapp}</span>
                </div>
              )}
              {viewingLead.email && (
                <div>
                  <span className="text-neutral-500">Email:</span>{" "}
                  <span className="font-medium">{viewingLead.email}</span>
                </div>
              )}
              {viewingLead.service_interest && (
                <div>
                  <span className="text-neutral-500">Interesse:</span>{" "}
                  <span className="font-medium">
                    {SERVICE_TYPE_OPTIONS.find((s) => s.value === viewingLead.service_interest)?.label || viewingLead.service_interest}
                  </span>
                </div>
              )}
              {viewingLead.wedding_date && (
                <div>
                  <span className="text-neutral-500">Data do evento:</span>{" "}
                  <span className="font-medium">{formatDate(viewingLead.wedding_date)}</span>
                </div>
              )}
              {viewingLead.estimated_value && (
                <div>
                  <span className="text-neutral-500">Valor estimado:</span>{" "}
                  <span className="font-medium">{formatCurrency(viewingLead.estimated_value)}</span>
                </div>
              )}
            </div>

            {viewingLead.notes && (
              <div className="text-sm">
                <span className="text-neutral-500">Observações:</span>
                <p className="mt-1 text-neutral-700">{viewingLead.notes}</p>
              </div>
            )}

            <div className="flex gap-2 border-t border-neutral-100 pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setEditingLead(viewingLead);
                  setShowForm(true);
                  setViewingLead(null);
                }}
              >
                Editar lead
              </Button>
            </div>

            <div className="border-t border-neutral-100 pt-4">
              <ResponseSuggestions
                context={{
                  name: viewingLead.name,
                  status: LEAD_STATUS_OPTIONS.find((s) => s.value === viewingLead.status)?.label,
                  eventType: SERVICE_TYPE_OPTIONS.find((s) => s.value === viewingLead.service_interest)?.label,
                  eventDate: viewingLead.wedding_date || undefined,
                  venue: viewingLead.wedding_venue || undefined,
                  estimatedValue: viewingLead.estimated_value || undefined,
                  notes: viewingLead.notes || undefined,
                  origin: LEAD_ORIGIN_OPTIONS.find((o) => o.value === viewingLead.origin)?.label,
                }}
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
