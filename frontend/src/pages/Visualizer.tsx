import { motion } from "framer-motion";
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  CircleSlash2,
  Clock,
  Cpu,
  Database,
  ExternalLink,
  FileCode2,
  KeyRound,
  Layers,
  Loader2,
  Play,
  Radio,
  ReceiptText,
  RotateCcw,
  ShieldCheck,
  Signature,
  Terminal,
  TriangleAlert,
  XCircle,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Link, useSearchParams } from "react-router-dom";

import { StateDiff } from "../components/visualizer/StateDiff";
import { AddressChip, HashChip } from "../components/ui/AddressChip";
import { Badge, StatusBadge } from "../components/ui/Badge";
import { Button, ButtonLink } from "../components/ui/Button";
import { PageHeader } from "../components/ui/PageHeader";
import { ProgressBar } from "../components/ui/ProgressBar";
import { DataError, EmptyState, Skeleton } from "../components/ui/States";
import { RPC_URL } from "../config/deployment";
import { useLab } from "../context/LabContext";
import { useTheme } from "../context/ThemeContext";
import {
  useBlockDetail,
  useChainHistory,
  useTransactionDetail,
} from "../hooks/useLabData";
import type {
  CheckResult,
  DecodedLog,
  TransactionDetail,
  TransactionSummary,
} from "../types";
import { cn } from "../utils/cn";
import {
  buildContractChecks,
  eventArgForDisplay,
  failureExplanation,
  transactionAmountWei,
  transactionTitle,
} from "../utils/execution";
import {
  formatDateTime,
  formatEth,
  formatGas,
  formatGwei,
  formatRelativeTime,
  formatTimestamp,
  shortAddress,
  shortHash,
} from "../utils/format";

type StageKey =
  | "sign"
  | "broadcast"
  | "block"
  | "execute"
  | "checks"
  | "state"
  | "receipt";

type StageState = "complete" | "failed" | "reverted" | "skipped" | "pending";

const STAGE_ORDER: StageKey[] = [
  "sign",
  "broadcast",
  "block",
  "execute",
  "checks",
  "state",
  "receipt",
];

interface StageDefinition {
  key: StageKey;
  number: number;
  title: string;
  subtitle: string;
  icon: typeof KeyRound;
  state: StageState;
}

function DataField({
  label,
  children,
  className,
  mono = false,
}: {
  label: string;
  children: ReactNode;
  className?: string;
  mono?: boolean;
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
          "mt-1 min-w-0 text-[11.5px] leading-relaxed text-ink",
          mono && "mono break-all text-[10.5px]",
        )}
      >
        {children}
      </div>
    </div>
  );
}

function StageHeader({
  index,
  title,
  description,
  children,
}: {
  index: number;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="border-b border-line px-5 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mono mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-elevated text-[10px] font-semibold text-muted">
            {String(index).padStart(2, "0")}
          </span>
          <div>
            <h3 className="text-[14px] font-semibold tracking-tight text-ink">
              {title}
            </h3>
            <p className="mt-0.5 max-w-2xl text-[11px] leading-relaxed text-muted">
              {description}
            </p>
          </div>
        </div>
        {children ? <div className="shrink-0">{children}</div> : null}
      </div>
    </div>
  );
}

function PendingNotice({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-warning/25 bg-warning-soft px-3.5 py-3">
      <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-warning" />
      <div>
        <p className="text-xs font-semibold text-ink">Waiting for confirmation</p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{message}</p>
      </div>
    </div>
  );
}

function SignStage({ detail }: { detail: TransactionDetail }) {
  const isDeployment = detail.isDeployment;
  const largeInput = detail.input.length > 700;
  const inputPreview = largeInput
    ? `${detail.input.slice(0, 700)}…`
    : detail.input;

  return (
    <div>
      <StageHeader
        index={1}
        title="Sign and serialize the transaction"
        description="Before any node sees the call, the sender's private key produces a signature over the transaction fields. The signature proves authorization without revealing the key."
      >
        <Badge tone={detail.status === "pending" ? "warning" : "success"} dot>
          {detail.status === "pending" ? "Signed & sent" : "Signed"}
        </Badge>
      </StageHeader>
      <div className="space-y-3 px-5 py-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <DataField label="Sender">
            <AddressChip address={detail.from} />
          </DataField>
          <DataField label="Nonce" mono>
            {detail.nonce}
          </DataField>
          <DataField label="Chain ID" mono>
            {detail.chainId || "—"}
          </DataField>
          <DataField label="Transaction type" mono>
            {detail.type === 2 ? "2 · EIP-1559" : detail.type}
          </DataField>
          <DataField label="Gas limit" mono>
            {formatGas(detail.gasLimit)}
          </DataField>
          <DataField label="Value attached" mono>
            {formatEth(detail.value, 7)} ETH
          </DataField>
          <DataField label="Signature r" mono className="sm:col-span-2 lg:col-span-1">
            {detail.signature?.r ?? "Unavailable"}
          </DataField>
          <DataField label="Signature s" mono>
            {detail.signature?.s ?? "Unavailable"}
          </DataField>
          <DataField label="yParity (v)" mono>
            {detail.signature?.v ?? "—"}
          </DataField>
        </div>

        <div className="rounded-xl border border-line bg-surface-raised">
          <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
            <span className="micro-label">
              {isDeployment ? "Contract creation bytecode" : "Calldata"}
            </span>
            <span className="mono text-[9.5px] text-faint">
              {detail.input.length} hex chars
              {!isDeployment ? ` · selector ${detail.input.slice(0, 10)}` : ""}
            </span>
          </div>
          <pre className="mono max-h-40 overflow-auto whitespace-pre-wrap break-all px-3 py-2.5 text-[10px] leading-relaxed text-muted">
            {inputPreview}
            {largeInput ? "\n… truncated in the visualizer" : ""}
          </pre>
        </div>

        <div className="rounded-lg border border-line bg-inset px-3 py-2.5 text-[10.5px] leading-relaxed text-faint">
          <span className="inline-flex items-start gap-1.5">
            <KeyRound className="mt-0.5 h-3 w-3 shrink-0 text-accent" />
            EtherSim signs with a well-known Hardhat development key inside this
            tab. The signature fields above are decoded from the actual
            transaction returned by the node.
          </span>
        </div>
      </div>
    </div>
  );
}

