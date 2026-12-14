import {
  Activity,
  ArrowDownToLine,
  ArrowUpFromLine,
  MoveRight,
} from "lucide-react";
import { Link } from "react-router-dom";

import { useChainHistory } from "../../hooks/useLabData";
import type { TransactionSummary } from "../../types";
import {
  formatEth,
  formatGas,
  formatRelativeTime,
  shortHash,
} from "../../utils/format";
import { StatusBadge } from "../ui/Badge";
import { ButtonLink } from "../ui/Button";
import { Card, CardBody, CardHeader } from "../ui/Card";
import { EmptyState, DataError, SkeletonRows } from "../ui/States";

function transactionAmount(tx: TransactionSummary): bigint {
  if (tx.operation === "withdraw") {
    const raw = tx.functionArgs[0]?.value;
    return raw !== undefined ? BigInt(raw) : 0n;
  }
  return tx.value;
}

function ActivityRow({ tx }: { tx: TransactionSummary }) {
  const isDeposit = tx.operation === "deposit";
  const Icon = isDeposit ? ArrowDownToLine : ArrowUpFromLine;
  const amount = transactionAmount(tx);

  return (
    <Link
      to={`/explorer?tx=${tx.hash}`}
      className="grid grid-cols-[78px_minmax(0,1fr)_86px] items-center gap-2.5 border-t border-line/70 px-5 py-2.5 transition-colors hover:bg-elevated/40 sm:grid-cols-[78px_minmax(0,1fr)_100px_86px_80px]"
      title={`Open transaction ${tx.hash}`}
    >
      <StatusBadge status={tx.status} />
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          className={
            isDeposit
              ? "flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-success-soft text-success"
              : "flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-violet-soft text-violet"
          }
        >
          <Icon className="h-3 w-3" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[11.5px] font-medium text-ink">
            {isDeposit ? "Deposit" : tx.operation === "withdraw" ? "Withdrawal" : tx.functionName}
            {tx.accountName ? (
              <span className="font-normal text-muted"> · {tx.accountName}</span>
            ) : null}
          </p>
          <p className="mono truncate text-[9.5px] text-faint">
            {shortHash(tx.hash)}
          </p>
        </div>
      </div>
      <div className="text-right">
        <p
          className={
            tx.status === "failed"
              ? "mono text-[10.5px] tabular text-faint line-through decoration-danger/40"
              : isDeposit
                ? "mono text-[10.5px] tabular text-success"
                : "mono text-[10.5px] tabular text-violet"
          }
        >
          {isDeposit ? "+" : "−"}
          {formatEth(amount, 4)}
        </p>
        <p className="text-[9px] text-faint">
          {tx.status === "failed" ? "attempted" : "ETH"}
        </p>
      </div>
      <div className="hidden text-right sm:block">
        <p className="mono text-[10px] tabular text-muted">
          {formatGas(tx.gasUsed)}
        </p>
        <p className="text-[9px] text-faint">gas</p>
      </div>
      <div className="hidden text-right sm:block">
        <p className="text-[10px] text-muted">
          {formatRelativeTime(tx.timestamp)}
        </p>
        <p className="mono text-[9px] text-faint">#{tx.blockNumber}</p>
      </div>
    </Link>
  );
}

export function RecentActivity() {
  const { data, loading, error, refresh } = useChainHistory();
  const transactions =
    data?.transactions.filter((tx) => !tx.isDeployment).slice(0, 6) ?? [];

  return (
    <Card>
      <CardHeader
        title="Recent activity"
        eyebrow="On-chain history"
        description="Every deposit, withdrawal and reverted attempt sent to SimpleVault."
        icon={<Activity className="h-4 w-4" />}
        action={
          <ButtonLink
            to="/explorer"
            variant="ghost"
            size="sm"
            rightIcon={<MoveRight className="h-3.5 w-3.5" />}
          >
            Explorer
          </ButtonLink>
        }
      />
      <CardBody className="px-0 pb-0">
        {error ? (
          <div className="px-5 pb-4">
            <DataError message={error} onRetry={refresh} />
          </div>
        ) : loading ? (
          <div className="px-5 pb-4">
            <SkeletonRows rows={4} />
          </div>
        ) : transactions.length === 0 ? (
          <EmptyState
            compact
            icon={Activity}
            title="No vault transactions yet"
            description="The chain is live and the vault is empty. Open the simulator to make the first deposit."
            action={
              <ButtonLink
                to="/simulator?account=alice&action=deposit&amount=0.5"
                variant="primary"
                size="sm"
              >
                Make a deposit
              </ButtonLink>
            }
          />
        ) : (
          <>
            <div className="hidden grid-cols-[78px_minmax(0,1fr)_100px_86px_80px] gap-2.5 border-y border-line bg-inset/60 px-5 py-2 sm:grid">
              <span className="micro-label">Status</span>
              <span className="micro-label">Transaction</span>
              <span className="micro-label text-right">Amount</span>
              <span className="micro-label text-right">Gas</span>
              <span className="micro-label text-right">Age</span>
            </div>
            {transactions.map((tx) => (
              <ActivityRow key={tx.hash} tx={tx} />
            ))}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface-raised px-5 py-2.5 text-[10px] text-faint">
              <span>
                Showing {transactions.length} of{" "}
                {(data?.transactions.filter((tx) => !tx.isDeployment).length ??
                  0).toLocaleString()}{" "}
                vault transactions
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="live-dot" aria-hidden="true" />
                Live from JSON-RPC
              </span>
            </div>
          </>
        )}
      </CardBody>
    </Card>
  );
}
