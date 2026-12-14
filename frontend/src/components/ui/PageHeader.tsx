import type { ReactNode } from "react";

import { cn } from "../../utils/cn";

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  badge?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  badge,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col justify-between gap-4 lg:flex-row lg:items-end",
        className,
      )}
    >
      <div className="min-w-0 max-w-3xl">
        <div className="flex flex-wrap items-center gap-2">
          {eyebrow ? <p className="micro-label">{eyebrow}</p> : null}
          {badge}
        </div>
        <h1 className="mt-1.5 text-[24px] font-semibold leading-tight tracking-[-0.03em] text-ink sm:text-[28px]">
          {title}
        </h1>
        {description ? (
          <div className="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted">
            {description}
          </div>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