function BroadcastStage({ detail }: { detail: TransactionDetail }) {
  return (
    <div>
      <StageHeader
        index={2}
        title="Broadcast to the local node"
        description="The signed raw transaction is sent over JSON-RPC. The node verifies the signature, nonce and gas before accepting it."
      >
        <Badge tone="success" dot>
          Accepted
        </Badge>
      </StageHeader>
      <div className="space-y-3 px-5 py-4">
        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
          <div className="flex flex-1 items-center gap-2 rounded-lg border border-line bg-inset px-3 py-2.5">
            <Terminal className="h-4 w-4 text-accent" />
            <div className="min-w-0">
              <p className="text-[10px] font-semibold text-ink">
                Browser · ethers.js Wallet
              </p>
              <p className="text-[9.5px] text-faint">eth_sendRawTransaction</p>
            </div>
          </div>
          <ArrowRight className="mx-auto h-4 w-4 shrink-0 rotate-90 text-faint sm:rotate-0" />
          <div className="flex flex-1 items-center gap-2 rounded-lg border border-line bg-inset px-3 py-2.5">
            <Radio className="h-4 w-4 text-success" />
            <div className="min-w-0">
              <p className="text-[10px] font-semibold text-ink">
                Hardhat JSON-RPC node
              </p>
              <p className="mono truncate text-[9.5px] text-faint">{RPC_URL}</p>
            </div>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <DataField label="Transaction hash" mono>
            <HashChip hash={detail.hash} />
          </DataField>
          <DataField label="Node mode">
            <span className="inline-flex items-center gap-1.5">
              Automine · one transaction, one block
            </span>
          </DataField>
          <DataField label="Client" mono>
            ethers.js v6 · local Wallet
          </DataField>
          <DataField label="Mempool">
            No waiting pool in this local lab
          </DataField>
        </div>

        <div className="rounded-lg border border-blue/20 bg-blue-soft px-3 py-2.5 text-[10.5px] leading-relaxed text-muted">
          <span className="inline-flex items-start gap-1.5">
            <TriangleAlert className="mt-0.5 h-3 w-3 shrink-0 text-blue" />
            This is a private, local chain. There are no competing validators or
            public mempool. EtherSim sets a fixed gas limit of{" "}
            {formatGas(detail.gasLimit)} so even a transaction that will revert
            is accepted and mined for the lesson.
          </span>
        </div>
      </div>
    </div>
  );
}

function BlockStage({
  detail,
  confirmations,
}: {
  detail: TransactionDetail;
  confirmations: number;
}) {
  const block = useBlockDetail(detail.blockNumber);

  if (detail.status === "pending") {
    return (
      <div>
        <StageHeader
          index={3}
          title="Included in a block"
          description="A block orders transactions and commits to the previous block through its parent hash."
        >
          <Badge tone="warning" dot>
            Pending
          </Badge>
        </StageHeader>
        <div className="px-5 py-4">
          <PendingNotice message="The node has not included this transaction in a block yet." />
        </div>
      </div>
    );
  }

  return (
    <div>
      <StageHeader
        index={3}
        title="Included in a block"
        description="Hardhat automine produces a block as soon as the transaction is accepted. The block's parent hash links it to the chain's history."
      >
        <Badge tone="success" dot>
          Mined
        </Badge>
      </StageHeader>
      <div className="space-y-3 px-5 py-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <DataField label="Block number">
            <Link
              to={`/explorer?block=${detail.blockNumber}`}
              className="mono text-accent hover:text-accent-strong"
            >
              #{detail.blockNumber}
            </Link>
          </DataField>
          <DataField label="Position in block" mono>
            {detail.transactionIndex + 1}
            {block.data ? ` of ${block.data.transactionCount}` : ""}
          </DataField>
          <DataField label="Timestamp" mono>
            {formatTimestamp(detail.blockTimestamp)}
          </DataField>
          <DataField label="Confirmations" mono>
            {Math.max(1, confirmations)}
          </DataField>
        </div>

        <div className="grid gap-2">
          <DataField label="Block hash" mono>
            <HashChip hash={detail.blockHash} full />
          </DataField>
          <DataField label="Parent hash" mono>
            <HashChip
              hash={block.data?.parentHash ?? "—"}
              full
              copy={Boolean(block.data?.parentHash)}
            />
          </DataField>
        </div>

        <div className="grid gap-2 sm:grid-cols-3">
          <DataField label="Miner / fee recipient">
            {block.data ? (
              <AddressChip address={block.data.miner} />
            ) : (
              <Skeleton className="h-3 w-28" />
            )}
          </DataField>
          <DataField label="Block gas used">
            <span className="mono">
              {block.data ? formatGas(block.data.gasUsed) : "…"}
            </span>
          </DataField>
          <DataField label="Block gas limit">
            <span className="mono">
              {block.data ? formatGas(block.data.gasLimit) : "…"}
            </span>
          </DataField>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-inset px-3 py-2.5">
          <div className="flex items-center gap-2 text-[10px] text-faint">
            <BlocksChainIcon />
            <span className="mono">
              #{Math.max(0, detail.blockNumber - 1)}
            </span>
            <ChevronRight className="h-3 w-3" />
            <span className="mono text-ink">#{detail.blockNumber}</span>
            <span>parent hash commits to the previous block</span>
          </div>
          <Link
            to={`/explorer?block=${detail.blockNumber}`}
            className="inline-flex items-center gap-1 text-[10.5px] font-medium text-accent hover:text-accent-strong"
          >
            Open block
            <ExternalLink className="h-3 w-3" />
          </Link>
        </div>
      </div>
    </div>
  );
}

