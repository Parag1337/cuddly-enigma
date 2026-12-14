import {
  CircleAlert,
  CircleCheck,
  Info,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "../../utils/cn";

export type NoticeTone = "info" | "success" | "warning" | "danger";

const tones: Record<
  NoticeTone,
  { container: string; icon: string; Icon: LucideIcon }
> = {
  info: {
    container: "border-blue/20 bg-blue-soft",
    icon: "text-blue",
    Icon: Info,
  },
  success: {
    container: "border-success/20 bg-success-soft",
    icon: "text-success",
    Icon: CircleCheck,
  },
  warning: {
    container: "border-warning/25 bg-warning-soft",
    icon: "text-warning",
    Icon: TriangleAlert,
  },
  danger: {
    container: "border-danger/25 bg-danger-soft",
    icon: "text-danger",
    Icon: CircleAlert,
  },
};

interface NoticeProps {
  tone?: NoticeTone;
  title?: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}

export function Notice({
  tone = "info",
  title,
  children,
  action,
  className,
  compact = false,
}: NoticeProps) {
  const config = tones[tone];
  const Icon = config.Icon;

  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-xl border",
        compact ? "px-3 py-2.5" : "px-3.5 py-3",
        config.container,
        className,
      )}
      role={tone === "danger" || tone === "warning" ? "alert" : undefined}
    >
      <Icon
        className={cn("mt-0.5 h-4 w-4 shrink-0", config.icon)}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        {title ? (
          <p className="text-xs font-semibold text-ink">{title}</p>
        ) : null}
        <div
          className={cn(
            "text-xs leading-relaxed text-muted",
            title ? "mt-0.5" : "",
          )}
        >
          {children}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
