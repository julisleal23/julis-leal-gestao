"use client";

import { useState } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ProposalForm } from "@/components/proposals/proposal-form";
import { useProposals } from "@/hooks/use-proposals";
import { PROPOSAL_STATUS_OPTIONS, PROPOSAL_STATUS_COLORS } from "@/lib/constants";
import { formatCurrency, formatDate, cn } from "@/lib/utils";
import {
  FileText, Send, CheckCircle, XCircle, Eye,
  MoreHorizontal, Trash2, Clock,
} from "lucide-react";
import type { Proposal, ProposalStatus } from "@/types/database";

function statusLabel(value: string) {
  return PROPOSAL_STATUS_OPTIONS.find((s) => s.value === value)?.label || value;
}

export default function PropostasPage() {
  const { proposals, addProposal, updateStatus, deleteProposal } = useProposals();
  const [showForm, setShowForm] = useState(false);
  const [menuOpen, setMenuOpen] = useState<string | null>(null);
  const [viewingProposal, setViewingProposal] = useState<Proposal | null>(null);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Propostas"
        description={`${proposals.length} proposta${proposals.length !== 1 ? "s" : ""} criada${proposals.length !== 1 ? "s" : ""}`}
        action={{ label: "+ Nova Proposta", onClick: () => setShowForm(true) }}
      />

      {proposals.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="Nenhuma proposta criada"
          description="Monte propostas personalizadas com pacotes, adicionais e condições de pagamento."
          action={{ label: "+ Nova Proposta", onClick: () => setShowForm(true) }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {proposals.map((proposal) => {
            const colors = PROPOSAL_STATUS_COLORS[proposal.status];
            return (
              <Card key={proposal.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className={cn("inline-flex rounded-md px-2 py-0.5 text-xs font-medium", colors.bg, colors.text)}>
                        {statusLabel(proposal.status)}
                      </span>
                      <p className="mt-2 text-lg font-bold text-neutral-900">
                        {formatCurrency(proposal.final_value)}
                      </p>
                      {proposal.discount > 0 && (
                        <p className="text-xs text-neutral-500">
                          <span className="line-through">{formatCurrency(proposal.total_value)}</span>
                          {" "}&minus; {formatCurrency(proposal.discount)} desconto
                        </p>
                      )}
                    </div>
                    <div className="relative">
                      <button
                        onClick={() => setMenuOpen(menuOpen === proposal.id ? null : proposal.id)}
                        className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                      {menuOpen === proposal.id && (
                        <>
                          <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(null)} />
                          <div className="absolute right-0 top-8 z-20 w-44 rounded-lg border border-neutral-200 bg-white py-1 shadow-lg">
                            {proposal.status === "rascunho" && (
                              <button
                                onClick={() => { setMenuOpen(null); updateStatus(proposal.id, "enviada"); }}
                                className="flex w-full items-center gap-2 px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-50"
                              >
                                <Send className="h-4 w-4" /> Marcar como enviada
                              </button>
                            )}
                            {(proposal.status === "enviada" || proposal.status === "visualizada") && (
                              <>
                                <button
                                  onClick={() => { setMenuOpen(null); updateStatus(proposal.id, "aprovada"); }}
                                  className="flex w-full items-center gap-2 px-3 py-2 text-sm text-emerald-700 hover:bg-emerald-50"
                                >
                                  <CheckCircle className="h-4 w-4" /> Aprovar
                                </button>
                                <button
                                  onClick={() => { setMenuOpen(null); updateStatus(proposal.id, "recusada"); }}
                                  className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                                >
                                  <XCircle className="h-4 w-4" /> Recusar
                                </button>
                              </>
                            )}
                            <button
                              onClick={() => { setMenuOpen(null); deleteProposal(proposal.id); }}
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
                    {proposal.valid_until && (
                      <div className="flex items-center gap-1.5">
                        <Clock className="h-3 w-3" />
                        Válida até {formatDate(proposal.valid_until)}
                      </div>
                    )}
                    {proposal.sent_at && (
                      <div className="flex items-center gap-1.5">
                        <Send className="h-3 w-3" />
                        Enviada em {formatDate(proposal.sent_at.slice(0, 10))}
                      </div>
                    )}
                  </div>

                  {proposal.notes && (
                    <p className="mt-2 text-xs text-neutral-600 line-clamp-2">{proposal.notes}</p>
                  )}

                  <p className="mt-2 text-[10px] text-neutral-400">
                    Criada em {formatDate(proposal.created_at.slice(0, 10))}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={showForm}
        onClose={() => setShowForm(false)}
        title="Nova proposta"
        description="Monte uma proposta comercial personalizada"
        size="lg"
      >
        <ProposalForm
          onCancel={() => setShowForm(false)}
          onSubmit={(data) => {
            addProposal(data);
            setShowForm(false);
          }}
        />
      </Modal>
    </div>
  );
}