function BlocksChainIcon() {
  return <Layers className="h-3.5 w-3.5" />;
}

function ExecuteStage({
  detail,
  trace,
  traceLoading,
}: {
  detail: TransactionDetail;
  trace: ReturnType<typeof useTransactionDetail>["trace"];
  traceLoading: boolean;
}) {
  const maxCount = trace?.opcodeCounts[0]?.count ?? 1;

  return (
    <div>
      <StageHeader
        index={4}
        title="EVM execution"
        description="The node runs the compiled bytecode in its EVM. EtherSim asks Hardhat for the opcode trace of this exact transaction."
      >
        <Badge tone={detail.status === "failed" ? "danger" : "success"} dot>
          {detail.status === "failed" ? "Halted" : "Executed"}
        </Badge>
      </StageHeader>
      <div className="space-y-3 px-5 py-4">
        {detail.status === "failed" ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-danger/20 bg-danger-soft px-3.5 py-3">
            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
            <div>
              <p className="text-xs font-semibold text-ink">
                Execution ended in REVERT
              </p>
              <p className="mono mt-1 break-words text-[10.5px] leading-relaxed text-danger">
                {failureExplanation(detail)}
              </p>
              <p className="mt-1 text-[10.5px] leading-relaxed text-muted">
                The EVM discarded every storage write made before the revert.
                Gas consumed up to the halt point is still charged.
              </p>
            </div>
          </div>
        ) : detail.status === "pending" ? (
          <PendingNotice message="Opcode execution starts once the transaction is included in a block." />
        ) : (
          <div className="flex items-start gap-2.5 rounded-xl border border-success/20 bg-success-soft px-3.5 py-3">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
            <div>
              <p className="text-xs font-semibold text-ink">
                Execution completed successfully
              </p>
              <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">
                The call returned without reverting. State changes were kept and
                the receipt status is 1.
              </p>
            </div>
          </div>
        )}

        {traceLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : trace ? (
          <>
            <div className="grid gap-2 sm:grid-cols-3">
              <DataField label="Opcode steps">
                <span className="mono text-[15px] font-semibold">
                  {formatGas(BigInt(trace.stepCount))}
                </span>
              </DataField>
              <DataField label="Gas used (receipt)">
                <span className="mono text-[15px] font-semibold">
                  {formatGas(detail.gasUsed)}
                </span>
              </DataField>
              <DataField label="Gas limit">
                <span className="mono text-[15px] font-semibold">
                  {formatGas(detail.gasLimit)}
                </span>
              </DataField>
            </div>

            <div className="rounded-xl border border-line bg-surface-raised">
              <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
                <span className="micro-label">Most frequent opcodes</span>
                <span className="mono text-[9px] text-faint">
                  debug_traceTransaction
                </span>
              </div>
              <div className="space-y-2 px-3 py-3">
                {trace.opcodeCounts.map((entry) => (
                  <div key={entry.opcode} className="flex items-center gap-2">
                    <span className="mono w-12 text-[10px] text-muted">
                      {entry.opcode}
                    </span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-elevated">
                      <div
                        className="h-full rounded-full bg-accent/75"
                        style={{
                          width: `${Math.max(3, (entry.count / maxCount) * 100)}%`,
                        }}
                      />
                    </div>
                    <span className="mono w-10 text-right text-[9.5px] tabular text-faint">
                      {formatGas(BigInt(entry.count))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : (
          <div className="rounded-lg border border-line bg-inset px-3 py-2.5 text-[10.5px] leading-relaxed text-faint">
            <span className="inline-flex items-start gap-1.5">
              <Cpu className="mt-0.5 h-3 w-3 shrink-0" />
              This node did not return an opcode trace for the transaction. The
              real gas usage and receipt status are still shown in stage 7.
            </span>
          </div>
        )}

        <div className="rounded-lg border border-line bg-inset px-3 py-2.5 text-[10px] leading-relaxed text-faint">
          The seven-stage pipeline is an educational visualization, not a literal
          representation of the EVM&apos;s fetch-decode-execute cycle. The step
          count, gas and opcode histogram above come directly from the node.
        </div>
      </div>
    </div>
  );
}

function checkIcon(status: CheckResult["status"]) {
  if (status === "passed") {
    return <CheckCircle2 className="h-4 w-4 text-success" />;
  }
  if (status === "failed") {
    return <XCircle className="h-4 w-4 text-danger" />;
  }
  return <CircleSlash2 className="h-4 w-4 text-faint" />;
}

function EventCard({ log }: { log: DecodedLog }) {
  return (
    <div className="rounded-lg border border-line bg-surface-raised px-3 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <FileCode2 className="h-3.5 w-3.5 text-violet" />
          <span className="mono text-[11px] font-semibold text-ink">
            {log.eventName}
          </span>
          <Badge tone="violet">log #{log.logIndex}</Badge>
        </div>
        <AddressChip address={log.address} />
      </div>
      {log.args.length > 0 ? (
        <div className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2">
          {log.args.map((arg) => (
            <div
              key={`${log.logIndex}-${arg.name}`}
              className="flex items-baseline justify-between gap-3 border-t border-line/50 py-1 first:border-0"
            >
              <span className="mono text-[9.5px] text-faint">
                {arg.name}
                <span className="text-faint/70"> : {arg.type}</span>
              </span>
              <span className="mono min-w-0 truncate text-right text-[10px] text-ink">
                {eventArgForDisplay(arg)}
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ChecksStage({ detail }: { detail: TransactionDetail }) {
  const checks = useMemo(() => buildContractChecks(detail), [detail]);

  if (detail.status === "pending") {
    return (
      <div>
        <StageHeader
          index={5}
          title="Contract checks and effects"
          description="Every require(), modifier and state update that the call attempts."
        >
          <Badge tone="warning" dot>
            Pending
          </Badge>
        </StageHeader>
        <div className="px-5 py-4">
          <PendingNotice message="Checks run inside the EVM once the transaction is mined." />
        </div>
      </div>
    );
  }

  return (
    <div>
      <StageHeader
        index={5}
        title="Contract checks and effects"
        description="This stage maps the Solidity source to what happened. Passed checks continue; a failed require reverts the whole call."
      >
        <Badge
          tone={
            detail.status === "failed"
              ? "danger"
              : checks.some((check) => check.status === "failed")
                ? "danger"
                : "success"
          }
          dot
        >
          {detail.status === "failed" ? "Check failed" : "Checks passed"}
        </Badge>
      </StageHeader>
      <div className="space-y-3 px-5 py-4">
        {checks.length === 0 ? (
          <div className="rounded-lg border border-line bg-inset px-3 py-2.5 text-[10.5px] text-faint">
            No SimpleVault require checks are associated with this call.
          </div>
        ) : (
          <ol className="space-y-2">
            {checks.map((check) => (
              <li
                key={check.id}
                className={cn(
                  "flex items-start gap-2.5 rounded-xl border px-3 py-2.5",
                  check.status === "failed"
                    ? "border-danger/20 bg-danger-soft"
                    : check.status === "skipped"
                      ? "border-line bg-inset"
                      : "border-success/15 bg-success-soft/40",
                )}
              >
                <span className="mt-0.5 shrink-0">
                  {checkIcon(check.status)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[11.5px] font-semibold text-ink">
                      {check.label}
                    </p>
                    <Badge
                      tone={
                        check.status === "passed"
                          ? "success"
                          : check.status === "failed"
                            ? "danger"
                            : "neutral"
                      }
                    >
                      {check.status}
                    </Badge>
                  </div>
                  <p className="mono mt-1 break-words text-[10px] text-muted">
                    {check.expression}
                  </p>
                  <p className="mt-1 text-[10.5px] leading-relaxed text-muted">
                    {check.explanation}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}

        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="micro-label">Events emitted</p>
            <span className="text-[9.5px] text-faint">
              {detail.logs.length} decoded from the receipt
            </span>
          </div>
          {detail.logs.length > 0 ? (
            <div className="space-y-2">
              {detail.logs.map((log) => (
                <EventCard key={`${log.logIndex}-${log.address}`} log={log} />
              ))}
            </div>
          ) : (
            <div className="flex items-start gap-2 rounded-lg border border-line bg-inset px-3 py-2.5 text-[10.5px] leading-relaxed text-faint">
              <CircleSlash2 className="mt-0.5 h-3 w-3 shrink-0" />
              {detail.status === "failed"
                ? "No events. Logs are part of state, so the revert discarded them along with every storage write."
                : "No events were emitted by this call."}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface-raised px-3 py-2.5">
          <p className="text-[10.5px] text-muted">
            Read the exact Solidity that produced these checks.
          </p>
          <ButtonLink
            to={`/solidity?fn=${detail.operation === "withdraw" ? "withdraw" : "deposit"}&tx=${detail.hash}`}
            variant="ghost"
            size="sm"
            leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}
          >
            Open function
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}

function StateStage({ detail }: { detail: TransactionDetail }) {
  const success = detail.status === "success";
  if (detail.status === "pending") {
    return (
      <div>
        <StageHeader
          index={6}
          title="State commit"
          description="Successful calls persist storage changes and ETH transfers. Reverts roll everything back except gas."
        >
          <Badge tone="warning" dot>
            Pending
          </Badge>
        </StageHeader>
        <div className="px-5 py-4">
          <PendingNotice message="State changes are read at the block before and after inclusion." />
        </div>
      </div>
    );
  }

  return (
    <div>
      <StageHeader
        index={6}
        title="State commit"
        description="These balances were read directly from the local chain at the blocks before and after this transaction. Successful calls animate to their new values."
      >
        <Badge tone={success ? "success" : "danger"} dot>
          {success ? "Committed" : "Rolled back"}
        </Badge>
      </StageHeader>
      <div className="space-y-3 px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-inset px-3 py-2.5">
          <div className="flex items-center gap-2 text-[10px] text-faint">
            <Database className="h-3.5 w-3.5" />
            <span>
              Before: block{" "}
              <span className="mono text-ink">
                #{Math.max(0, detail.blockNumber - 1)}
              </span>
            </span>
            <ArrowRight className="h-3 w-3" />
            <span>
              After: block{" "}
              <span className="mono text-ink">#{detail.blockNumber}</span>
            </span>
          </div>
          <span className="text-[9.5px] text-faint">
            {detail.accountName ?? shortAddress(detail.from)} · state of tx.from
          </span>
        </div>

        <StateDiff
          state={detail.state}
          success={success}
          fee={detail.fee}
          accountName={detail.accountName}
        />

        <div className="grid gap-2 sm:grid-cols-2">
          <DataField label="Storage mapping" mono>
            deposits[{shortAddress(detail.from)}] ={" "}
            {formatEth(detail.state.after.depositedBalance, 6)} ETH
          </DataField>
          <DataField label="Contract ETH balance" mono>
            {formatEth(detail.state.after.vaultBalance, 6)} ETH
          </DataField>
        </div>

        <div className="rounded-lg border border-line bg-inset px-3 py-2.5 text-[10px] leading-relaxed text-faint">
          State reads use the block tags immediately before and after the
          transaction. The wallet delta includes the gas fee; the vault and
          deposited balances do not.
        </div>
      </div>
    </div>
  );
}

function ReceiptStage({
  detail,
  confirmations,
}: {
  detail: TransactionDetail;
  confirmations: number;
}) {
  const usedPercent =
    detail.gasLimit === 0n
      ? 0
      : Number((detail.gasUsed * 10_000n) / detail.gasLimit) / 100;

  if (detail.status === "pending") {
    return (
      <div>
        <StageHeader
          index={7}
          title="Receipt and finality"
          description="The receipt is the node's signed proof of inclusion, status, gas and logs."
        >
          <Badge tone="warning" dot>
            Pending
          </Badge>
        </StageHeader>
        <div className="px-5 py-4">
          <PendingNotice message="No receipt yet. It appears as soon as the transaction is mined." />
        </div>
      </div>
    );
  }

  return (
    <div>
      <StageHeader
        index={7}
        title="Receipt and finality"
        description="The receipt is the canonical evidence: status, gas used, fee, logs and the block that included the transaction."
      >
        <StatusBadge status={detail.status} />
      </StageHeader>
      <div className="space-y-3 px-5 py-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <DataField label="Status">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 font-semibold",
                detail.status === "success" ? "text-success" : "text-danger",
              )}
            >
              {detail.status === "success" ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <XCircle className="h-3.5 w-3.5" />
              )}
              {detail.status === "success" ? "Success (1)" : "Reverted (0)"}
            </span>
          </DataField>
          <DataField label="Gas used / limit" mono>
            {formatGas(detail.gasUsed)} / {formatGas(detail.gasLimit)}
          </DataField>
          <DataField label="Effective gas price" mono>
            {formatGwei(detail.gasPrice)} gwei
          </DataField>
          <DataField label="Fee paid" mono>
            {formatEth(detail.fee, 7)} ETH
          </DataField>
        </div>

        <div className="rounded-xl border border-line bg-surface-raised px-3.5 py-3">
          <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px]">
            <span className="text-faint">Gas consumed by this transaction</span>
            <span className="mono tabular text-muted">
              {usedPercent.toFixed(1)}% of the limit
            </span>
          </div>
          <ProgressBar
            value={usedPercent}
            tone={detail.status === "success" ? "success" : "danger"}
            label="Gas used against the gas limit"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-faint">
            <span>
              {detail.logs.length} {detail.logs.length === 1 ? "log" : "logs"} ·{" "}
              {confirmations} {confirmations === 1 ? "confirmation" : "confirmations"}
            </span>
            <span>
              Block{" "}
              <Link
                to={`/explorer?block=${detail.blockNumber}`}
                className="mono text-accent hover:text-accent-strong"
              >
                #{detail.blockNumber}
              </Link>{" "}
              · {formatDateTime(detail.blockTimestamp)}
            </span>
          </div>
        </div>

        <div className="grid gap-2">
          <DataField label="Receipt transaction hash" mono>
            <HashChip hash={detail.hash} full />
          </DataField>
          <DataField label="Receipt block hash" mono>
            <HashChip hash={detail.blockHash} full />
          </DataField>
        </div>

        <div
          className={cn(
            "rounded-lg border px-3 py-2.5 text-[10.5px] leading-relaxed",
            detail.status === "success"
              ? "border-success/20 bg-success-soft text-muted"
              : "border-danger/20 bg-danger-soft text-muted",
          )}
        >
          {detail.status === "success"
            ? "Receipt status 1 confirms the call did not revert. The gas charged is real, even though this private chain uses test ETH."
            : "Receipt status 0 confirms the call reverted. Gas was still charged for all work performed before the revert."}
        </div>

        <div className="flex flex-wrap gap-2">
          <ButtonLink
            to={`/explorer?tx=${detail.hash}`}
            size="sm"
            variant="secondary"
            leftIcon={<ReceiptText className="h-3.5 w-3.5" />}
          >
            Open full receipt in explorer
          </ButtonLink>
          <ButtonLink
            to={`/solidity?tx=${detail.hash}&fn=${detail.operation === "withdraw" ? "withdraw" : "deposit"}`}
            size="sm"
            variant="ghost"
            leftIcon={<FileCode2 className="h-3.5 w-3.5" />}
          >
            Compare with Solidity
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}

function TracePicker({
  transactions,
  loading,
  error,
  onRetry,
}: {
  transactions: TransactionSummary[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Execution visualizer"
        title="Follow a real transaction through the EVM."
        description="Pick any vault transaction and inspect its signature, block, opcode trace, contract checks, state change and receipt. The seven stages are an educational model; every value is read from the local chain."
        badge={
          <Badge tone="accent" dot>
            7-stage pipeline · real data
          </Badge>
        }
        actions={
          <ButtonLink
            to="/simulator?account=alice&action=deposit&amount=0.5"
            variant="primary"
            leftIcon={<Play className="h-4 w-4" />}
          >
            Create a transaction
          </ButtonLink>
        }
      />

      <section className="panel lab-grid overflow-hidden">
        <div className="border-b border-line px-5 py-4">
          <p className="micro-label">Select a transaction</p>
          <h2 className="mt-1 text-[15px] font-semibold text-ink">
            Recent vault activity
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted">
            A trace is built from an actual transaction hash. EtherSim never
            fabricates execution steps or gas values.
          </p>
        </div>
        {error ? (
          <div className="p-5">
            <DataError message={error} onRetry={onRetry} />
          </div>
        ) : loading ? (
          <div className="space-y-2 p-5">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-14 w-full" />
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <EmptyState
            icon={Cpu}
            title="No transactions to trace yet"
            description="Make a deposit or run a revert experiment in the simulator, then return here to follow it through the seven stages."
            action={
              <ButtonLink
                to="/simulator?account=alice&action=deposit&amount=0.5"
                variant="primary"
                size="sm"
              >
                Open simulator
              </ButtonLink>
            }
          />
        ) : (
          <div>
            {transactions.map((tx) => {
              const amount =
                tx.operation === "withdraw"
                  ? (() => {
                      try {
                        return BigInt(tx.functionArgs[0]?.value ?? "0");
                      } catch {
                        return 0n;
                      }
                    })()
                  : tx.value;
              const isDeposit = tx.operation === "deposit";
              const Icon = isDeposit
                ? ArrowDownToLine
                : tx.operation === "withdraw"
                  ? ArrowUpFromLine
                  : Layers;
              return (
                <Link
                  key={tx.hash}
                  to={`/visualizer?tx=${tx.hash}`}
                  className="group flex items-center gap-3 border-t border-line/70 px-5 py-3 first:border-t-0 hover:bg-elevated/40"
                >
                  <StatusBadge status={tx.status} />
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
                      isDeposit
                        ? "bg-success-soft text-success"
                        : "bg-violet-soft text-violet",
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-medium text-ink">
                      {isDeposit
                        ? "Deposit"
                        : tx.operation === "withdraw"
                          ? "Withdrawal"
                          : tx.functionName}
                      {tx.accountName ? (
                        <span className="font-normal text-muted">
                          {" "}
                          · {tx.accountName}
                        </span>
                      ) : null}
                    </p>
                    <p className="mono truncate text-[9.5px] text-faint">
                      {tx.hash}
                    </p>
                  </div>
                  <div className="hidden text-right sm:block">
                    <p className="mono text-[10.5px] tabular text-muted">
                      {formatEth(amount, 5)} ETH
                    </p>
                    <p className="text-[9px] text-faint">block #{tx.blockNumber}</p>
                  </div>
                  <div className="hidden text-right md:block">
                    <p className="text-[10px] text-muted">
                      {formatRelativeTime(tx.timestamp)}
                    </p>
                    <p className="mono text-[9px] text-faint">
                      {formatGas(tx.gasUsed)} gas
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid gap-3 md:grid-cols-3">
        {[
          {
            title: "What is real",
            body: "Transaction fields, block hashes, gas, opcode counts, logs, state and reverts all come from the local Hardhat node.",
          },
          {
            title: "What is modeled",
            body: "The seven stages group the raw evidence into a teaching narrative. The EVM does not literally pause between these stages.",
          },
          {
            title: "What to look for",
            body: "Compare a successful deposit with a reverted call: storage and logs disappear on failure, while gas is still paid.",
          },
        ].map((item) => (
          <div key={item.title} className="panel p-4">
            <p className="text-[12px] font-semibold text-ink">{item.title}</p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              {item.body}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function TraceView({ hash }: { hash: string }) {
  const { blockNumber: latestBlock, deployment } = useLab();
  const { reduceMotion } = useTheme();
  const { detail, loading, error, trace, traceLoading, refresh } =
    useTransactionDetail(hash);
  const [selectedStage, setSelectedStage] = useState<StageKey>("state");
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!detail) return;
    if (detail.status === "pending") {
      setSelectedStage("broadcast");
    } else if (detail.status === "failed") {
      setSelectedStage("checks");
    } else {
      setSelectedStage("state");
    }
  }, [detail?.hash, detail?.status]);

  useEffect(() => {
    if (!playing) return;
    const index = STAGE_ORDER.indexOf(selectedStage);
    if (index >= STAGE_ORDER.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(
      () => setSelectedStage(STAGE_ORDER[index + 1]),
      reduceMotion ? 160 : 900,
    );
    return () => window.clearTimeout(timer);
  }, [playing, selectedStage, reduceMotion]);

  const checks = useMemo(
    () => (detail ? buildContractChecks(detail) : []),
    [detail],
  );

  const stages: StageDefinition[] = useMemo(() => {
    const failed = detail?.status === "failed";
    const pending = detail?.status === "pending";
    const hasFailedCheck = checks.some(
      (check) => check.status === "failed",
    );
    return [
      {
        key: "sign",
        number: 1,
        title: "Sign",
        subtitle: "Signature, nonce, calldata",
        icon: Signature,
        state: "complete",
      },
      {
        key: "broadcast",
        number: 2,
        title: "Broadcast",
        subtitle: "JSON-RPC to Hardhat",
        icon: Radio,
        state: "complete",
      },
      {
        key: "block",
        number: 3,
        title: "Block",
        subtitle: "Inclusion and parent hash",
        icon: Layers,
        state: pending ? "pending" : "complete",
      },
      {
        key: "execute",
        number: 4,
        title: "EVM",
        subtitle: "Opcodes, gas and halt",
        icon: Cpu,
        state: pending ? "pending" : failed ? "failed" : "complete",
      },
      {
        key: "checks",
        number: 5,
        title: "Checks",
        subtitle: "require() and effects",
        icon: ShieldCheck,
        state: pending
          ? "pending"
          : failed
            ? hasFailedCheck
              ? "failed"
              : "skipped"
            : "complete",
      },
      {
        key: "state",
        number: 6,
        title: "State",
        subtitle: "Storage and balances",
        icon: Database,
        state: pending ? "pending" : failed ? "reverted" : "complete",
      },
      {
        key: "receipt",
        number: 7,
        title: "Receipt",
        subtitle: "Gas, logs, finality",
        icon: ReceiptText,
        state: pending ? "pending" : "complete",
      },
    ];
  }, [detail, checks]);

  if (loading && detail === null) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow="Execution visualizer"
          title="Loading transaction…"
          description="Reading the transaction, receipt, state and opcode trace from the local node."
        />
        <Skeleton className="h-28 w-full" />
        <div className="grid gap-5 xl:grid-cols-[330px_minmax(0,1fr)]">
          <Skeleton className="h-96 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  if (error || detail === null) {
    return (
      <div className="space-y-5">
        <PageHeader
          eyebrow="Execution visualizer"
          title="Transaction not available"
          description="EtherSim could not load this hash from the local chain."
          actions={
            <ButtonLink to="/visualizer" variant="secondary">
              Choose another transaction
            </ButtonLink>
          }
        />
        <DataError
          message={
            error ??
            "The transaction was not found. A reset may have cleared this block height."
          }
          onRetry={refresh}
        />
      </div>
    );
  }

  const selected = stages.find((stage) => stage.key === selectedStage) ?? stages[0];
  const confirmations =
    latestBlock !== null
      ? Math.max(1, latestBlock - detail.blockNumber + 1)
      : 1;
  const pending = detail.status === "pending";
  const failed = detail.status === "failed";
  const amount = transactionAmountWei(detail);
  const displayTo = detail.to
    ? detail.to.toLowerCase() === deployment.contract.address.toLowerCase()
      ? `${deployment.contract.name} · ${shortAddress(detail.to)}`
      : shortAddress(detail.to)
    : "Contract creation";

  const stageStatusMeta: Record<
    StageState,
    { label: string; className: string }
  > = {
    complete: {
      label: "Complete",
      className: "text-success",
    },
    failed: {
      label: "Failed",
      className: "text-danger",
    },
    reverted: {
      label: "Rolled back",
      className: "text-warning",
    },
    skipped: {
      label: "Not reached",
      className: "text-faint",
    },
    pending: {
      label: "Pending",
      className: "text-warning",
    },
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Execution visualizer"
        title={transactionTitle(detail)}
        description={
          <>
            Transaction{" "}
            <span className="mono text-[11.5px] text-ink">
              {shortHash(detail.hash)}
            </span>{" "}
            on {deployment.contract.name}. Follow the evidence from signature to
            receipt, then compare a new run with the same contract.
          </>
        }
        badge={
          <>
            <StatusBadge status={detail.status} />
            <Badge tone="accent" dot>
              Educational pipeline · real data
            </Badge>
          </>
        }
        actions={
          <>
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                setPlaying(false);
                setSelectedStage("sign");
                setPlaying(true);
              }}
              leftIcon={<Play className="h-3.5 w-3.5" />}
            >
              {playing ? "Replaying…" : "Replay pipeline"}
            </Button>
            <ButtonLink
              to={`/explorer?tx=${detail.hash}`}
              variant="ghost"
              size="md"
              leftIcon={<ExternalLink className="h-3.5 w-3.5" />}
            >
              Explorer
            </ButtonLink>
            <ButtonLink
              to="/simulator?account=alice&action=deposit&amount=0.5"
              variant="primary"
              size="md"
              leftIcon={<ArrowDownToLine className="h-3.5 w-3.5" />}
            >
              New simulation
            </ButtonLink>
          </>
        }
      />

      <section className="panel overflow-hidden">
        <div className="grid gap-x-5 gap-y-3 px-5 py-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto_auto]">
          <div className="min-w-0">
            <p className="micro-label">Transaction hash</p>
            <div className="mt-1">
              <HashChip hash={detail.hash} />
            </div>
          </div>
          <div className="min-w-0">
            <p className="micro-label">Route</p>
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[10.5px] text-muted">
              <span className="mono">{shortAddress(detail.from)}</span>
              <ArrowRight className="h-3 w-3 text-faint" />
              <span className="truncate">{displayTo}</span>
            </p>
          </div>
          <div>
            <p className="micro-label">Block</p>
            <Link
              to={`/explorer?block=${detail.blockNumber}`}
              className="mono mt-1 inline-flex text-[11px] tabular text-accent hover:text-accent-strong"
            >
              #{detail.blockNumber}
            </Link>
          </div>
          <div>
            <p className="micro-label">Value · gas used</p>
            <p className="mono mt-1 text-[11px] tabular text-muted">
              {formatEth(amount, 6)} ETH · {formatGas(detail.gasUsed)}
            </p>
          </div>
        </div>
        {pending ? (
          <div className="border-t border-line px-5 py-3">
            <PendingNotice message="The visualizer is polling the local node for a receipt. Stages 3–7 unlock when the block is mined." />
          </div>
        ) : null}
      </section>

      <div className="grid gap-5 xl:grid-cols-[330px_minmax(0,1fr)]">
        <aside className="min-w-0">
          <section className="panel overflow-hidden xl:sticky xl:top-[78px]">
            <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
              <div>
                <p className="micro-label">Pipeline</p>
                <p className="mt-0.5 text-[10px] text-faint">
                  Select a stage to inspect
                </p>
              </div>
              <Badge tone={failed ? "danger" : pending ? "warning" : "success"} dot>
                {failed ? "Reverted" : pending ? "Pending" : "Confirmed"}
              </Badge>
            </div>
            <nav aria-label="Execution stages" className="p-2">
              <ol className="space-y-0.5">
                {stages.map((stage) => {
                  const Icon = stage.icon;
                  const active = stage.key === selectedStage;
                  const status = stageStatusMeta[stage.state];
                  return (
                    <li key={stage.key}>
                      <button
                        type="button"
                        onClick={() => {
                          setPlaying(false);
                          setSelectedStage(stage.key);
                        }}
                        aria-current={active ? "step" : undefined}
                        className={cn(
                          "group flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50",
                          active
                            ? "bg-accent-soft ring-1 ring-accent/20"
                            : "hover:bg-elevated/60",
                        )}
                      >
                        <span
                          className={cn(
                            "mono flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-[9.5px] font-semibold",
                            active
                              ? "border-accent/30 bg-surface text-accent"
                              : "border-line bg-inset text-faint",
                          )}
                        >
                          {stage.number}
                        </span>
                        <span className="flex min-w-0 flex-1 items-center gap-2">
                          <Icon
                            className={cn(
                              "h-3.5 w-3.5 shrink-0",
                              active ? "text-accent" : "text-faint",
                            )}
                          />
                          <span className="min-w-0">
                            <span
                              className={cn(
                                "block text-[11.5px] font-medium",
                                active ? "text-ink" : "text-muted",
                              )}
                            >
                              {stage.title}
                            </span>
                            <span className="block truncate text-[9.5px] text-faint">
                              {stage.subtitle}
                            </span>
                          </span>
                        </span>
                        <span
                          className={cn(
                            "shrink-0 text-[9px] font-medium",
                            status.className,
                          )}
                        >
                          {stage.state === "complete" ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : stage.state === "failed" ? (
                            <XCircle className="h-3.5 w-3.5" />
                          ) : stage.state === "reverted" ? (
                            <RotateCcw className="h-3.5 w-3.5" />
                          ) : stage.state === "pending" ? (
                            <Clock className="h-3.5 w-3.5" />
                          ) : (
                            <CircleSlash2 className="h-3.5 w-3.5" />
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>
            <div className="border-t border-line bg-surface-raised px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[9.5px] text-faint">
                  {failed ? "A revert still pays gas" : "All stages shown"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStage("sign");
                    setPlaying(true);
                  }}
                  className="inline-flex items-center gap-1 text-[10px] font-medium text-accent hover:text-accent-strong"
                >
                  <Play className="h-3 w-3" />
                  {playing ? "Restart" : "Replay"}
                </button>
              </div>
            </div>
          </section>

          <div className="mt-3 rounded-xl border border-line bg-surface px-3 py-2.5 text-[10px] leading-relaxed text-faint">
            <span className="inline-flex items-start gap-1.5">
              <CircleAlert className="mt-0.5 h-3 w-3 shrink-0" />
              The seven stages are an educational model. The raw transaction,
              trace, checks derived from state, logs and gas are real.
            </span>
          </div>
        </aside>

        <section className="panel min-w-0 overflow-hidden">
          <motion.div
            key={selectedStage}
            initial={reduceMotion ? false : { opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            {selected.key === "sign" ? (
              <SignStage detail={detail} />
            ) : selected.key === "broadcast" ? (
              <BroadcastStage detail={detail} />
            ) : selected.key === "block" ? (
              <BlockStage detail={detail} confirmations={confirmations} />
            ) : selected.key === "execute" ? (
              <ExecuteStage
                detail={detail}
                trace={trace}
                traceLoading={traceLoading}
              />
            ) : selected.key === "checks" ? (
              <ChecksStage detail={detail} />
            ) : selected.key === "state" ? (
              <StateStage detail={detail} />
            ) : (
              <ReceiptStage detail={detail} confirmations={confirmations} />
            )}
          </motion.div>
        </section>
      </div>
    </div>
  );
}

export function Visualizer() {
  const [searchParams] = useSearchParams();
  const txHash = searchParams.get("tx");
  const history = useChainHistory();

  if (txHash) {
    return <TraceView hash={txHash} />;
  }

  return (
    <TracePicker
      transactions={history.data?.transactions ?? []}
      loading={history.loading}
      error={history.error}
      onRetry={history.refresh}
    />
  );
}
