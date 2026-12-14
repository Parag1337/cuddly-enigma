import {
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  CircleAlert,
  CircleX,
  ExternalLink,
  Loader2,
  Radio,
  ReceiptText,
  ShieldCheck,
} from "lucide-react";
import type { ReactNode } from "react";

import type { TransactionDetail } from "../../types";
import { cn } from "../../utils/cn";
import {
  formatEth,
  formatGas,
  formatTimestamp,
  shortAddress,
} from "../../utils/format";
import { Badge, StatusBadge } from "../ui/Badge";
import { Button, ButtonLink } from "../ui/Button";
import { HashChip } from "../ui/AddressChip";
import { Notice } from "../ui/Notice";

export type TransactionPhase =
  | "signing"
  | "pending"
  | "confirmed"
  | "failed"
  | "error";

export interface SubmissionState {
  phase: TransactionPhase;
  action: "deposit" | "withdraw";
  amountWei: bigint;
  hash: string | null;
  from: string;
  error: string | null;
  detail: TransactionDetail | null;
}

interface TransactionLifecycleProps {
  submission: SubmissionState;
  onDismiss: () => void;
}

function TimelineStep({
  status,
  title,
  description,
  children,
  last = false,
}: {
  status: "done" | "active" | "failed" | "waiting";
  title: string;
  description: string;
  children?: ReactNode;
  last?: boolean;
}) {
  const icon = (() => {
    if (status === "done") return <CheckCircle2 className="h-3.5 w-3.5" />;
    if (status === "active")
      return <Loader2 className="h-3.5 w-3.5 animate-spin" />;
    if (status === "failed") return <CircleX className="h-3.5 w-3.5" />;
    return <span className="h-1.5 w-1.5 rounded-full bg-faint" />;
  })();

  return (
    <li className="relative flex gap-3 pb-4 last:pb-0">
      {!last ? (
        <span className="absolute left-[10px] top-6 h-[calc(100%-20px)] w-px bg-line" />
      ) : null}
      <span
        className={cn(
          "relative z-[1] mt-0.5 flex h-[21px] w-[21px] shrink-0 items-center justify-center rounded-full border",
          status === "done" &&
            "border-success/25 bg-success-soft text-success",
          status === "active" && "border-accent/30 bg-accent-soft text-accent",
          status === "failed" && "border-danger/25 bg-danger-soft text-danger",
          status === "waiting" && "border-line bg-surface text-faint",
        )}
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "text-[12px] font-medium",
            status === "waiting" ? "text-faint" : "text-ink",
          )}
        >
          {title}
        </p>
        <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">
          {description}
        </p>
        {children ? <div className="mt-1.5">{children}</div> : null}
      </div>
    </li>
  );
}

function formatSignedDelta(delta: bigint): string {
  if (delta === 0n) return "0 ETH";
  return delta > 0n
    ? `+${formatEth(delta, 6)} ETH`
    : `−${formatEth(-delta, 6)} ETH`;
}

function DeltaRow({
  label,
  delta,
  changed,
}: {
  label: string;
  delta: bigint;
  changed: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line/60 py-1.5 first:border-0">
      <span className="text-[10.5px] text-muted">{label}</span>
      <span
        className={cn(
          "mono text-[10.5px] tabular",
          !changed
            ? "text-faint"
            : delta > 0n
              ? "text-success"
              : "text-ink",
        )}
      >
        {formatSignedDelta(delta)}
      </span>
    </div>
  );
}

