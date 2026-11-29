"use client";

import { useState, useMemo } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { WeddingForm } from "@/components/weddings/wedding-form";
import { WeddingTable } from "@/components/weddings/wedding-table";
import { useWeddings } from "@/hooks/use-weddings";
import { useClients } from "@/hooks/use-clients";
import { Heart, Search } from "lucide-react";
import type { Wedding } from "@/types/database";

export default function CasamentosPage() {
  const { weddings, addWedding, updateWedding, deleteWedding } = useWeddings();
  const { clients } = useClients();
  const [showForm, setShowForm] = useState(false);
  const [editingWedding, setEditingWedding] = useState<Wedding | null>(null);
  const [search, setSearch] = useState("");

  const filteredWeddings = useMemo(() => {
    if (!search) return weddings;
    const q = search.toLowerCase();
    return weddings.filter(
      (w) =>
        w.ceremony_venue?.toLowerCase().includes(q) ||
        w.reception_venue?.toLowerCase().includes(q) ||
        w.date.includes(q) ||
        clients.find((c) => c.id === w.partner1_id)?.name.toLowerCase().includes(q) ||
        clients.find((c) => c.id === w.partner2_id)?.name.toLowerCase().includes(q)
    );
  }, [weddings, search, clients]);

  function handleWeddingClick(wedding: Wedding) {
    setEditingWedding(wedding);
    setShowForm(true);
  }

  function handleCloseForm() {
    setShowForm(false);
    setEditingWedding(null);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Casamentos"
        description={`${weddings.length} casamento${weddings.length !== 1 ? "s" : ""} cadastrado${weddings.length !== 1 ? "s" : ""}`}
        action={{ label: "+ Novo Casamento", onClick: () => setShowForm(true) }}
      />

      {weddings.length > 0 && (
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            placeholder="Buscar por noivos, local ou data..."
            className="w-full rounded-lg border border-neutral-300 bg-white py-2 pl-10 pr-4 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      )}

      {weddings.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="Nenhum casamento cadastrado"
          description="Cadastre casamentos com todos os detalhes: noivos, data, local, equipe e serviços contratados."
          action={{ label: "+ Novo Casamento", onClick: () => setShowForm(true) }}
        />
      ) : (
        <WeddingTable
          weddings={filteredWeddings}
          clients={clients}
          onWeddingClick={handleWeddingClick}
          onDelete={deleteWedding}
        />
      )}

      <Modal
        open={showForm}
        onClose={handleCloseForm}
        title={editingWedding ? "Editar casamento" : "Novo casamento"}
        description={
          editingWedding
            ? "Atualize as informações do casamento"
            : "Preencha as informações do novo casamento"
        }
        size="lg"
      >
        <WeddingForm
          clients={clients}
          initialData={editingWedding ?? undefined}
          onCancel={handleCloseForm}
          onSubmit={(data) => {
            if (editingWedding) {
              updateWedding(editingWedding.id, data as Partial<Wedding>);
            } else {
              addWedding(data);
            }
            handleCloseForm();
          }}
        />
      </Modal>
    </div>
  );
}
