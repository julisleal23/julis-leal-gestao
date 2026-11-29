"use client";

import { useState, useCallback, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Proposal, ProposalStatus } from "@/types/database";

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
  const [loading, setLoading] = useState(true);

  const supabase = createClient();

  const fetchProposals = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("proposals")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && data) {
      setProposals(data as Proposal[]);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchProposals();
  }, [fetchProposals]);

  const addProposal = useCallback(async (data: CreateProposalData) => {
    const discount = data.discount || 0;
    const finalValue = data.total_value - discount;

    const { data: proposal, error } = await supabase
      .from("proposals")
      .insert({
        lead_id: data.lead_id || null,
        client_id: data.client_id || null,
        wedding_id: data.wedding_id || null,
        package_id: data.package_id || null,
        status: "rascunho",
        total_value: data.total_value,
        discount,
        final_value: finalValue,
        valid_until: data.valid_until || null,
        notes: data.notes || null,
      })
      .select()
      .single();

    if (!error && proposal) {
      setProposals((prev) => [proposal as Proposal, ...prev]);
      return proposal as Proposal;
    }
    return null;
  }, [supabase]);

  const updateProposal = useCallback(async (id: string, data: Partial<Proposal>) => {
    const { error } = await supabase
      .from("proposals")
      .update({ ...data, updated_at: new Date().toISOString() })
      .eq("id", id);

    if (!error) {
      setProposals((prev) =>
        prev.map((p) => (p.id === id ? { ...p, ...data, updated_at: new Date().toISOString() } : p))
      );
    }
  }, [supabase]);

  const updateStatus = useCallback(async (id: string, status: ProposalStatus) => {
    const updates: Partial<Proposal> = { status };
    if (status === "enviada") {
      updates.sent_at = new Date().toISOString();
    }

    const { error } = await supabase
      .from("proposals")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", id);

    if (!error) {
      setProposals((prev) =>
        prev.map((p) =>
          p.id === id
            ? { ...p, ...updates, updated_at: new Date().toISOString() }
            : p
        )
      );
    }
  }, [supabase]);

  const deleteProposal = useCallback(async (id: string) => {
    const { error } = await supabase.from("proposals").delete().eq("id", id);
    if (!error) {
      setProposals((prev) => prev.filter((p) => p.id !== id));
    }
  }, [supabase]);

  return { proposals, loading, addProposal, updateProposal, updateStatus, deleteProposal, refetch: fetchProposals };
}
