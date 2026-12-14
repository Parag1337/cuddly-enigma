import { formatUnits } from "ethers";

const wholeNumberFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});

export function formatInteger(value: bigint | number): string {
  if (typeof value === "bigint") {
    return wholeNumberFormatter.format(value);
  }
  return wholeNumberFormatter.format(value);
}

export function formatCompact(value: number): string {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

/**
 * Formats a wei value as ETH without losing integer precision. Fractions are
 * truncated (not rounded) to the requested number of decimals.
 */
export function formatEth(value: bigint, maxDecimals = 4): string {
  if (value === 0n) return "0";

  const raw = formatUnits(value, 18);
  const [whole, fraction = ""] = raw.split(".");
  const wholeFormatted = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(BigInt(whole));

  if (maxDecimals === 0) {
    return wholeFormatted;
  }

  const fractionTrimmed = fraction
    .slice(0, maxDecimals)
    .replace(/0+$/, "");

  if (fractionTrimmed.length === 0) {
    if (value > 0n && whole === "0") {
      return `<0.${"0".repeat(Math.max(0, maxDecimals - 1))}1`;
    }
    return wholeFormatted;
  }

  return `${wholeFormatted}.${fractionTrimmed}`;
}

export function formatEthWithUnit(value: bigint, maxDecimals = 4): string {
  return `${formatEth(value, maxDecimals)} ETH`;
}

export function formatEthNumber(value: number, maxDecimals = 4): string {
  if (!Number.isFinite(value) || value === 0) return "0";
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: maxDecimals,
    minimumFractionDigits: 0,
  }).format(value);
}

export function formatGwei(value: bigint, maxDecimals = 2): string {
  const raw = formatUnits(value, "gwei");
  const [whole, fraction = ""] = raw.split(".");
  const trimmed = fraction.slice(0, maxDecimals).replace(/0+$/, "");
  return trimmed ? `${whole}.${trimmed}` : whole;
}

export function formatPercent(value: number, maxDecimals = 1): string {
  if (!Number.isFinite(value)) return "0%";
  return `${new Intl.NumberFormat("en-US", {
    maximumFractionDigits: maxDecimals,
  }).format(value)}%`;
}

export function shortAddress(address: string | null | undefined): string {
  if (!address) return "—";
  if (address.length <= 12) return address;
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function shortHash(hash: string | null | undefined): string {
  if (!hash) return "—";
  if (hash.length <= 20) return hash;
  return `${hash.slice(0, 10)}…${hash.slice(-6)}`;
}

export function formatTimestamp(timestampSeconds: number): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(timestampSeconds * 1000));
}

export function formatDateTime(timestampSeconds: number): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(timestampSeconds * 1000));
}

export function formatRelativeTime(timestampSeconds: number): string {
  const deltaSeconds = Math.round(Date.now() / 1000 - timestampSeconds);
  const formatter = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" });

  if (Math.abs(deltaSeconds) < 60) {
    return formatter.format(-deltaSeconds, "second");
  }
  const minutes = Math.round(deltaSeconds / 60);
  if (Math.abs(minutes) < 60) {
    return formatter.format(-minutes, "minute");
  }
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) {
    return formatter.format(-hours, "hour");
  }
  const days = Math.round(hours / 24);
  return formatter.format(-days, "day");
}

export function weiToEthNumber(value: bigint): number {
  return Number(formatUnits(value, 18));
}

export function formatGas(value: bigint): string {
  return new Intl.NumberFormat("en-US").format(value);
}

export function formatBytes(value: number): string {
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

export function titleCase(value: string): string {
  return value
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (char) => char.toUpperCase())
    .trim();
}
