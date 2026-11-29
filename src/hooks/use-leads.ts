"use client";

import { useState, useCallback } from "react";
import type { Lead, LeadStatus, LeadOrigin, ServiceType } from "@/types/database";

function generateId(): string {
  return crypto.randomUUID();
}

function now(): string {
  return new Date().toISOString();
}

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
  service_interest?: ServiceType;
  origin: LeadOrigin;
  estimated_value?: number;
  status?: LeadStatus;
  notes?: string;
}

export function useLeads() {
  const [leads, setLeads] = useState<Lead[]>([]);

  const addLead = useCallback((data: CreateLeadData) => {
    const lead: Lead = {
      id: generateId(),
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
      assigned_to: null,
      status: data.status || "novo",
      notes: data.notes || null,
      tags: [],
      created_at: now(),
      updated_at: now(),
    };
    setLeads((prev) => [lead, ...prev]);
    return lead;
  }, []);

  const updateLead = useCallback((id: string, data: Partial<Lead>) => {
    setLeads((prev) =>
      prev.map((lead) =>
        lead.id === id
          ? { ...lead, ...data, updated_at: now() }
          : lead
      )
    );
  }, []);

  const updateLeadStatus = useCallback((id: string, status: LeadStatus) => {
    setLeads((prev) =>
      prev.map((lead) =>
        lead.id === id
          ? { ...lead, status, updated_at: now() }
          : lead
      )
    );
  }, []);

  const deleteLead = useCallback((id: string) => {
    setLeads((prev) => prev.filter((lead) => lead.id !== id));
  }, []);

  return { leads, addLead, updateLead, updateLeadStatus, deleteLead };
}
