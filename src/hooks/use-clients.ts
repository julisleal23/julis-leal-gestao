"use client";

import { useState, useCallback, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Client, Lead } from "@/types/database";

export interface CreateClientData {
  name: string;
  cpf?: string;
  rg?: string;
  email?: string;
  phone?: string;
  whatsapp?: string;
  instagram?: string;
  address?: string;
  city?: string;
  state?: string;
  zip_code?: string;
  notes?: string;
  lead_id?: string;
}

export function useClients() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);

  const supabase = createClient();

  const fetchClients = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("clients")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && data) {
      setClients(data as Client[]);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchClients();
  }, [fetchClients]);

  const addClient = useCallback(async (data: CreateClientData) => {
    const { data: client, error } = await supabase
      .from("clients")
      .insert({
        name: data.name,
        cpf: data.cpf || null,
        rg: data.rg || null,
        email: data.email || null,
        phone: data.phone || null,
        whatsapp: data.whatsapp || null,
        instagram: data.instagram || null,
        address: data.address || null,
        city: data.city || null,
        state: data.state || null,
        zip_code: data.zip_code || null,
        notes: data.notes || null,
        lead_id: data.lead_id || null,
      })
      .select()
      .single();

    if (!error && client) {
      setClients((prev) => [client as Client, ...prev]);
      return client as Client;
    }
    return null;
  }, [supabase]);

  const updateClient = useCallback(async (id: string, data: Partial<Client>) => {
    const { error } = await supabase
      .from("clients")
      .update({ ...data, updated_at: new Date().toISOString() })
      .eq("id", id);

    if (!error) {
      setClients((prev) =>
        prev.map((client) =>
          client.id === id ? { ...client, ...data, updated_at: new Date().toISOString() } : client
        )
      );
    }
  }, [supabase]);

  const deleteClient = useCallback(async (id: string) => {
    const { error } = await supabase.from("clients").delete().eq("id", id);
    if (!error) {
      setClients((prev) => prev.filter((client) => client.id !== id));
    }
  }, [supabase]);

  const convertFromLead = useCallback(async (lead: Lead) => {
    const client = await addClient({
      name: lead.name,
      email: lead.email || undefined,
      phone: lead.phone || undefined,
      whatsapp: lead.whatsapp || undefined,
      instagram: lead.instagram || undefined,
      notes: lead.notes || undefined,
      lead_id: lead.id,
    });
    return client;
  }, [addClient]);

  return { clients, loading, addClient, updateClient, deleteClient, convertFromLead, refetch: fetchClients };
}
