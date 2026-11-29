"use client";

import { useState, useMemo } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { Badge } from "@/components/ui/badge";
import { ProfessionalForm } from "@/components/team/professional-form";
import { useTeam } from "@/hooks/use-team";
import { formatCurrency, formatPhone } from "@/lib/utils";
import { Briefcase, Search, MoreHorizontal, Eye, Trash2 } from "lucide-react";
import type { Professional } from "@/types/database";

export default function EquipePage() {
  const { professionals, addProfessional, updateProfessional, deleteProfessional } = useTeam();
  const [showForm, setShowForm] = useState(false);
  const [editingProf, setEditingProf] = useState<Professional | null>(null);
  const [search, setSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (!search) return professionals;
    const q = search.toLowerCase();
    return professionals.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q) ||
        p.specialty?.toLowerCase().includes(q)
    );
  }, [professionals, search]);

  function handleCloseForm() {
    setShowForm(false);
    setEditingProf(null);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Equipe"
        description={`${professionals.length} profissional${professionals.length !== 1 ? "is" : ""} cadastrado${professionals.length !== 1 ? "s" : ""}`}
        action={{ label: "+ Novo Profissional", onClick: () => setShowForm(true) }}
      />

      {professionals.length > 0 && (
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            placeholder="Buscar por nome, função ou especialidade..."
            className="w-full rounded-lg border border-neutral-300 bg-white py-2 pl-10 pr-4 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      )}

      {professionals.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="Nenhum profissional cadastrado"
          description="Cadastre fotógrafos, videomakers, assistentes e fornecedores para organizar a equipe."
          action={{ label: "+ Novo Profissional", onClick: () => setShowForm(true) }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((prof) => (
            <div
              key={prof.id}
              className="rounded-xl border border-neutral-200 bg-white p-4 hover:shadow-md transition-shadow cursor-pointer"
              onClick={() => { setEditingProf(prof); setShowForm(true); }}
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-medium text-neutral-900">{prof.name}</p>
                  <Badge variant="info">{prof.role}</Badge>
                </div>
                <div className="relative">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuOpen(menuOpen === prof.id ? null : prof.id);
                    }}
                    className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </button>
                  {menuOpen === prof.id && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={(e) => { e.stopPropagation(); setMenuOpen(null); }} />
                      <div className="absolute right-0 top-8 z-20 w-36 rounded-lg border border-neutral-200 bg-white py-1 shadow-lg">
                        <button
                          onClick={(e) => { e.stopPropagation(); setMenuOpen(null); setEditingProf(prof); setShowForm(true); }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-50"
                        >
                          <Eye className="h-4 w-4" /> Editar
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); setMenuOpen(null); deleteProfessional(prof.id); }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" /> Excluir
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
              <div className="mt-3 space-y-1 text-xs text-neutral-500">
                {prof.specialty && <p>{prof.specialty}</p>}
                {prof.phone && <p>{formatPhone(prof.phone)}</p>}
                {prof.email && <p>{prof.email}</p>}
                {prof.rate && <p className="font-medium text-neutral-700">{formatCurrency(prof.rate)} / evento</p>}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={showForm}
        onClose={handleCloseForm}
        title={editingProf ? "Editar profissional" : "Novo profissional"}
        description={editingProf ? "Atualize as informações" : "Cadastre um novo membro da equipe"}
      >
        <ProfessionalForm
          initialData={editingProf ?? undefined}
          onCancel={handleCloseForm}
          onSubmit={(data) => {
            if (editingProf) {
              updateProfessional(editingProf.id, data as Partial<Professional>);
            } else {
              addProfessional(data);
            }
            handleCloseForm();
          }}
        />
      </Modal>
    </div>
  );
}
