"use client";

import { useState, useCallback } from "react";
import type { Professional } from "@/types/database";

function generateId(): string {
  return crypto.randomUUID();
}

function now(): string {
  return new Date().toISOString();
}

export interface CreateProfessionalData {
  name: string;
  phone?: string;
  email?: string;
  role: string;
  specialty?: string;
  rate?: number;
  notes?: string;
}

export function useTeam() {
  const [professionals, setProfessionals] = useState<Professional[]>([]);

  const addProfessional = useCallback((data: CreateProfessionalData) => {
    const prof: Professional = {
      id: generateId(),
      name: data.name,
      phone: data.phone || null,
      email: data.email || null,
      role: data.role,
      specialty: data.specialty || null,
      rate: data.rate || null,
      active: true,
      notes: data.notes || null,
      created_at: now(),
      updated_at: now(),
    };
    setProfessionals((prev) => [prof, ...prev]);
    return prof;
  }, []);

  const updateProfessional = useCallback((id: string, data: Partial<Professional>) => {
    setProfessionals((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, ...data, updated_at: now() } : p
      )
    );
  }, []);

  const deleteProfessional = useCallback((id: string) => {
    setProfessionals((prev) => prev.filter((p) => p.id !== id));
  }, []);

  return { professionals, addProfessional, updateProfessional, deleteProfessional };
}
