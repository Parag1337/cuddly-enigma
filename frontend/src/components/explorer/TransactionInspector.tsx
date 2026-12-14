import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  Cpu,
  ExternalLink,
  FileCode2,
  Info,
  Layers,
  RotateCcw,
  TriangleAlert,
} from "lucide-react";
import { useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { useTransactionDetail } from "../../hooks/useLabData";
import type { DecodedArg, TransactionDetail } from "../../types";
import { cn } from "../../utils/cn";
import {
  eventArgForDisplay,
  failureExplanation,
  transactionAmountWei,
  transactionTitle,
} from "../../utils/execution";
import {
  formatDateTime,
  formatEth,
  formatGas,
  formatGwei,
  shortAddress,
} from "../../utils/format";
import { AddressChip, HashChip } from "../ui/AddressChip";
import { Badge, StatusBadge } from "../ui/Badge";
import { ButtonLink } from "../ui/Button";
import { CopyButton } from "../ui/CopyButton";
import { SlideOver } from "../ui/SlideOver";
import { DataError, Skeleton } from "../ui/States";
import { StateDiff } from "../visualizer/StateDiff";

interface TransactionInspectorProps {
  hash: string | null;
  open: boolean;
  onClose: () => void;
  onOpenBlock: (blockNumber: number) => void;
}

function Field({
  label,
  children,
  mono = false,
  className,
}: {
  label: string;
  children: ReactNode;
  mono?: boolean;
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
      <div
        className={cn(
          "mt-1 min-w-0 text-[11px] leading-relaxed text-ink",
          mono && "mono break-all text-[10.5px]",
        )}
      >
        {children}
      </div>
    </div>
  );
}

function ArgRow({ arg }: { arg: DecodedArg }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-t border-line/60 py-1.5 first:border-t-0">
      <span className="mono text-[10px] text-faint">
        {arg.name}
        <span className="text-faint/70"> : {arg.type}</span>
      </span>
      <span className="mono min-w-0 break-all text-right text-[10.5px] text-ink">
        {eventArgForDisplay(arg)}
      </span>
    </div>
  );
}

function OperationIcon({ detail }: { detail: TransactionDetail }) {
  if (detail.operation === "deposit") {
    return <ArrowDownToLine className="h-4 w-4" />;
  }
  if (detail.operation === "withdraw") {
    return <ArrowUpFromLine className="h-4 w-4" />;
  }
  return <Layers className="h-4 w-4" />;
}

