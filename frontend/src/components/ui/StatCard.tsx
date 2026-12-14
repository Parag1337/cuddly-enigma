import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "../../utils/cn";

type StatTone = "accent" | "success" | "violet" | "blue" | "warning";

const iconTones: Record<StatTone, string> = {
  accent: "bg-accent-soft text-accent",
  success: "bg-success-soft text-success",
  violet: "bg-violet-soft text-violet",
  blue: "bg-blue-soft text-blue",
  warning: "bg-warning-soft text-warning",
};

interface StatCardProps {
  label: string;
  value: ReactNode;
  caption?: ReactNode;
  icon: LucideIcon;
  tone?: StatTone;
  footer?: ReactNode;
  className?: string;
  valueClassName?: string;
}

export function StatCard({
  label,
  value,
  caption,
  icon: Icon,
  tone = "accent",
  footer,
  className,
  valueClassName,
}: StatCardProps) {
  return (
    <div className={cn("panel relative p-4 sm:p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="micro-label pt-0.5">{label}</p>
        <span
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
            iconTones[tone],
          )}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>
      <div
        className={cn(
          "mt-3 font-display text-[24px] font-semibold leading-none tracking-[-0.03em] text-ink",
          valueClassName,
        )}
      >
        {value}
      </div>
      {caption ? (
        <p className="mt-2 text-[11px] leading-relaxed text-muted">{caption}</p>
      ) : null}
      {footer ? <div className="mt-3">{footer}</div> : null}
    </div>
  );
}
