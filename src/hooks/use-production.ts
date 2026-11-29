"use client";

import { useState, useCallback, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import type { ProductionJob, ProductionStage } from "@/types/database";

export interface CreateProductionData {
  wedding_id: string;
  stage?: ProductionStage;
  assigned_to?: string;
  deadline?: string;
  notes?: string;
}

export function useProduction() {
  const [jobs, setJobs] = useState<ProductionJob[]>([]);
  const [loading, setLoading] = useState(true);

  const supabase = createClient();

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("production_jobs")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && data) {
      setJobs(data as ProductionJob[]);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  const addJob = useCallback(async (data: CreateProductionData) => {
    const { data: job, error } = await supabase
      .from("production_jobs")
      .insert({
        wedding_id: data.wedding_id,
        stage: data.stage || "aguardando",
        assigned_to: data.assigned_to || null,
        deadline: data.deadline || null,
        notes: data.notes || null,
      })
      .select()
      .single();

    if (!error && job) {
      setJobs((prev) => [job as ProductionJob, ...prev]);
      return job as ProductionJob;
    }
    return null;
  }, [supabase]);

  const updateStage = useCallback(async (id: string, stage: ProductionStage) => {
    const now = new Date().toISOString();
    const { error } = await supabase
      .from("production_jobs")
      .update({ stage, updated_at: now })
      .eq("id", id);

    if (!error) {
      setJobs((prev) =>
        prev.map((job) =>
          job.id === id ? { ...job, stage, updated_at: now } : job
        )
      );
    }
  }, [supabase]);

  const updateJob = useCallback(async (id: string, data: Partial<ProductionJob>) => {
    const { error } = await supabase
      .from("production_jobs")
      .update({ ...data, updated_at: new Date().toISOString() })
      .eq("id", id);

    if (!error) {
      setJobs((prev) =>
        prev.map((job) =>
          job.id === id ? { ...job, ...data, updated_at: new Date().toISOString() } : job
        )
      );
    }
  }, [supabase]);

  const deleteJob = useCallback(async (id: string) => {
    const { error } = await supabase.from("production_jobs").delete().eq("id", id);
    if (!error) {
      setJobs((prev) => prev.filter((job) => job.id !== id));
    }
  }, [supabase]);

  return { jobs, loading, addJob, updateStage, updateJob, deleteJob, refetch: fetchJobs };
}
