"use client";

import { useState, useCallback } from "react";
import type { Proposal, ProposalStatus } from "@/types/database";

function generateId(): string {
  return crypto.randomUUID();
}

function now(): string {
  return new Date().toISOString();
}

export interface CreateProposalData {
  lead_id?: string;
  client_id?: string;
  wedding_id?: string;
  package_id?: string;
  total_value: number;
  discount?: number;
  valid_until?: string;
  notes?: string;
}

export function useProposals() {
  const [proposals, setProposals] = useState<Proposal[]>([]);

  const addProposal = useCallback((data: CreateProposalData) => {
    const discount = data.discount || 0;
    const proposal: Proposal = {
      id: generateId(),
      lead_id: data.lead_id || null,
      client_id: data.client_id || null,
      wedding_id: data.wedding_id || null,
      package_id: data.package_id || null,
      status: "rascunho",
      total_value: data.total_value,
      discount,
      final_value: data.total_value - discount,
      valid_until: data.valid_until || null,
      notes: data.notes || null,
      sent_at: null,
      created_at: now(),
      updated_at: now(),
    };
    setProposals((prev) => [proposal, ...prev]);
    return proposal;
  }, []);

  const updateProposal = useCallback((id: string, data: Partial<Proposal>) => {
    setProposals((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...data, updated_at: now() } : p))
    );
  }, []);

  const updateStatus = useCallback((id: string, status: ProposalStatus) => {
    setProposals((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              status,
              sent_at: status === "enviada" && !p.sent_at ? now() : p.sent_at,
              updated_at: now(),
            }
          : p
      )
    );
  }, []);

  const deleteProposal = useCallback((id: string) => {
    setProposals((prev) => prev.filter((p) => p.id !== id));
  }, []);

  return { proposals, addProposal, updateProposal, updateStatus, deleteProposal };
}
