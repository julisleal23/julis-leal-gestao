"use client";

import { useState, useCallback } from "react";
import type { Client } from "@/types/database";
import type { Lead } from "@/types/database";

function generateId(): string {
  return crypto.randomUUID();
}

function now(): string {
  return new Date().toISOString();
}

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

  const addClient = useCallback((data: CreateClientData) => {
    const client: Client = {
      id: generateId(),
      lead_id: data.lead_id || null,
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
      created_at: now(),
      updated_at: now(),
    };
    setClients((prev) => [client, ...prev]);
    return client;
  }, []);

  const updateClient = useCallback((id: string, data: Partial<Client>) => {
    setClients((prev) =>
      prev.map((client) =>
        client.id === id
          ? { ...client, ...data, updated_at: now() }
          : client
      )
    );
  }, []);

  const deleteClient = useCallback((id: string) => {
    setClients((prev) => prev.filter((client) => client.id !== id));
  }, []);

  const convertFromLead = useCallback((lead: Lead) => {
    const client: Client = {
      id: generateId(),
      lead_id: lead.id,
      name: lead.name,
      cpf: null,
      rg: null,
      email: lead.email,
      phone: lead.phone,
      whatsapp: lead.whatsapp,
      instagram: lead.instagram,
      address: null,
      city: null,
      state: null,
      zip_code: null,
      notes: lead.notes,
      created_at: now(),
      updated_at: now(),
    };
    setClients((prev) => [client, ...prev]);
    return client;
  }, []);

  return { clients, addClient, updateClient, deleteClient, convertFromLead };
}
