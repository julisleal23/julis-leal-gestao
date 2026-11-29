"use client";

import { useState, useCallback, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Wedding } from "@/types/database";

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
  const [loading, setLoading] = useState(true);

  const supabase = createClient();

  const fetchWeddings = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("weddings")
      .select("*")
      .order("date", { ascending: false });

    if (!error && data) {
      setWeddings(data as Wedding[]);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchWeddings();
  }, [fetchWeddings]);

  const addWedding = useCallback(async (data: CreateWeddingData) => {
    const { data: wedding, error } = await supabase
      .from("weddings")
      .insert({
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
      })
      .select()
      .single();

    if (!error && wedding) {
      setWeddings((prev) => [wedding as Wedding, ...prev]);
      return wedding as Wedding;
    }
    return null;
  }, [supabase]);

  const updateWedding = useCallback(async (id: string, data: Partial<Wedding>) => {
    const { error } = await supabase
      .from("weddings")
      .update({ ...data, updated_at: new Date().toISOString() })
      .eq("id", id);

    if (!error) {
      setWeddings((prev) =>
        prev.map((w) =>
          w.id === id ? { ...w, ...data, updated_at: new Date().toISOString() } : w
        )
      );
    }
  }, [supabase]);

  const deleteWedding = useCallback(async (id: string) => {
    const { error } = await supabase.from("weddings").delete().eq("id", id);
    if (!error) {
      setWeddings((prev) => prev.filter((w) => w.id !== id));
    }
  }, [supabase]);

  return { weddings, loading, addWedding, updateWedding, deleteWedding, refetch: fetchWeddings };
}
