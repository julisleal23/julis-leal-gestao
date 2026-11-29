"use client";

import { useState, useCallback, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Lead, LeadStatus } from "@/types/database";

export interface CreateLeadData {
  name: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  instagram?: string;
  wedding_date?: string;
  wedding_venue?: string;
  ceremony_time?: string;
  guest_count?: number;
  service_interest?: string;
  origin: string;
  estimated_value?: number;
  status?: LeadStatus;
  notes?: string;
}

export function useLeads() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  const supabase = createClient();

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("leads")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && data) {
      setLeads(data as Lead[]);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  const addLead = useCallback(async (data: CreateLeadData) => {
    const { data: lead, error } = await supabase
      .from("leads")
      .insert({
        name: data.name,
        phone: data.phone || null,
        whatsapp: data.whatsapp || null,
        email: data.email || null,
        instagram: data.instagram || null,
        wedding_date: data.wedding_date || null,
        wedding_venue: data.wedding_venue || null,
        ceremony_time: data.ceremony_time || null,
        guest_count: data.guest_count || null,
        service_interest: data.service_interest || null,
        origin: data.origin,
        estimated_value: data.estimated_value || null,
        status: data.status || "novo",
        notes: data.notes || null,
        tags: [],
      })
      .select()
      .single();

    if (!error && lead) {
      setLeads((prev) => [lead as Lead, ...prev]);
      return lead as Lead;
    }
    return null;
  }, [supabase]);

  const updateLead = useCallback(async (id: string, data: Partial<Lead>) => {
    const { error } = await supabase
      .from("leads")
      .update({ ...data, updated_at: new Date().toISOString() })
      .eq("id", id);

    if (!error) {
      setLeads((prev) =>
        prev.map((lead) =>
          lead.id === id ? { ...lead, ...data, updated_at: new Date().toISOString() } : lead
        )
      );
    }
  }, [supabase]);

  const updateLeadStatus = useCallback(async (id: string, status: LeadStatus) => {
    await updateLead(id, { status });
  }, [updateLead]);

  const deleteLead = useCallback(async (id: string) => {
    const { error } = await supabase.from("leads").delete().eq("id", id);
    if (!error) {
      setLeads((prev) => prev.filter((lead) => lead.id !== id));
    }
  }, [supabase]);

  return { leads, loading, addLead, updateLead, updateLeadStatus, deleteLead, refetch: fetchLeads };
}
