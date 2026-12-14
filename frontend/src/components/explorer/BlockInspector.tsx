import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ChevronLeft,
  ChevronRight,
  Layers,
  ReceiptText,
} from "lucide-react";
import type { ReactNode } from "react";

import { useLab } from "../../context/LabContext";
import { useBlockDetail } from "../../hooks/useLabData";
import type { BlockDetail, TransactionSummary } from "../../types";
import { cn } from "../../utils/cn";
import {
  formatDateTime,
  formatEth,
  formatGas,
  formatRelativeTime,
  shortAddress,
} from "../../utils/format";
import { AddressChip, HashChip } from "../ui/AddressChip";
import { Badge, StatusBadge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { SlideOver } from "../ui/SlideOver";
import { DataError, Skeleton } from "../ui/States";

interface BlockInspectorProps {
  number: number | null;
  open: boolean;
  onClose: () => void;
  onOpenTransaction: (hash: string) => void;
  onOpenBlock: (number: number) => void;
}

function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-lg border border-line bg-inset px-3 py-2",
        className,
      )}
    >
      <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">
        {label}
      </p>
      <div className="mt-1 min-w-0 text-[11px] leading-relaxed text-ink">
        {children}
      </div>
    </div>
  );
}

function TransactionRow({
  tx,
  onOpenTransaction,
}: {
  tx: TransactionSummary;
  onOpenTransaction: (hash: string) => void;
}) {
  let amount = tx.value;
  if (tx.operation === "withdraw") {
    try {
      amount = BigInt(
        tx.functionArgs.find((arg) => arg.name === "amount")?.value ?? "0",
      );
    } catch {
      amount = 0n;
    }
  }
  const Icon =
    tx.operation === "deposit"
      ? ArrowDownToLine
      : tx.operation === "withdraw"
        ? ArrowUpFromLine
        : Layers;

  return (
    <button
      type="button"
      onClick={() => onOpenTransaction(tx.hash)}
      className="group flex w-full items-center gap-3 border-t border-line/60 px-3.5 py-2.5 text-left transition-colors first:border-t-0 hover:bg-elevated/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/50"
    >
      <span
        className={cn(
          "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
          tx.status === "success"
            ? "bg-success-soft text-success"
            : tx.status === "failed"
              ? "bg-danger-soft text-danger"
              : "bg-warning-soft text-warning",
        )}
      >
        <Icon className="h-3.5 w-3.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="truncate text-[11.5px] font-medium text-ink">
            {tx.functionName}
          </span>
          <StatusBadge status={tx.status} />
        </span>
        <span className="mono mt-0.5 block truncate text-[9.5px] text-faint">
          {tx.hash}
        </span>
      </span>
      <span className="hidden text-right sm:block">
        <span className="mono block text-[10px] tabular text-muted">
          {formatGas(tx.gasUsed)} gas
        </span>
        <span className="block text-[9px] text-faint">
          {amount > 0n ? `${formatEth(amount, 5)} ETH` : "no value"}
        </span>
      </span>
      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
    </button>
  );
}

