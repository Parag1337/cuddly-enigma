import type { ReactNode } from "react";

import { cn } from "../../utils/cn";
import { shortAddress, shortHash } from "../../utils/format";
import { CopyButton } from "./CopyButton";

interface AddressChipProps {
  address: string;
  label?: string;
  full?: boolean;
  copy?: boolean;
  className?: string;
  onCopied?: () => void;
}

export function AddressChip({
  address,
  label,
  full = false,
  copy = true,
  className,
  onCopied,
}: AddressChipProps) {
  return (
    <span
      className={cn(
        "inline-flex min-w-0 items-center gap-1.5 text-xs text-muted",
        className,
      )}
    >
      {label ? (
        <span className="font-medium text-ink">{label}</span>
      ) : null}
      <span
        className={cn(
          "mono text-[11px] text-muted",
          full ? "break-all" : "whitespace-nowrap",
        )}
        title={address}
      >
        {full ? address : shortAddress(address)}
      </span>
      {copy ? (
        <CopyButton value={address} label="Copy address" onCopied={onCopied} />
      ) : null}
    </span>
  );
}

interface HashChipProps {
  hash: string;
  full?: boolean;
  copy?: boolean;
  className?: string;
  prefix?: ReactNode;
  onCopied?: () => void;
}

export function HashChip({
  hash,
  full = false,
  copy = true,
  className,
  prefix,
  onCopied,
}: HashChipProps) {
  return (
    <span
      className={cn(
        "inline-flex min-w-0 items-center gap-1.5 text-xs text-muted",
        className,
      )}
    >
      {prefix}
      <span
        className={cn(
          "mono text-[11px] text-muted",
          full ? "break-all" : "whitespace-nowrap",
        )}
        title={hash}
      >
        {full ? hash : shortHash(hash)}
      </span>
      {copy ? (
        <CopyButton value={hash} label="Copy hash" onCopied={onCopied} />
      ) : null}
    </span>
  );
}