function DetailBody({
  detail,
  onOpenBlock,
}: {
  detail: TransactionDetail;
  onOpenBlock: (blockNumber: number) => void;
}) {
  const amount = transactionAmountWei(detail);
  const inputPreview =
    detail.input.length > 900
      ? `${detail.input.slice(0, 900)}…`
      : detail.input;
  const usedPercent =
    detail.gasLimit === 0n
      ? 0
      : Number((detail.gasUsed * 10_000n) / detail.gasLimit) / 100;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={detail.status} />
          {detail.operation === "deploy" ? (
            <Badge tone="violet">Contract creation</Badge>
          ) : (
            <Badge tone="accent">{detail.functionName}</Badge>
          )}
          {detail.blockNumber > 0 ? (
            <button
              type="button"
              onClick={() => onOpenBlock(detail.blockNumber)}
              className="mono inline-flex items-center gap-1 text-[10.5px] text-accent hover:text-accent-strong"
            >
              <Layers className="h-3 w-3" />
              block #{detail.blockNumber}
            </button>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <ButtonLink
            to={`/visualizer?tx=${detail.hash}`}
            size="sm"
            variant="secondary"
            leftIcon={<Cpu className="h-3.5 w-3.5" />}
          >
            Trace
          </ButtonLink>
          <ButtonLink
            to={`/solidity?fn=${detail.operation === "withdraw" ? "withdraw" : "deposit"}&tx=${detail.hash}`}
            size="sm"
            variant="ghost"
            leftIcon={<FileCode2 className="h-3.5 w-3.5" />}
          >
            Source
          </ButtonLink>
        </div>
      </div>

      <div className="rounded-xl border border-line bg-surface-raised px-3.5 py-3">
        <p className="micro-label">Transaction hash</p>
        <div className="mt-1">
          <HashChip hash={detail.hash} full />
        </div>
      </div>

      {detail.status === "failed" ? (
        <div className="rounded-xl border border-danger/20 bg-danger-soft px-3.5 py-3">
          <div className="flex items-start gap-2.5">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink">
                Reverted with receipt status 0
              </p>
              <p className="mono mt-1 break-words text-[10.5px] leading-relaxed text-danger">
                {failureExplanation(detail)}
              </p>
              <p className="mt-1 text-[10.5px] leading-relaxed text-muted">
                No events or contract state changes survived. The sender still
                paid {formatEth(detail.fee, 7)} ETH for the gas consumed.
              </p>
            </div>
          </div>
        </div>
      ) : detail.status === "pending" ? (
        <div className="rounded-xl border border-warning/25 bg-warning-soft px-3.5 py-3 text-[11px] leading-relaxed text-muted">
          This transaction is still pending. The inspector polls the local node
          for a receipt and will fill in the logs and state when it is mined.
        </div>
      ) : null}

      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="From">
          <div className="flex flex-wrap items-center gap-1.5">
            <AddressChip address={detail.from} />
            {detail.accountName ? (
              <Badge tone="neutral">{detail.accountName}</Badge>
            ) : null}
          </div>
        </Field>
        <Field label="To">
          {detail.to ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <AddressChip address={detail.to} />
              {detail.operation !== "unknown" &&
              detail.operation !== "receive" ? (
                <Badge tone="accent">SimpleVault</Badge>
              ) : null}
            </div>
          ) : (
            <span className="text-muted">Contract creation</span>
          )}
        </Field>
        <Field label="Value moved">
          <span className="mono">
            {formatEth(amount, 7)} ETH
            {detail.operation === "withdraw" ? (
              <span className="ml-1.5 text-[9px] text-faint">
                (from msg.value = {formatEth(detail.value, 4)} ETH)
              </span>
            ) : null}
          </span>
        </Field>
        <Field label="Block">
          {detail.blockNumber > 0 ? (
            <button
              type="button"
              onClick={() => onOpenBlock(detail.blockNumber)}
              className="mono inline-flex items-center gap-1 text-accent hover:text-accent-strong"
            >
              #{detail.blockNumber}
              <ExternalLink className="h-3 w-3" />
            </button>
          ) : (
            <span className="text-faint">Pending</span>
          )}
        </Field>
        <Field label="Nonce" mono>
          {detail.nonce}
        </Field>
        <Field label="Position in block" mono>
          {detail.blockNumber > 0 ? `#${detail.transactionIndex + 1}` : "—"}
        </Field>
        <Field label="Gas used / limit" mono>
          {formatGas(detail.gasUsed)} / {formatGas(detail.gasLimit)}{" "}
          <span className="text-faint">({usedPercent.toFixed(1)}%)</span>
        </Field>
        <Field label="Gas price" mono>
          {formatGwei(detail.gasPrice)} gwei
        </Field>
        <Field label="Fee paid" mono>
          {formatEth(detail.fee, 7)} ETH
        </Field>
        <Field label="Transaction type" mono>
          {detail.type === 2 ? "2 · EIP-1559" : detail.type}
        </Field>
      </div>

      <section className="rounded-xl border border-line bg-surface-raised">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <OperationIcon detail={detail} />
            <div>
              <p className="text-[11.5px] font-semibold text-ink">
                {detail.functionName}
              </p>
              <p className="text-[9.5px] text-faint">
                Decoded from the transaction calldata with the deployed ABI
              </p>
            </div>
          </div>
          <Badge tone="neutral">{detail.operation}</Badge>
        </header>
        {detail.functionArgs.length > 0 ? (
          <div className="px-3.5 py-2">
            {detail.functionArgs.map((arg) => (
              <ArgRow key={arg.name} arg={arg} />
            ))}
          </div>
        ) : (
          <p className="px-3.5 py-2.5 text-[10.5px] text-faint">
            {detail.isDeployment
              ? "The deployment call has no function selector. Its input is the creation bytecode."
              : "This call has no decoded arguments."}
          </p>
        )}
        <div className="flex items-center justify-between gap-2 border-t border-line px-3.5 py-1.5">
          <span className="mono truncate text-[9.5px] text-faint">
            {detail.input === "0x"
              ? "0x"
              : detail.isDeployment
                ? `creation bytecode · ${detail.input.length} hex chars`
                : `selector ${detail.input.slice(0, 10)} · ${detail.input.length} hex chars`}
          </span>
          <CopyButton value={detail.input} label="Copy calldata" />
        </div>
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="micro-label">Event logs</p>
          <span className="text-[9.5px] text-faint">
            {detail.logs.length}{" "}
            {detail.logs.length === 1 ? "log" : "logs"} in the receipt
          </span>
        </div>
        {detail.logs.length === 0 ? (
          <div className="flex items-start gap-2 rounded-lg border border-line bg-inset px-3 py-2.5 text-[10.5px] leading-relaxed text-faint">
            <Info className="mt-0.5 h-3 w-3 shrink-0" />
            {detail.status === "failed"
              ? "Reverted calls discard their logs, so the receipt contains none."
              : "This transaction emitted no events."}
          </div>
        ) : (
          <div className="space-y-2">
            {detail.logs.map((log) => (
              <div
                key={`${log.logIndex}-${log.address}`}
                className="rounded-lg border border-line bg-surface-raised px-3 py-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="mono text-[11px] font-semibold text-ink">
                      {log.eventName}
                    </span>
                    <Badge tone="violet">log #{log.logIndex}</Badge>
                  </div>
                  <AddressChip address={log.address} />
                </div>
                {log.args.length > 0 ? (
                  <div className="mt-1.5">
                    {log.args.map((arg) => (
                      <ArgRow key={`${log.logIndex}-${arg.name}`} arg={arg} />
                    ))}
                  </div>
                ) : null}
                <div className="mt-1.5 border-t border-line/60 pt-1.5">
                  <p className="mono break-all text-[9px] leading-relaxed text-faint">
                    topic0 {log.topics[0] ?? "—"}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {detail.status !== "pending" ? (
        <section>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="micro-label">State of tx.from</p>
            <span className="inline-flex items-center gap-1 text-[9.5px] text-faint">
              {detail.status === "failed" ? (
                <>
                  <RotateCcw className="h-3 w-3" />
                  rolled back except gas
                </>
              ) : (
                <>
                  <ArrowRight className="h-3 w-3" />
                  block #{Math.max(0, detail.blockNumber - 1)} → block #
                  {detail.blockNumber}
                </>
              )}
            </span>
          </div>
          <StateDiff
            state={detail.state}
            success={detail.status === "success"}
            fee={detail.fee}
            accountName={detail.accountName}
          />
        </section>
      ) : null}

      <section className="rounded-xl border border-line bg-surface-raised">
        <header className="flex items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
          <p className="micro-label">Raw transaction input</p>
          <span className="mono text-[9px] text-faint">
            {detail.input.length} chars
          </span>
        </header>
        <pre className="mono max-h-44 overflow-auto whitespace-pre-wrap break-all px-3.5 py-2.5 text-[9.5px] leading-relaxed text-muted">
          {inputPreview}
          {inputPreview.length < detail.input.length ? "\n… truncated" : ""}
        </pre>
      </section>

      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Transaction signature r" mono>
          {detail.signature?.r ?? "Unavailable"}
        </Field>
        <Field label="Signature s" mono>
          {detail.signature?.s ?? "Unavailable"}
        </Field>
        <Field label="yParity (v)" mono>
          {detail.signature?.v ?? "—"}
        </Field>
        <Field label="Chain ID" mono>
          {detail.chainId || "—"}
        </Field>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-inset px-3 py-2 text-[9.5px] text-faint">
        <span>
          Mined {detail.blockTimestamp > 0 ? formatDateTime(detail.blockTimestamp) : "—"}
        </span>
        <span className="mono">
          {detail.to
            ? `to ${shortAddress(detail.to)}`
            : "contract creation"}
        </span>
      </div>
    </div>
  );
}

export function TransactionInspector({
  hash,
  open,
  onClose,
  onOpenBlock,
}: TransactionInspectorProps) {
  const { detail, loading, error, refresh } = useTransactionDetail(
    open ? hash : null,
  );

  const title = useMemo(() => {
    if (detail) return transactionTitle(detail);
    return "Transaction";
  }, [detail]);

  return (
    <SlideOver
      open={open}
      onClose={onClose}
      title={title}
      description={
        hash
          ? "Every field below is decoded from the local Hardhat node. Logs and state come from the actual receipt."
          : "Select a transaction to inspect."
      }
      widthClassName="sm:max-w-3xl"
    >
      {loading && detail === null ? (
        <div className="space-y-3">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-16 w-full" />
          <div className="grid gap-2 sm:grid-cols-2">
            {Array.from({ length: 8 }, (_, index) => (
              <Skeleton key={index} className="h-14 w-full" />
            ))}
          </div>
          <Skeleton className="h-40 w-full" />
        </div>
      ) : error ? (
        <div className="space-y-3">
          <DataError message={error} onRetry={refresh} />
          <Link
            to="/explorer?tab=transactions"
            className="inline-flex items-center gap-1 text-[10.5px] font-medium text-accent hover:text-accent-strong"
          >
            Back to the transaction list
          </Link>
        </div>
      ) : detail ? (
        <DetailBody detail={detail} onOpenBlock={onOpenBlock} />
      ) : (
        <p className="text-xs text-muted">No transaction selected.</p>
      )}
    </SlideOver>
  );
}
