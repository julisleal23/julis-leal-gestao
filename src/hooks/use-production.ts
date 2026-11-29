"use client";

import { useState, useCallback } from "react";
import type { ProductionJob, ProductionStage } from "@/types/database";

function generateId(): string {
  return crypto.randomUUID();
}

function now(): string {
  return new Date().toISOString();
}

export interface CreateProductionData {
  wedding_id: string;
  stage?: ProductionStage;
  assigned_to?: string;
  deadline?: string;
  notes?: string;
}

export function useProduction() {
  const [jobs, setJobs] = useState<ProductionJob[]>([]);

  const addJob = useCallback((data: CreateProductionData) => {
    const job: ProductionJob = {
      id: generateId(),
      wedding_id: data.wedding_id,
      stage: data.stage || "aguardando",
      assigned_to: data.assigned_to || null,
      deadline: data.deadline || null,
      notes: data.notes || null,
      created_at: now(),
      updated_at: now(),
    };
    setJobs((prev) => [job, ...prev]);
    return job;
  }, []);

  const updateStage = useCallback((id: string, stage: ProductionStage) => {
    setJobs((prev) =>
      prev.map((job) =>
        job.id === id ? { ...job, stage, updated_at: now() } : job
      )
    );
  }, []);

  const updateJob = useCallback((id: string, data: Partial<ProductionJob>) => {
    setJobs((prev) =>
      prev.map((job) =>
        job.id === id ? { ...job, ...data, updated_at: now() } : job
      )
    );
  }, []);

  const deleteJob = useCallback((id: string) => {
    setJobs((prev) => prev.filter((job) => job.id !== id));
  }, []);

  return { jobs, addJob, updateStage, updateJob, deleteJob };
}
