import { type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface StatCardProps {
  title: string;
  value: string;
  description?: string;
  icon: LucideIcon;
  trend?: { value: number; label: string };
  color?: "brand" | "emerald" | "amber" | "red" | "sky";
}

const colorMap = {
  brand: {
    bg: "bg-brand-50",
    icon: "text-brand-600",
  },
  emerald: {
    bg: "bg-emerald-50",
    icon: "text-emerald-600",
  },
  amber: {
    bg: "bg-amber-50",
    icon: "text-amber-600",
  },
  red: {
    bg: "bg-red-50",
    icon: "text-red-600",
  },
  sky: {
    bg: "bg-sky-50",
    icon: "text-sky-600",
  },
};

export function StatCard({
  title,
  value,
  description,
  icon: Icon,
  trend,
  color = "brand",
}: StatCardProps) {
  const colors = colorMap[color];

  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-sm font-medium text-neutral-500">{title}</p>
          <p className="text-2xl font-bold text-neutral-900">{value}</p>
        </div>
        <div className={cn("rounded-lg p-2.5", colors.bg)}>
          <Icon className={cn("h-5 w-5", colors.icon)} />
        </div>
      </div>
      {(description || trend) && (
        <div className="mt-3 flex items-center gap-2">
          {trend && (
            <span
              className={cn(
                "text-sm font-medium",
                trend.value >= 0 ? "text-emerald-600" : "text-red-600"
              )}
            >
              {trend.value >= 0 ? "+" : ""}
              {trend.value}%
            </span>
          )}
          {description && (
            <span className="text-sm text-neutral-500">{description}</span>
          )}
        </div>
      )}
    </div>
  );
}
