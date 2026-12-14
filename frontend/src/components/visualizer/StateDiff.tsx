import { useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  CircleSlash2,
  Landmark,
  PiggyBank,
  Wallet,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import type { StateComparison } from "../../types";
import { cn } from "../../utils/cn";
import {
  formatEth,
  formatEthNumber,
  weiToEthNumber,
} from "../../utils/format";
import { AnimatedNumber } from "../ui/AnimatedNumber";

function AnimatedEth({
  before,
  after,
  animate,
}: {
  before: bigint;
  after: bigint;
  animate: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const shouldAnimate = animate && !reduceMotion;
  const [target, setTarget] = useState<number>(() => {
    const initial = shouldAnimate ? before : after;
    return weiToEthNumber(initial);
  });

  useEffect(() => {
    if (!shouldAnimate) {
      setTarget(weiToEthNumber(after));
      return;
    }
    setTarget(weiToEthNumber(before));
    const timer = window.setTimeout(() => {
      setTarget(weiToEthNumber(after));
    }, 420);
    return () => window.clearTimeout(timer);
  }, [before, after, shouldAnimate]);

  return (
    <AnimatedNumber
      value={target}
      format={(value) => formatEthNumber(value, 6)}
      ariaLabel={`${formatEth(after, 6)} ETH after the transaction`}
    />
  );
}

function SignedDelta({ delta }: { delta: bigint }) {
  if (delta === 0n) {
    return <span className="text-faint">No change</span>;
  }
  const positive = delta > 0n;
  return (
    <span className={positive ? "text-success" : "text-ink"}>
      {positive ? "+" : "−"}
      {formatEth(positive ? delta : -delta, 6)} ETH
    </span>
  );
}

function StateCard({
  icon,
  label,
  sublabel,
  before,
  after,
  animate,
  unchanged,
}: {
  icon: ReactNode;
  label: string;
  sublabel: string;
  before: bigint;
  after: bigint;
  animate: boolean;
  unchanged: boolean;
}) {
  const delta = after - before;
  return (
    <div
      className={cn(
        "rounded-xl border p-4 transition-colors",
        unchanged
          ? "border-line bg-surface-raised"
          : "border-accent/25 bg-accent-soft/40",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
            unchanged
              ? "bg-elevated text-faint"
              : "bg-accent-soft text-accent",
          )}
        >
          {icon}
        </span>
        {unchanged ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5 text-[9.5px] font-medium text-faint">
            <CircleSlash2 className="h-2.5 w-2.5" />
            Unchanged
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full border border-accent/25 bg-surface px-2 py-0.5 text-[9.5px] font-medium text-accent">
            <CheckCircle2 className="h-2.5 w-2.5" />
            Updated
          </span>
        )}
      </div>

      <p className="mt-3 text-[11.5px] font-semibold text-ink">{label}</p>
      <p className="mono mt-0.5 text-[9.5px] text-faint">{sublabel}</p>

      <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div>
          <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">
            Before
          </p>
          <p className="mono mt-0.5 truncate text-[11px] tabular text-muted">
            {formatEth(before, 6)}
          </p>
        </div>
        <ArrowRight className="mt-3 h-3.5 w-3.5 text-faint" aria-hidden="true" />
        <div className="text-right">
          <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">
            After
          </p>
          <p
            className={cn(
              "mono mt-0.5 truncate text-[17px] font-semibold leading-tight tabular",
              unchanged ? "text-muted" : "text-ink",
            )}
          >
            <AnimatedEth before={before} after={after} animate={animate} />
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line/70 pt-2.5 text-[10.5px]">
        <span className="text-faint">Change</span>
        <span className="mono tabular">
          <SignedDelta delta={delta} />
        </span>
      </div>
    </div>
  );
}

interface StateDiffProps {
  state: StateComparison;
  success: boolean;
  fee: bigint;
  accountName: string | null;
}

export function StateDiff({
  state,
  success,
  fee,
  accountName,
}: StateDiffProps) {
  const { before, after } = state;
  const vaultUnchanged = before.vaultBalance === after.vaultBalance;
  const depositedUnchanged =
    before.depositedBalance === after.depositedBalance;

  return (
    <div>
      <div className="grid gap-3 lg:grid-cols-3">
        <StateCard
          icon={<Wallet className="h-3.5 w-3.5" />}
          label={accountName ? `${accountName}'s wallet` : "Sender wallet"}
          sublabel="ETH balance of tx.from"
          before={before.walletBalance}
          after={after.walletBalance}
          animate={success}
          unchanged={before.walletBalance === after.walletBalance}
        />
        <StateCard
          icon={<PiggyBank className="h-3.5 w-3.5" />}
          label={
            accountName
              ? `${accountName}'s deposited balance`
              : "Sender deposited balance"
          }
          sublabel="deposits[msg.sender]"
          before={before.depositedBalance}
          after={after.depositedBalance}
          animate={success}
          unchanged={depositedUnchanged}
        />
        <StateCard
          icon={<Landmark className="h-3.5 w-3.5" />}
          label="Vault contract balance"
          sublabel="ETH held at the contract address"
          before={before.vaultBalance}
          after={after.vaultBalance}
          animate={success}
          unchanged={vaultUnchanged}
        />
      </div>

      {success ? (
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-success/20 bg-success-soft px-3.5 py-3 text-[11px] leading-relaxed text-muted">
          <span className="inline-flex items-center gap-1.5 font-semibold text-success">
            <CheckCircle2 className="h-3.5 w-3.5" />
            State committed
          </span>
          <span>
            The EVM persisted these writes for block state. Gas fee paid:{" "}
            <span className="mono text-ink">{formatEth(fee, 7)} ETH</span>{" "}
            (already included in the wallet change).
          </span>
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-danger/20 bg-danger-soft px-3.5 py-3">
          <div className="flex items-start gap-2.5">
            <CircleSlash2 className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
            <div className="text-[11px] leading-relaxed text-muted">
              <p className="font-semibold text-ink">
                Reverted — contract state unchanged
              </p>
              <p className="mt-0.5">
                Every storage write and event was rolled back. The vault balance
                and {accountName ? `${accountName}'s` : "the sender's"} deposited
                balance are exactly what they were before execution. The only
                lasting effect is the gas fee of{" "}
                <span className="mono text-ink">{formatEth(fee, 7)} ETH</span>{" "}
                deducted from the sender&apos;s wallet.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
