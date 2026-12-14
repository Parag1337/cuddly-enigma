import {
  CircleCheck,
  CircleX,
  Loader2,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import type { TransactionStatus } from "../../types";
import { cn } from "../../utils/cn";

export type BadgeTone =
  | "neutral"
  | "accent"
  | "success"
  | "warning"
  | "danger"
  | "violet"
  | "blue";

const tones: Record<BadgeTone, string> = {
  neutral: "border-line bg-elevated text-muted",
  accent: "border-accent/20 bg-accent-soft text-accent",
  success: "border-success/20 bg-success-soft text-success",
  warning: "border-warning/20 bg-warning-soft text-warning",
  danger: "border-danger/20 bg-danger-soft text-danger",
  violet: "border-violet/20 bg-violet-soft text-violet",
  blue: "border-blue/20 bg-blue-soft text-blue",
};

const dotTones: Record<BadgeTone, string> = {
  neutral: "bg-faint",
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  violet: "bg-violet",
  blue: "bg-blue",
};

interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  dot?: boolean;
  icon?: LucideIcon;
  className?: string;
}

export function Badge({
  children,
  tone = "neutral",
  dot = false,
  icon: Icon,
  className,
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4",
        tones[tone],
        className,
      )}
    >
      {dot ? (
        <span
          className={cn("h-1.5 w-1.5 rounded-full", dotTones[tone])}
          aria-hidden="true"
        />
      ) : null}
      {Icon ? <Icon className="h-3 w-3" aria-hidden="true" /> : null}
      {children}
    </span>
  );
}

const statusConfig: Record<
  TransactionStatus,
  { label: string; tone: BadgeTone; icon: LucideIcon; spin?: boolean }
> = {
  success: {
    label: "Confirmed",
    tone: "success",
    icon: CircleCheck,
  },
  failed: {
    label: "Reverted",
    tone: "danger",
    icon: CircleX,
  },
  pending: {
    label: "Pending",
    tone: "warning",
    icon: Loader2,
    spin: true,
  },
};

export function StatusBadge({
  status,
  className,
}: {
  status: TransactionStatus;
  className?: string;
}) {
  const config = statusConfig[status];
  const Icon = config.icon;
  return (
    <Badge tone={config.tone} className={className}>
      <Icon
        className={cn("h-3 w-3", config.spin ? "animate-spin" : "")}
        aria-hidden="true"
      />
      {config.label}
    </Badge>
  );
}

export function LocalSimulationBadge({
  className,
}: {
  className?: string;
}) {
  return (
    <Badge tone="accent" dot className={className}>
      Local simulation
    </Badge>
  );
}