function BlockBody({
  detail,
  latestBlock,
  onOpenTransaction,
  onOpenBlock,
}: {
  detail: BlockDetail;
  latestBlock: number | null;
  onOpenTransaction: (hash: string) => void;
  onOpenBlock: (number: number) => void;
}) {
  const usedPercent =
    detail.gasLimit === 0n
      ? 0
      : Number((detail.gasUsed * 10_000n) / detail.gasLimit) / 100;
  const hasNext = latestBlock !== null && detail.number < latestBlock;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="accent" icon={Layers}>
            Block #{detail.number}
          </Badge>
          <Badge tone="neutral">
            {detail.transactionCount}{" "}
            {detail.transactionCount === 1 ? "transaction" : "transactions"}
          </Badge>
          <span className="text-[10px] text-faint">
            {formatRelativeTime(detail.timestamp)}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            disabled={detail.number === 0}
            onClick={() => onOpenBlock(Math.max(0, detail.number - 1))}
            leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
          >
            Prev
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={!hasNext}
            onClick={() => onOpenBlock(detail.number + 1)}
            rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
          >
            Next
          </Button>
        </div>
      </div>

      <div className="rounded-xl border border-line bg-surface-raised px-3.5 py-3">
        <p className="micro-label">Block hash</p>
        <div className="mt-1">
          <HashChip hash={detail.hash} full />
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Parent hash" className="sm:col-span-2">
          <div className="flex flex-wrap items-center gap-2">
            <HashChip hash={detail.parentHash} full />
            {detail.number > 0 ? (
              <button
                type="button"
                onClick={() => onOpenBlock(detail.number - 1)}
                className="inline-flex shrink-0 items-center gap-1 text-[9.5px] font-medium text-accent hover:text-accent-strong"
              >
                Open parent
                <ChevronRight className="h-3 w-3" />
              </button>
            ) : null}
          </div>
        </Field>
        <Field label="Timestamp">
          <span className="mono text-[10.5px]">
            {formatDateTime(detail.timestamp)}
          </span>
        </Field>
        <Field label="Miner / fee recipient">
          <AddressChip address={detail.miner} />
        </Field>
        <Field label="Gas used">
          <span className="mono text-[10.5px]">{formatGas(detail.gasUsed)}</span>
        </Field>
        <Field label="Gas limit">
          <span className="mono text-[10.5px]">{formatGas(detail.gasLimit)}</span>
        </Field>
        <Field label="Block gas utilisation" className="sm:col-span-2">
          <div className="flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-elevated">
              <div
                className="h-full rounded-full bg-accent/80"
                style={{ width: `${Math.min(100, usedPercent)}%` }}
              />
            </div>
            <span className="mono w-12 text-right text-[9.5px] text-faint">
              {usedPercent.toFixed(1)}%
            </span>
          </div>
        </Field>
      </div>

      <section className="overflow-hidden rounded-xl border border-line bg-surface-raised">
        <header className="flex items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <ReceiptText className="h-3.5 w-3.5 text-accent" />
            <p className="text-[11.5px] font-semibold text-ink">
              Transactions in this block
            </p>
          </div>
          <span className="text-[9.5px] text-faint">
            {detail.transactionCount === 0
              ? "empty block"
              : `${detail.transactionCount} total`}
          </span>
        </header>
        {detail.transactions.length === 0 ? (
          <p className="px-3.5 py-4 text-[10.5px] leading-relaxed text-faint">
            This block contains no transactions. Hardhat automine only produces
            a block when a transaction is accepted, so empty blocks are uncommon
            in this lab.
          </p>
        ) : (
          <div>
            {detail.transactions.map((tx) => (
              <TransactionRow
                key={tx.hash}
                tx={tx}
                onOpenTransaction={onOpenTransaction}
              />
            ))}
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-inset px-3 py-2 text-[9.5px] text-faint">
        <span>
          Block number <span className="mono text-muted">{detail.number}</span> ·{" "}
          {detail.transactionCount} tx
        </span>
        <span className="mono">
          parent {shortAddress(detail.parentHash)}
        </span>
      </div>
    </div>
  );
}

export function BlockInspector({
  number,
  open,
  onClose,
  onOpenTransaction,
  onOpenBlock,
}: BlockInspectorProps) {
  const { blockNumber: latestBlock } = useLab();
  const { data, loading, error } = useBlockDetail(open ? number : null);

  return (
    <SlideOver
      open={open}
      onClose={onClose}
      title={number === null ? "Block" : `Block #${number}`}
      description="A block batches transactions, commits to its parent through a hash and records the gas used by every call it contains."
      widthClassName="sm:max-w-3xl"
    >
      {loading && data === null ? (
        <div className="space-y-3">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-16 w-full" />
          <div className="grid gap-2 sm:grid-cols-2">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-14 w-full" />
            ))}
          </div>
          <Skeleton className="h-44 w-full" />
        </div>
      ) : error ? (
        <DataError message={error} />
      ) : data ? (
        <BlockBody
          detail={data}
          latestBlock={latestBlock}
          onOpenTransaction={onOpenTransaction}
          onOpenBlock={onOpenBlock}
        />
      ) : (
        <p className="text-xs text-muted">No block selected.</p>
      )}
    </SlideOver>
  );
}