export function TransactionLifecycle({
  submission,
  onDismiss,
}: TransactionLifecycleProps) {
  const { phase, detail, action, amountWei, hash, error } = submission;
  const isBusy = phase === "signing" || phase === "pending";
  const isFinal = phase === "confirmed" || phase === "failed";
  const isDeposit = action === "deposit";
  const Icon = isDeposit ? ArrowDownToLine : ArrowUpFromLine;

  const signingStatus =
    phase === "signing" ? "active" : phase === "error" ? "failed" : "done";
  const broadcastStatus =
    phase === "signing"
      ? "waiting"
      : phase === "pending"
        ? "active"
        : phase === "error"
          ? "failed"
          : "done";
  const minedStatus =
    phase === "signing" || phase === "pending"
      ? "waiting"
      : phase === "confirmed"
        ? "done"
        : phase === "failed"
          ? "failed"
          : "failed";

  const contractUnchanged =
    detail !== null &&
    detail.state.before.vaultBalance === detail.state.after.vaultBalance &&
    detail.state.before.depositedBalance ===
      detail.state.after.depositedBalance;

  return (
    <section
      className={cn(
        "panel overflow-hidden",
        phase === "confirmed" && "border-success/25",
        phase === "failed" && "border-danger/25",
        phase === "error" && "border-danger/25",
      )}
      aria-live="polite"
      aria-busy={isBusy}
    >
      <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
              phase === "confirmed"
                ? "bg-success-soft text-success"
                : phase === "failed" || phase === "error"
                  ? "bg-danger-soft text-danger"
                  : "bg-accent-soft text-accent",
            )}
          >
            {isBusy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : phase === "confirmed" ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : phase === "failed" || phase === "error" ? (
              <CircleAlert className="h-4 w-4" />
            ) : (
              <ReceiptText className="h-4 w-4" />
            )}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[14px] font-semibold tracking-tight text-ink">
                {phase === "signing"
                  ? "Signing in your browser"
                  : phase === "pending"
                    ? "Transaction submitted"
                    : phase === "confirmed"
                      ? `${isDeposit ? "Deposit" : "Withdrawal"} confirmed`
                      : phase === "failed"
                        ? "Transaction reverted"
                        : "Transaction failed"}
              </h2>
              {isFinal && detail ? (
                <StatusBadge status={detail.status} />
              ) : isBusy ? (
                <Badge tone="warning" dot>
                  Pending
                </Badge>
              ) : null}
            </div>
            <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
              {phase === "signing"
                ? `The local ${action}() call is being signed with the selected Hardhat key.`
                : phase === "pending"
                  ? "Accepted by the JSON-RPC node. Hardhat automine is mining it now."
                  : phase === "confirmed"
                    ? `A real ${action} of ${formatEth(amountWei, 6)} ETH was mined and committed.`
                    : phase === "failed"
                      ? "The EVM reverted. State changes were rolled back, but the sender still paid gas."
                      : "The transaction never reached the chain. Nothing was mined or charged."}
            </p>
          </div>
        </div>
        {!isBusy ? (
          <Button variant="ghost" size="sm" onClick={onDismiss}>
            New transaction
          </Button>
        ) : null}
      </header>

      <div className="px-5 py-4">
        <ol>
          <TimelineStep
            status={signingStatus}
            title="Signed locally"
            description={
              submission.from
                ? `EIP-1559 transaction signed by ${shortAddress(submission.from)}. No browser wallet extension is required in this lab.`
                : "A local Hardhat account signs the transaction."
            }
          />
          <TimelineStep
            status={broadcastStatus}
            title="Broadcast over JSON-RPC"
            description="The raw transaction is submitted with a fixed gas limit so intentionally reverting calls are still mined."
          >
            {hash ? <HashChip hash={hash} /> : null}
          </TimelineStep>
          <TimelineStep
            status={minedStatus}
            title="Included in a block"
            description={
              phase === "pending"
                ? "Waiting for the receipt…"
                : detail
                  ? `Mined in block #${detail.blockNumber} at ${formatTimestamp(detail.blockTimestamp)}.`
                  : phase === "error"
                    ? "The node rejected the transaction before inclusion."
                    : "The node has not returned a receipt."
            }
            last
          >
            {detail ? (
              <div className="inline-flex items-center gap-1.5 rounded-md border border-line bg-inset px-2 py-1 text-[10px] text-muted">
                <Radio className="h-3 w-3 text-success" />
                {formatGas(detail.gasUsed)} gas used ·{" "}
                {formatEth(detail.fee, 6)} ETH fee
              </div>
            ) : null}
          </TimelineStep>
        </ol>

        {phase === "error" && error ? (
          <Notice tone="danger" title="Broadcast error" className="mt-4">
            {error}
          </Notice>
        ) : null}

        {phase === "failed" && detail ? (
          <div className="mt-4 rounded-xl border border-danger/20 bg-danger-soft p-3.5">
            <div className="flex items-start gap-2.5">
              <CircleX className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-ink">
                  Revert reason from the contract
                </p>
                <p className="mono mt-1 break-words text-[11px] leading-relaxed text-danger">
                  {detail.revertReason ??
                    "Execution reverted. Review the contract checks and the revert lab."}
                </p>
                {contractUnchanged ? (
                  <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">
                    Vault and deposited balances are unchanged. The only wallet
                    change is the gas fee.
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        {isFinal && detail ? (
          <>
            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              <div className="rounded-lg border border-line bg-inset px-3 py-2">
                <p className="text-[9px] uppercase tracking-[0.1em] text-faint">
                  Block
                </p>
                <p className="mono mt-0.5 text-[11.5px] tabular text-ink">
                  #{detail.blockNumber}
                </p>
              </div>
              <div className="rounded-lg border border-line bg-inset px-3 py-2">
                <p className="text-[9px] uppercase tracking-[0.1em] text-faint">
                  Gas used
                </p>
                <p className="mono mt-0.5 text-[11.5px] tabular text-ink">
                  {formatGas(detail.gasUsed)}{" "}
                  <span className="text-faint">
                    / {formatGas(detail.gasLimit)}
                  </span>
                </p>
              </div>
              <div className="rounded-lg border border-line bg-inset px-3 py-2">
                <p className="text-[9px] uppercase tracking-[0.1em] text-faint">
                  Fee paid
                </p>
                <p className="mono mt-0.5 text-[11.5px] tabular text-ink">
                  {formatEth(detail.fee, 7)} ETH
                </p>
              </div>
            </div>

            <div className="mt-3 rounded-lg border border-line bg-surface-raised px-3.5 py-2">
              <div className="flex items-center gap-1.5 pb-1">
                <Icon className="h-3 w-3 text-muted" />
                <p className="micro-label">Observed state change</p>
              </div>
              <DeltaRow
                label="Sender wallet"
                delta={
                  detail.state.after.walletBalance -
                  detail.state.before.walletBalance
                }
                changed={
                  detail.state.before.walletBalance !==
                  detail.state.after.walletBalance
                }
              />
              <DeltaRow
                label="Vault contract balance"
                delta={
                  detail.state.after.vaultBalance -
                  detail.state.before.vaultBalance
                }
                changed={
                  detail.state.before.vaultBalance !==
                  detail.state.after.vaultBalance
                }
              />
              <DeltaRow
                label="Sender deposited balance"
                delta={
                  detail.state.after.depositedBalance -
                  detail.state.before.depositedBalance
                }
                changed={
                  detail.state.before.depositedBalance !==
                  detail.state.after.depositedBalance
                }
              />
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <ButtonLink
                to={`/visualizer?tx=${detail.hash}`}
                variant="primary"
                size="sm"
                rightIcon={<ExternalLink className="h-3.5 w-3.5" />}
              >
                Open execution visualizer
              </ButtonLink>
              <ButtonLink
                to={`/explorer?tx=${detail.hash}`}
                variant="secondary"
                size="sm"
              >
                Inspect in explorer
              </ButtonLink>
              <ButtonLink
                to={`/solidity?fn=${detail.operation === "withdraw" ? "withdraw" : "deposit"}&tx=${detail.hash}`}
                variant="ghost"
                size="sm"
                leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}
              >
                Read the contract
              </ButtonLink>
            </div>
          </>
        ) : null}

        {isBusy ? (
          <div className="mt-4 flex items-center gap-2 text-[10.5px] text-faint">
            <Loader2 className="h-3 w-3 animate-spin" />
            You can stay on this page. The result appears here as soon as the
            local node mines the transaction.
          </div>
        ) : null}
      </div>
    </section>
  );
}
