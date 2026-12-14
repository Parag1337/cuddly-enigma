import type { ReactNode } from "react";

import { cn } from "../../utils/cn";

interface CardProps {
  children: ReactNode;
  className?: string;
  raised?: boolean;
}

export function Card({ children, className, raised = false }: CardProps) {
  return (
    <section
      className={cn(
        raised ? "panel-raised" : "panel",
        "min-w-0",
        className,
      )}
    >
      {children}
    </section>
  );
}

interface CardHeaderProps {
  title: ReactNode;
  eyebrow?: string;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}

export function CardHeader({
  title,
  eyebrow,
  description,
  icon,
  action,
  className,
  compact = false,
}: CardHeaderProps) {
  return (
    <header
      className={cn(
        "flex items-start justify-between gap-4",
        compact ? "px-4 pt-4 pb-2" : "px-5 pt-5 pb-3.5",
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        {icon ? (
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-inset text-accent">
            {icon}
          </div>
        ) : null}
        <div className="min-w-0">
          {eyebrow ? <p className="micro-label">{eyebrow}</p> : null}
          <h2 className="text-[14px] font-semibold tracking-tight text-ink">
            {title}
          </h2>
          {description ? (
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted">
              {description}
            </p>
          ) : null}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}

export function CardBody({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn("px-5 pb-5", className)}>{children}</div>;
}

export function CardDivider({ className }: { className?: string }) {
  return <div className={cn("hairline mx-5", className)} />;
}
