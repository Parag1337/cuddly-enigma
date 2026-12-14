import { cn } from "../../utils/cn";

export function Logo({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span className="relative flex h-8 w-8 items-center justify-center rounded-[10px] border border-white/10 bg-[#0b1a2d] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        <svg
          viewBox="0 0 32 32"
          className="h-[22px] w-[22px]"
          aria-hidden="true"
        >
          <path
            d="M16 4 24 16 16 21 8 16 16 4Z"
            fill="#38bdf8"
            opacity="0.95"
          />
          <path
            d="M16 23 23.5 17.5 16 28 8.5 17.5 16 23Z"
            fill="#0ea5e9"
            opacity="0.7"
          />
          <path
            d="M16 4v17l8-5-8-12Z"
            fill="#8be6ff"
            opacity="0.5"
          />
        </svg>
      </span>
      <span className="flex min-w-0 items-baseline gap-2">
        <span className="font-display text-[17px] font-semibold tracking-[-0.03em] text-white">
          EtherSim
        </span>
        <span className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[9px] font-semibold tracking-[0.12em] text-[#7f93aa]">
          LAB
        </span>
      </span>
    </div>
  );
}

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "flex h-8 w-8 items-center justify-center rounded-[10px] border border-line bg-inset",
        className,
      )}
    >
      <svg viewBox="0 0 32 32" className="h-5 w-5" aria-hidden="true">
        <path d="M16 4 24 16 16 21 8 16 16 4Z" fill="var(--accent)" />
        <path
          d="M16 23 23.5 17.5 16 28 8.5 17.5 16 23Z"
          fill="var(--accent)"
          opacity="0.6"
        />
      </svg>
    </span>
  );
}
