"use client";

import { useState, useCallback } from "react";
import type { Wedding } from "@/types/database";

function generateId(): string {
  return crypto.randomUUID();
}

function now(): string {
  return new Date().toISOString();
}

export interface CreateWeddingData {
  partner1_id: string;
  partner2_id?: string;
  date: string;
  ceremony_time?: string;
  ceremony_venue?: string;
  ceremony_address?: string;
  reception_venue?: string;
  reception_address?: string;
  guest_count?: number;
  style?: string;
  wedding_planner?: string;
  notes?: string;
}

export function useWeddings() {
  const [weddings, setWeddings] = useState<Wedding[]>([]);

  const addWedding = useCallback((data: CreateWeddingData) => {
    const wedding: Wedding = {
      id: generateId(),
      partner1_id: data.partner1_id,
      partner2_id: data.partner2_id || null,
      date: data.date,
      ceremony_time: data.ceremony_time || null,
      ceremony_venue: data.ceremony_venue || null,
      ceremony_address: data.ceremony_address || null,
      reception_venue: data.reception_venue || null,
      reception_address: data.reception_address || null,
      guest_count: data.guest_count || null,
      style: data.style || null,
      wedding_planner: data.wedding_planner || null,
      notes: data.notes || null,
      created_at: now(),
      updated_at: now(),
    };
    setWeddings((prev) => [wedding, ...prev]);
    return wedding;
  }, []);

  const updateWedding = useCallback((id: string, data: Partial<Wedding>) => {
    setWeddings((prev) =>
      prev.map((w) =>
        w.id === id ? { ...w, ...data, updated_at: now() } : w
      )
    );
  }, []);

  const deleteWedding = useCallback((id: string) => {
    setWeddings((prev) => prev.filter((w) => w.id !== id));
  }, []);

  return { weddings, addWedding, updateWedding, deleteWedding };
}
