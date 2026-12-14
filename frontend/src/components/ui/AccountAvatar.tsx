import { cn } from "../../utils/cn";
import type { UserId } from "../../types";

export const ACCOUNT_COLORS: Record<
  UserId,
  { hex: string; bg: string; text: string; border: string }
> = {
  alice: {
    hex: "#38bdf8",
    bg: "bg-[#38bdf8]/10",
    text: "text-[#38bdf8]",
    border: "border-[#38bdf8]/25",
  },
  bob: {
    hex: "#a78bfa",
    bg: "bg-[#a78bfa]/10",
    text: "text-[#a78bfa]",
    border: "border-[#a78bfa]/25",
  },
  charlie: {
    hex: "#fbbf24",
    bg: "bg-[#fbbf24]/10",
    text: "text-[#fbbf24]",
    border: "border-[#fbbf24]/25",
  },
};

const sizes = {
  sm: "h-7 w-7 text-[10px]",
  md: "h-9 w-9 text-xs",
  lg: "h-11 w-11 text-sm",
};

export function AccountAvatar({
  id,
  name,
  size = "md",
  className,
}: {
  id: UserId;
  name: string;
  size?: keyof typeof sizes;
  className?: string;
}) {
  const colors = ACCOUNT_COLORS[id];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full border font-semibold",
        colors.bg,
        colors.text,
        colors.border,
        sizes[size],
        className,
      )}
      aria-hidden="true"
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
