"use client";

import { useState, useCallback, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Professional } from "@/types/database";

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
  const [loading, setLoading] = useState(true);

  const supabase = createClient();

  const fetchProfessionals = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("professionals")
      .select("*")
      .order("name", { ascending: true });

    if (!error && data) {
      setProfessionals(data as Professional[]);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchProfessionals();
  }, [fetchProfessionals]);

  const addProfessional = useCallback(async (data: CreateProfessionalData) => {
    const { data: prof, error } = await supabase
      .from("professionals")
      .insert({
        name: data.name,
        phone: data.phone || null,
        email: data.email || null,
        role: data.role,
        specialty: data.specialty || null,
        rate: data.rate || null,
        active: true,
        notes: data.notes || null,
      })
      .select()
      .single();

    if (!error && prof) {
      setProfessionals((prev) => [prof as Professional, ...prev]);
      return prof as Professional;
    }
    return null;
  }, [supabase]);

  const updateProfessional = useCallback(async (id: string, data: Partial<Professional>) => {
    const { error } = await supabase
      .from("professionals")
      .update({ ...data, updated_at: new Date().toISOString() })
      .eq("id", id);

    if (!error) {
      setProfessionals((prev) =>
        prev.map((p) =>
          p.id === id ? { ...p, ...data, updated_at: new Date().toISOString() } : p
        )
      );
    }
  }, [supabase]);

  const deleteProfessional = useCallback(async (id: string) => {
    const { error } = await supabase.from("professionals").delete().eq("id", id);
    if (!error) {
      setProfessionals((prev) => prev.filter((p) => p.id !== id));
    }
  }, [supabase]);

  return { professionals, loading, addProfessional, updateProfessional, deleteProfessional, refetch: fetchProfessionals };
}
