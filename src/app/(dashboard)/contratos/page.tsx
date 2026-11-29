"use client";

import { useState } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ContractEditor } from "@/components/contracts/contract-editor";
import { useContracts } from "@/hooks/use-contracts";
import { useClients } from "@/hooks/use-clients";
import { useWeddings } from "@/hooks/use-weddings";
import { CONTRACT_STATUS_OPTIONS, CONTRACT_STATUS_COLORS } from "@/lib/constants";
import { formatCurrency, formatDate, cn } from "@/lib/utils";
import {
  FileSignature, Send, CheckCircle, MoreHorizontal, Trash2,
  Eye, FileText, Download,
} from "lucide-react";
import type { Contract, ContractStatus } from "@/types/database";

function statusLabel(value: string) {
  return CONTRACT_STATUS_OPTIONS.find((s) => s.value === value)?.label || value;
}

export default function ContratosPage() {
  const { contracts, templates, addContract, updateStatus, deleteContract } = useContracts();
  const { clients } = useClients();
  const { weddings } = useWeddings();
  const [showEditor, setShowEditor] = useState(false);
  const [viewingContract, setViewingContract] = useState<Contract | null>(null);
  const [menuOpen, setMenuOpen] = useState<string | null>(null);
  const [selectedClientId, setSelectedClientId] = useState("");
  const [selectedWeddingId, setSelectedWeddingId] = useState("");

  return (
    <div className="space-y-5">
      <PageHeader
        title="Contratos"
        description={`${contracts.length} contrato${contracts.length !== 1 ? "s" : ""} gerado${contracts.length !== 1 ? "s" : ""}`}
        action={{ label: "+ Novo Contrato", onClick: () => setShowEditor(true) }}
      />

      {contracts.length === 0 ? (
        <EmptyState
          icon={FileSignature}
          title="Nenhum contrato gerado"
          description="Gere contratos automaticamente preenchendo as variáveis do template. O sistema substitui os campos e gera o documento final."
          action={{ label: "+ Novo Contrato", onClick: () => setShowEditor(true) }}
        />
      ) : (
        <div className="space-y-3">
          {contracts.map((contract) => {
            const colors = CONTRACT_STATUS_COLORS[contract.status];
            return (
              <Card key={contract.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50">
                        <FileSignature className="h-5 w-5 text-brand-600" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-neutral-900">
                            Contrato #{contract.id.slice(0, 8)}
                          </p>
                          <span className={cn("rounded-md px-2 py-0.5 text-xs font-medium", colors.bg, colors.text)}>
                            {statusLabel(contract.status)}
                          </span>
                          <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-xs text-neutral-500">
                            v{contract.version}
                          </span>
                        </div>
                        <p className="text-sm text-neutral-500">
                          {formatCurrency(contract.total_value)} &middot; Criado em {formatDate(contract.created_at.slice(0, 10))}
                          {contract.signed_at && (
                            <> &middot; Assinado em {formatDate(contract.signed_at.slice(0, 10))}</>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setViewingContract(contract)}
                        className="rounded-lg p-2 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600"
                        title="Ver contrato"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <div className="relative">
                        <button
                          onClick={() => setMenuOpen(menuOpen === contract.id ? null : contract.id)}
                          className="rounded-lg p-2 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </button>
                        {menuOpen === contract.id && (
                          <>
                            <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(null)} />
                            <div className="absolute right-0 top-10 z-20 w-48 rounded-lg border border-neutral-200 bg-white py-1 shadow-lg">
                              {contract.status === "rascunho" && (
                                <button
                                  onClick={() => { setMenuOpen(null); updateStatus(contract.id, "enviado"); }}
                                  className="flex w-full items-center gap-2 px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-50"
                                >
                                  <Send className="h-4 w-4" /> Marcar como enviado
                                </button>
                              )}
                              {contract.status === "enviado" && (
                                <button
                                  onClick={() => { setMenuOpen(null); updateStatus(contract.id, "assinado"); }}
                                  className="flex w-full items-center gap-2 px-3 py-2 text-sm text-emerald-700 hover:bg-emerald-50"
                                >
                                  <CheckCircle className="h-4 w-4" /> Marcar como assinado
                                </button>
                              )}
                              <button
                                onClick={() => { setMenuOpen(null); deleteContract(contract.id); }}
                                className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                              >
                                <Trash2 className="h-4 w-4" /> Excluir
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Editor de contrato com template */}
      <Modal
        open={showEditor}
        onClose={() => { setShowEditor(false); setSelectedClientId(""); setSelectedWeddingId(""); }}
        title="Gerar contrato"
        description={`Template: ${templates[0]?.name || "Padrão"}`}
        size="xl"
      >
        <div className="mb-4 space-y-3 border-b border-neutral-100 pb-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-neutral-700">Cliente *</label>
            <select
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Selecione um cliente</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-neutral-700">Casamento</label>
            <select
              value={selectedWeddingId}
              onChange={(e) => setSelectedWeddingId(e.target.value)}
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Selecione um casamento (opcional)</option>
              {weddings.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.ceremony_venue || "Casamento"} — {w.date ? formatDate(w.date) : "Sem data"}
                </option>
              ))}
            </select>
          </div>
        </div>
        {templates[0] && (
          <ContractEditor
            template={templates[0]}
            onCancel={() => { setShowEditor(false); setSelectedClientId(""); setSelectedWeddingId(""); }}
            onGenerate={(content, totalValue) => {
              if (!selectedClientId || !selectedWeddingId) return;
              addContract({
                client_id: selectedClientId,
                wedding_id: selectedWeddingId,
                template_id: templates[0].id,
                content,
                total_value: totalValue,
              });
              setShowEditor(false);
              setSelectedClientId("");
              setSelectedWeddingId("");
            }}
          />
        )}
      </Modal>

      {/* Visualização do contrato */}
      <Modal
        open={!!viewingContract}
        onClose={() => setViewingContract(null)}
        title={`Contrato #${viewingContract?.id.slice(0, 8) || ""}`}
        description={viewingContract ? `${statusLabel(viewingContract.status)} - ${formatCurrency(viewingContract.total_value)}` : ""}
        size="xl"
      >
        {viewingContract && (
          <div className="space-y-4">
            <div className="rounded-lg border border-neutral-200 bg-white p-6 text-sm text-neutral-800 whitespace-pre-wrap font-mono leading-relaxed max-h-[50vh] overflow-y-auto">
              {viewingContract.content}
            </div>
            <div className="flex justify-end">
              <Button variant="outline" onClick={() => setViewingContract(null)}>
                Fechar
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
