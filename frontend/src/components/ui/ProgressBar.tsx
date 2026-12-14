import { cn } from "../../utils/cn";

type ProgressTone = "accent" | "success" | "warning" | "danger" | "violet";

const tones: Record<ProgressTone, string> = {
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  violet: "bg-violet",
};

interface ProgressBarProps {
  value: number;
  max?: number;
  tone?: ProgressTone;
  className?: string;
  barClassName?: string;
  label?: string;
  animated?: boolean;
}

export function ProgressBar({
  value,
  max = 100,
  tone = "accent",
  className,
  barClassName,
  label,
  animated = true,
}: ProgressBarProps) {
  const percent = max <= 0 ? 0 : Math.min(100, Math.max(0, (value / max) * 100));
  return (
    <div
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-elevated", className)}
      role="progressbar"
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className={cn(
          "h-full rounded-full",
          tones[tone],
          animated && "transition-[width] duration-500 ease-out",
          barClassName,
        )}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
