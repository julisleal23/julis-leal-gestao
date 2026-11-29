"use client";

import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { useProduction } from "@/hooks/use-production";
import { PRODUCTION_STAGE_OPTIONS, PRODUCTION_STAGE_COLORS } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { Camera, Calendar, User } from "lucide-react";
import type { ProductionStage } from "@/types/database";

export default function ProducaoPage() {
  const { jobs, updateStage } = useProduction();

  const columns = PRODUCTION_STAGE_OPTIONS.map((s) => ({
    ...s,
    jobs: jobs.filter((j) => j.stage === s.value),
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Produção"
        description={`${jobs.length} produção${jobs.length !== 1 ? "ões" : ""} em andamento`}
      />

      {jobs.length === 0 ? (
        <EmptyState
          icon={Camera}
          title="Nenhuma produção em andamento"
          description="Quando um casamento é realizado, a produção fotográfica e audiovisual é registrada aqui para acompanhamento de cada etapa."
        />
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4 -mx-6 px-6">
          {columns.map((column) => {
            const colors = PRODUCTION_STAGE_COLORS[column.value] || { bg: "bg-neutral-50", text: "text-neutral-700" };
            return (
              <div
                key={column.value}
                className="flex w-64 shrink-0 flex-col rounded-xl bg-neutral-50 border border-neutral-200"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  const jobId = e.dataTransfer.getData("jobId");
                  if (jobId) updateStage(jobId, column.value as ProductionStage);
                }}
              >
                <div className="flex items-center justify-between px-3 py-2.5 border-b border-neutral-200">
                  <span className={cn("rounded-md px-2 py-0.5 text-xs font-medium", colors.bg, colors.text)}>
                    {column.label}
                  </span>
                  <span className="text-xs font-medium text-neutral-400">{column.jobs.length}</span>
                </div>
                <div className="flex-1 space-y-2 p-2 min-h-[100px]">
                  {column.jobs.map((job) => (
                    <div
                      key={job.id}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData("jobId", job.id)}
                      className="cursor-pointer rounded-lg border border-neutral-200 bg-white p-3 shadow-sm hover:shadow-md hover:border-brand-200 transition-all"
                    >
                      <p className="text-sm font-medium text-neutral-900 truncate">
                        Casamento #{job.wedding_id.slice(0, 8)}
                      </p>
                      <div className="mt-2 space-y-1">
                        {job.deadline && (
                          <div className="flex items-center gap-1.5 text-xs text-neutral-500">
                            <Calendar className="h-3 w-3" />
                            {formatDate(job.deadline)}
                          </div>
                        )}
                        {job.assigned_to && (
                          <div className="flex items-center gap-1.5 text-xs text-neutral-500">
                            <User className="h-3 w-3" />
                            <span className="truncate">{job.assigned_to}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
