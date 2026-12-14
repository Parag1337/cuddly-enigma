import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  Blocks,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  ExternalLink,
  Filter,
  Fuel,
  Hash,
  Layers,
  Loader2,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import {
  useCallback,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { Link, useSearchParams } from "react-router-dom";

import { BlockInspector } from "../components/explorer/BlockInspector";
import { TransactionInspector } from "../components/explorer/TransactionInspector";
import { AddressChip } from "../components/ui/AddressChip";
import { Badge, StatusBadge } from "../components/ui/Badge";
import { Button, ButtonLink } from "../components/ui/Button";
import { PageHeader } from "../components/ui/PageHeader";
import { Tabs } from "../components/ui/Tabs";
import { DataError, EmptyState, Skeleton } from "../components/ui/States";
import { RPC_URL, baseDeployment } from "../config/deployment";
import { useLab } from "../context/LabContext";
import {
  useBlocksPage,
  useTransactionsPage,
} from "../hooks/useLabData";
import { classifyHash } from "../services/chain";
import type {
  BlockSummary,
  TransactionSummary,
  UserId,
} from "../types";
import { cn } from "../utils/cn";
import {
  formatDateTime,
  formatEth,
  formatGas,
  formatInteger,
  formatRelativeTime,
  shortAddress,
} from "../utils/format";

type ExplorerTab = "blocks" | "transactions";

const PAGE_SIZE = 10;

const knownAddresses = new Map<string, { label: string; userId?: UserId }>([
  [
    baseDeployment.contract.address.toLowerCase(),
    { label: baseDeployment.contract.name },
  ],
  [
    baseDeployment.accounts.deployer.address.toLowerCase(),
    { label: "Deployer" },
  ],
  ...baseDeployment.accounts.users.map(
    (user) =>
      [
        user.address.toLowerCase(),
        { label: user.name, userId: user.id as UserId },
      ] as const,
  ),
]);

function labelForAddress(address: string): {
  label: string;
  userId?: UserId;
} {
  return (
    knownAddresses.get(address.toLowerCase()) ?? {
      label: shortAddress(address),
    }
  );
}

function isAddress(value: string): boolean {
  return /^0x[0-9a-fA-F]{40}$/.test(value);
}

function isHash(value: string): boolean {
  return /^0x[0-9a-fA-F]{64}$/.test(value);
}

function operationAmount(tx: TransactionSummary): bigint {
  if (tx.operation !== "withdraw") return tx.value;
  try {
    return BigInt(
      tx.functionArgs.find((arg) => arg.name === "amount")?.value ?? "0",
    );
  } catch {
    return 0n;
  }
}

function Pagination({
  page,
  totalPages,
  totalItems,
  label,
  onPage,
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  label: string;
  onPage: (page: number) => void;
}) {
  if (totalItems === 0) return null;
  const start = (page - 1) * PAGE_SIZE + 1;
  const end = Math.min(totalItems, page * PAGE_SIZE);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
      <p className="text-[10px] text-faint">
        Showing <span className="mono text-muted">{start}</span>–
        <span className="mono text-muted">{end}</span> of{" "}
        <span className="mono text-muted">{formatInteger(totalItems)}</span>{" "}
        {label}
      </p>
      <div className="flex items-center gap-1.5">
        <Button
          size="sm"
          variant="secondary"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
        >
          Previous
        </Button>
        <span className="mono px-1.5 text-[10px] tabular text-faint">
          {page} / {totalPages}
        </span>
        <Button
          size="sm"
          variant="secondary"
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
          rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
        >
          Next
        </Button>
      </div>
    </div>
  );
}

function TableLoading({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-2 p-4">
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-11 w-full" />
      ))}
    </div>
  );
}

function BlockTable({
  page,
  onPage,
  onOpenBlock,
}: {
  page: number;
  onPage: (page: number) => void;
  onOpenBlock: (number: number) => void;
}) {
  const { data, loading, error, refresh } = useBlocksPage(page, PAGE_SIZE);

  if (error) {
    return (
      <div className="p-4">
        <DataError message={error} onRetry={refresh} />
      </div>
    );
  }

  if (loading && data === null) {
    return <TableLoading />;
  }

  if (data === null) {
    return (
      <EmptyState
        icon={Blocks}
        title="No blocks available"
        description="Connect the local Hardhat node to read its chain."
      />
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
        <p className="text-[10.5px] text-muted">
          Newest first ·{" "}
          <span className="mono text-ink">{formatInteger(data.totalBlocks)}</span>{" "}
          blocks on chain
        </p>
        <div className="flex items-center gap-2">
          {loading ? (
            <Loader2 className="h-3 w-3 animate-spin text-accent" />
          ) : null}
          <span className="text-[9.5px] text-faint">
            latest #{data.latestBlock}
          </span>
          <button
            type="button"
            onClick={refresh}
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-faint transition-colors hover:bg-elevated hover:text-ink"
            aria-label="Refresh blocks"
          >
            <RefreshCw className="h-3 w-3" />
          </button>
        </div>
      </div>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[760px] border-collapse text-left">
          <thead>
            <tr className="border-b border-line bg-surface-raised text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">
              <th scope="col" className="px-4 py-2.5">
                Block
              </th>
              <th scope="col" className="px-4 py-2.5">
                Age
              </th>
              <th scope="col" className="px-4 py-2.5">
                Transactions
              </th>
              <th scope="col" className="px-4 py-2.5">
                Gas used
              </th>
              <th scope="col" className="px-4 py-2.5">
                Gas limit
              </th>
              <th scope="col" className="px-4 py-2.5">
                Block hash
              </th>
              <th scope="col" className="w-8 px-2 py-2.5">
                <span className="sr-only">Open</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {data.blocks.map((block) => (
              <BlockRow
                key={block.number}
                block={block}
                latest={block.number === data.latestBlock}
                onOpen={onOpenBlock}
              />
            ))}
          </tbody>
        </table>
      </div>

      <div className="divide-y divide-line/60 md:hidden">
        {data.blocks.map((block) => (
          <BlockCard
            key={block.number}
            block={block}
            latest={block.number === data.latestBlock}
            onOpen={onOpenBlock}
          />
        ))}
      </div>

      <Pagination
        page={data.page}
        totalPages={data.totalPages}
        totalItems={data.totalBlocks}
        label="blocks"
        onPage={onPage}
      />
    </div>
  );
}

function BlockRow({
  block,
  latest,
  onOpen,
}: {
  block: BlockSummary;
  latest: boolean;
  onOpen: (number: number) => void;
}) {
  return (
    <tr
      className="group cursor-pointer border-b border-line/60 transition-colors last:border-b-0 hover:bg-elevated/40"
      onClick={() => onOpen(block.number)}
    >
      <td className="px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent-soft text-accent">
            <Layers className="h-3 w-3" />
          </span>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onOpen(block.number);
            }}
            className="mono text-[11.5px] font-semibold text-accent hover:text-accent-strong"
          >
            #{block.number}
          </button>
          {latest ? <Badge tone="success">latest</Badge> : null}
        </div>
      </td>
      <td className="px-4 py-2.5">
        <p className="text-[10.5px] text-muted">
          {formatRelativeTime(block.timestamp)}
        </p>
        <p className="text-[9px] text-faint">
          {formatDateTime(block.timestamp)}
        </p>
      </td>
      <td className="px-4 py-2.5">
        <span
          className={cn(
            "mono inline-flex min-w-7 items-center justify-center rounded-md border px-1.5 py-0.5 text-[10px]",
            block.transactionCount > 0
              ? "border-accent/20 bg-accent-soft text-accent"
              : "border-line bg-inset text-faint",
          )}
        >
          {block.transactionCount}
        </span>
      </td>
      <td className="px-4 py-2.5">
        <span className="mono text-[10.5px] tabular text-muted">
          {formatGas(block.gasUsed)}
        </span>
      </td>
      <td className="px-4 py-2.5">
        <span className="mono text-[10.5px] tabular text-faint">
          {formatGas(block.gasLimit)}
        </span>
      </td>
      <td className="px-4 py-2.5">
        <span className="mono text-[10px] text-muted" title={block.hash}>
          {shortAddress(block.hash)}
        </span>
      </td>
      <td className="px-2 py-2.5">
        <ChevronRight className="h-3.5 w-3.5 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
      </td>
    </tr>
  );
}

function BlockCard({
  block,
  latest,
  onOpen,
}: {
  block: BlockSummary;
  latest: boolean;
  onOpen: (number: number) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(block.number)}
      className="group flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-elevated/40"
      aria-label={`Open block ${block.number}`}
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
        <Layers className="h-3.5 w-3.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="mono text-[12px] font-semibold text-accent">
            #{block.number}
          </span>
          {latest ? <Badge tone="success">latest</Badge> : null}
          <span className="text-[9.5px] text-faint">
            {formatRelativeTime(block.timestamp)}
          </span>
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[9.5px] text-muted">
          <span>
            {block.transactionCount}{" "}
            {block.transactionCount === 1 ? "transaction" : "transactions"}
          </span>
          <span aria-hidden="true">·</span>
          <span className="mono">{formatGas(block.gasUsed)} gas</span>
          <span aria-hidden="true">·</span>
          <span className="mono" title={block.hash}>
            {shortAddress(block.hash)}
          </span>
        </span>
      </span>
      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
    </button>
  );
}

function TransactionTable({
  page,
  addressFilter,
  onPage,
  onOpenTransaction,
}: {
  page: number;
  addressFilter: string | null;
  onPage: (page: number) => void;
  onOpenTransaction: (hash: string) => void;
}) {
  const { data, loading, error, refresh } = useTransactionsPage(
    page,
    PAGE_SIZE,
    addressFilter,
  );

  if (error) {
    return (
      <div className="p-4">
        <DataError message={error} onRetry={refresh} />
      </div>
    );
  }

  if (loading && data === null) {
    return <TableLoading />;
  }

  if (data === null) {
    return (
      <EmptyState
        icon={Hash}
        title="No transactions available"
        description="Connect the local Hardhat node to read transactions."
      />
    );
  }

  if (data.totalTransactions === 0) {
    return (
      <EmptyState
        icon={Hash}
        title={
          addressFilter ? "No transactions for this address" : "No transactions yet"
        }
        description={
          addressFilter
            ? "This address has not sent or received a transaction in the scanned block window. Clear the filter or make a new transaction."
            : "The chain has no transactions in the scanned block window. Open the simulator to send the first deposit."
        }
        action={
          addressFilter ? null : (
            <ButtonLink
              to="/simulator?account=alice&action=deposit&amount=0.5"
              variant="primary"
              size="sm"
              leftIcon={<ArrowDownToLine className="h-3.5 w-3.5" />}
            >
              Make a deposit
            </ButtonLink>
          )
        }
      />
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
        <p className="text-[10.5px] text-muted">
          Newest first ·{" "}
          <span className="mono text-ink">
            {formatInteger(data.totalTransactions)}
          </span>{" "}
          transaction{data.totalTransactions === 1 ? "" : "s"}
          {addressFilter ? " matching the filter" : ""}
        </p>
        <div className="flex items-center gap-2">
          {loading ? (
            <Loader2 className="h-3 w-3 animate-spin text-accent" />
          ) : null}
          {data.truncated ? (
            <span className="text-[9px] text-warning">
              scanned blocks {data.fromBlock}–{data.latestBlock}
            </span>
          ) : null}
          <button
            type="button"
            onClick={refresh}
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-faint transition-colors hover:bg-elevated hover:text-ink"
            aria-label="Refresh transactions"
          >
            <RefreshCw className="h-3 w-3" />
          </button>
        </div>
      </div>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[900px] border-collapse text-left">
          <thead>
            <tr className="border-b border-line bg-surface-raised text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">
              <th scope="col" className="px-4 py-2.5">
                Status
              </th>
              <th scope="col" className="px-4 py-2.5">
                Transaction
              </th>
              <th scope="col" className="px-4 py-2.5">
                Block
              </th>
              <th scope="col" className="px-4 py-2.5">
                From / to
              </th>
              <th scope="col" className="px-4 py-2.5">
                Value
              </th>
              <th scope="col" className="px-4 py-2.5">
                Gas
              </th>
              <th scope="col" className="px-4 py-2.5">
                Age
              </th>
              <th scope="col" className="w-8 px-2 py-2.5">
                <span className="sr-only">Open</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {data.transactions.map((tx) => (
              <TransactionRow
                key={tx.hash}
                tx={tx}
                onOpen={onOpenTransaction}
              />
            ))}
          </tbody>
        </table>
      </div>

      <div className="divide-y divide-line/60 md:hidden">
        {data.transactions.map((tx) => (
          <TransactionCard
            key={tx.hash}
            tx={tx}
            onOpen={onOpenTransaction}
          />
        ))}
      </div>

      <Pagination
        page={data.page}
        totalPages={data.totalPages}
        totalItems={data.totalTransactions}
        label="transactions"
        onPage={onPage}
      />
    </div>
  );
}

function TransactionRow({
  tx,
  onOpen,
}: {
  tx: TransactionSummary;
  onOpen: (hash: string) => void;
}) {
  const amount = operationAmount(tx);
  const from = labelForAddress(tx.from);
  const to = tx.to ? labelForAddress(tx.to) : null;
  const Icon =
    tx.operation === "deposit"
      ? ArrowDownToLine
      : tx.operation === "withdraw"
        ? ArrowUpFromLine
        : Layers;

  return (
    <tr
      className="group cursor-pointer border-b border-line/60 transition-colors last:border-b-0 hover:bg-elevated/40"
      onClick={() => onOpen(tx.hash)}
    >
      <td className="px-4 py-2.5">
        <StatusBadge status={tx.status} />
      </td>
      <td className="max-w-[250px] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "flex h-6 w-6 shrink-0 items-center justify-center rounded-md",
              tx.status === "success"
                ? "bg-success-soft text-success"
                : tx.status === "failed"
                  ? "bg-danger-soft text-danger"
                  : "bg-warning-soft text-warning",
            )}
          >
            <Icon className="h-3 w-3" />
          </span>
          <div className="min-w-0">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onOpen(tx.hash);
              }}
              className="block text-left text-[11px] font-medium text-ink hover:text-accent"
            >
              {tx.functionName}
            </button>
            <span className="mono block truncate text-[9px] text-faint">
              {tx.hash}
            </span>
          </div>
        </div>
      </td>
      <td className="px-4 py-2.5">
        <span className="mono text-[10.5px] text-accent">
          #{tx.blockNumber}
        </span>
      </td>
      <td className="px-4 py-2.5">
        <div className="flex items-center gap-1.5 text-[10px]">
          <span className="text-ink">{from.label}</span>
          <ArrowRight className="h-3 w-3 text-faint" />
          <span className="text-muted">{to?.label ?? "creation"}</span>
        </div>
      </td>
      <td className="px-4 py-2.5">
        <span className="mono text-[10px] tabular text-muted">
          {amount > 0n ? `${formatEth(amount, 5)} ETH` : "—"}
        </span>
      </td>
      <td className="px-4 py-2.5">
        <span className="mono text-[10px] tabular text-muted">
          {formatGas(tx.gasUsed)}
        </span>
      </td>
      <td className="px-4 py-2.5">
        <span className="text-[10px] text-muted">
          {formatRelativeTime(tx.timestamp)}
        </span>
      </td>
      <td className="px-2 py-2.5">
        <ChevronRight className="h-3.5 w-3.5 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
      </td>
    </tr>
  );
}

function TransactionCard({
  tx,
  onOpen,
}: {
  tx: TransactionSummary;
  onOpen: (hash: string) => void;
}) {
  const amount = operationAmount(tx);
  const from = labelForAddress(tx.from);
  const to = tx.to ? labelForAddress(tx.to) : null;
  const Icon =
    tx.operation === "deposit"
      ? ArrowDownToLine
      : tx.operation === "withdraw"
        ? ArrowUpFromLine
        : Layers;

  return (
    <button
      type="button"
      onClick={() => onOpen(tx.hash)}
      className="group flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-elevated/40"
      aria-label={`Open transaction ${tx.functionName}`}
    >
      <span
        className={cn(
          "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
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
          <span className="text-[12px] font-medium text-ink">
            {tx.functionName}
          </span>
          <StatusBadge status={tx.status} />
          <span className="mono text-[9.5px] text-accent">
            #{tx.blockNumber}
          </span>
        </span>
        <span
          className="mono mt-0.5 block truncate text-[9px] text-faint"
          title={tx.hash}
        >
          {tx.hash}
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[9.5px] text-muted">
          <span className="text-ink">{from.label}</span>
          <ArrowRight className="h-3 w-3 text-faint" />
          <span>{to?.label ?? "creation"}</span>
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[9.5px] text-faint">
          <span className="mono">
            {amount > 0n ? `${formatEth(amount, 5)} ETH` : "no value"}
          </span>
          <span aria-hidden="true">·</span>
          <span className="mono">{formatGas(tx.gasUsed)} gas</span>
          <span aria-hidden="true">·</span>
          <span>{formatRelativeTime(tx.timestamp)}</span>
        </span>
      </span>
      <ChevronRight className="mt-1 h-3.5 w-3.5 shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
    </button>
  );
}

function AddressFilterBar({
  address,
  onClear,
}: {
  address: string;
  onClear: () => void;
}) {
  const known = labelForAddress(address);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-accent/15 bg-accent-soft/40 px-4 py-2">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <Filter className="h-3.5 w-3.5 shrink-0 text-accent" />
        <span className="text-[10.5px] text-muted">Filtering activity for</span>
        <span className="text-[10.5px] font-semibold text-ink">
          {known.label}
        </span>
        <span className="mono truncate text-[9.5px] text-faint">
          {address}
        </span>
      </div>
      <button
        type="button"
        onClick={onClear}
        className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-1 text-[9.5px] font-medium text-muted transition-colors hover:border-line-strong hover:text-ink"
      >
        <X className="h-3 w-3" />
        Clear filter
      </button>
    </div>
  );
}

export function Explorer() {
  const { connection, chainId, blockNumber, lastUpdated, deployment } = useLab();
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const rawTab = searchParams.get("tab");
  const tab: ExplorerTab =
    rawTab === "transactions" ? "transactions" : "blocks";
  const txHash = searchParams.get("tx");
  const blockParam = searchParams.get("block");
  const blockNumberParam =
    blockParam !== null && /^\d+$/.test(blockParam)
      ? Number(blockParam)
      : null;
  const rawPage = Number(searchParams.get("page") ?? "1");
  const page =
    Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const addressParam = searchParams.get("address");
  const addressFilter =
    addressParam !== null && isAddress(addressParam) ? addressParam : null;

  const patchParams = useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams);
      for (const [key, value] of Object.entries(patch)) {
        if (value === null) next.delete(key);
        else next.set(key, value);
      }
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const openBlock = useCallback(
    (number: number) => {
      patchParams({
        block: String(number),
        tx: null,
        page: "1",
        tab: "blocks",
      });
    },
    [patchParams],
  );

  const openTransaction = useCallback(
    (hash: string) => {
      patchParams({
        tx: hash,
        block: null,
        page: "1",
        tab: "transactions",
      });
    },
    [patchParams],
  );

  const handleSearchValue = useCallback(
    async (value: string) => {
      const term = value.trim();
      setSearchError(null);

      if (term.length === 0) {
        setSearchError("Enter a block number, hash or address.");
        return;
      }

      if (/^\d+$/.test(term)) {
        const number = Number(term);
        if (!Number.isSafeInteger(number)) {
          setSearchError("That block number is too large.");
          return;
        }
        if (blockNumber !== null && number > blockNumber) {
          setSearchError(
            `Block #${number} has not been mined yet. The latest block is #${blockNumber}.`,
          );
          return;
        }
        openBlock(number);
        return;
      }

      if (isAddress(term)) {
        patchParams({
          address: term,
          tab: "transactions",
          page: null,
          tx: null,
          block: null,
        });
        return;
      }

      if (isHash(term)) {
        setSearching(true);
        try {
          const result = await classifyHash(term);
          if (result === null) {
            setSearchError(
              "That hash is not a transaction or block on the local node. It may belong to a previous node process.",
            );
            return;
          }
          if (result.kind === "transaction") {
            openTransaction(term);
          } else {
            openBlock(result.number);
          }
        } catch {
          setSearchError(
            "The local node could not resolve that hash. Check that the chain is running.",
          );
        } finally {
          setSearching(false);
        }
        return;
      }

      setSearchError(
        "Use a block number (2), a 66-character hash (0x…), or a 42-character address (0x…).",
      );
    },
    [
      blockNumber,
      openBlock,
      openTransaction,
      patchParams,
    ],
  );

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void handleSearchValue(query);
  };

  const handleTabChange = (next: ExplorerTab) => {
    patchParams({ tab: next === "transactions" ? "transactions" : null, page: null });
  };

  const knownFilter = useMemo(
    () => (addressFilter ? labelForAddress(addressFilter) : null),
    [addressFilter],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Blockchain explorer"
        title="Every block and transaction, from the node itself."
        description={
          <>
            Search the real chain, open a block to inspect its parent hash and
            gas, then drill into any transaction to read its decoded calldata,
            event logs, status and state change. Nothing here is a fixture.
          </>
        }
        badge={
          <>
            <Badge tone="accent" dot>
              Chain {chainId ?? deployment.network.chainId}
            </Badge>
            <Badge tone="neutral">Hardhat JSON-RPC</Badge>
          </>
        }
        actions={
          <>
            <ButtonLink
              to="/visualizer"
              variant="secondary"
              size="md"
              leftIcon={<ArrowRight className="h-3.5 w-3.5" />}
            >
              Execution traces
            </ButtonLink>
            <ButtonLink
              to="/simulator?account=alice&action=deposit&amount=0.5"
              variant="primary"
              size="md"
              leftIcon={<ArrowDownToLine className="h-3.5 w-3.5" />}
            >
              New transaction
            </ButtonLink>
          </>
        }
      />

      <section className="panel overflow-hidden">
        <div className="grid gap-x-6 gap-y-3 border-b border-line px-4 py-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="micro-label">Chain ID</p>
            <p className="mono mt-0.5 text-[12px] font-medium text-ink">
              {chainId ?? deployment.network.chainId}
            </p>
          </div>
          <div>
            <p className="micro-label">Latest block</p>
            <button
              type="button"
              disabled={blockNumber === null}
              onClick={() => {
                if (blockNumber !== null) openBlock(blockNumber);
              }}
              className="mono mt-0.5 inline-flex items-center gap-1 text-[12px] font-medium text-accent hover:text-accent-strong disabled:cursor-default disabled:text-muted"
            >
              #{blockNumber ?? "—"}
              <ExternalLink className="h-3 w-3" />
            </button>
          </div>
          <div>
            <p className="micro-label">RPC endpoint</p>
            <p className="mono mt-0.5 truncate text-[11px] text-muted">{RPC_URL}</p>
          </div>
          <div>
            <p className="micro-label">Node state</p>
            <p className="mt-0.5 inline-flex items-center gap-1.5 text-[11px] text-muted">
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  connection === "online" ? "bg-success" : "bg-danger",
                )}
              />
              {connection === "online" ? "Online · automine" : "Offline"}
              {lastUpdated !== null ? (
                <span className="text-faint">
                  · polled {new Date(lastUpdated).toLocaleTimeString("en-US")}
                </span>
              ) : null}
            </p>
          </div>
        </div>

        <div className="px-4 pb-1 pt-3.5">
          <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
              <input
                type="text"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setSearchError(null);
                }}
                placeholder="Search block, tx hash or address"
                spellCheck={false}
                autoComplete="off"
                aria-label="Search the blockchain"
                aria-invalid={searchError !== null || undefined}
                className="mono h-10 w-full rounded-lg border border-line bg-inset pl-9 pr-3 text-[11.5px] text-ink placeholder:text-faint transition-colors focus:border-accent/50 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/15"
              />
            </div>
            <Button
              type="submit"
              variant="primary"
              loading={searching}
              leftIcon={<Search className="h-3.5 w-3.5" />}
            >
              Search
            </Button>
          </form>
          {searchError ? (
            <p className="mt-1.5 inline-flex items-start gap-1.5 text-[10.5px] text-danger">
              <CircleAlert className="mt-0.5 h-3 w-3 shrink-0" />
              {searchError}
            </p>
          ) : (
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[9.5px] text-faint">
              <span>Try:</span>
              {blockNumber !== null ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery(String(blockNumber));
                    void handleSearchValue(String(blockNumber));
                  }}
                  className="mono rounded border border-line bg-surface px-1.5 py-0.5 text-muted transition-colors hover:border-line-strong hover:text-ink"
                >
                  block #{blockNumber}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  setQuery(deployment.contract.deploymentTxHash);
                  void handleSearchValue(deployment.contract.deploymentTxHash);
                }}
                className="mono rounded border border-line bg-surface px-1.5 py-0.5 text-muted transition-colors hover:border-line-strong hover:text-ink"
              >
                deployment tx
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuery(deployment.contract.address);
                  void handleSearchValue(deployment.contract.address);
                }}
                className="mono rounded border border-line bg-surface px-1.5 py-0.5 text-muted transition-colors hover:border-line-strong hover:text-ink"
              >
                vault address
              </button>
              <span className="ml-auto hidden sm:inline">
                Hashes are resolved against the running node.
              </span>
            </div>
          )}
        </div>

        <div className="mt-2 px-4">
          <Tabs<ExplorerTab>
            ariaLabel="Explorer view"
            value={tab}
            onChange={handleTabChange}
            options={[
              { value: "blocks", label: "Blocks", icon: Blocks },
              {
                value: "transactions",
                label: "Transactions",
                icon: Hash,
              },
            ]}
          />
        </div>

        {tab === "transactions" && addressFilter ? (
          <AddressFilterBar
            address={addressFilter}
            onClear={() => patchParams({ address: null, page: null })}
          />
        ) : null}

        <div>
          {tab === "blocks" ? (
            <BlockTable
              page={page}
              onPage={(next) =>
                patchParams({ page: next === 1 ? null : String(next) })
              }
              onOpenBlock={openBlock}
            />
          ) : (
            <TransactionTable
              page={page}
              addressFilter={addressFilter}
              onPage={(next) =>
                patchParams({ page: next === 1 ? null : String(next) })
              }
              onOpenTransaction={openTransaction}
            />
          )}
        </div>
      </section>

      <div className="grid gap-3 md:grid-cols-3">
        <div className="panel p-4">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-accent" />
            <p className="text-[12px] font-semibold text-ink">
              Blocks commit to their parents
            </p>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
            Each block stores the hash of the previous block. Changing an old
            transaction would change every following hash, which is why history
            is expensive to rewrite.
          </p>
          <button
            type="button"
            onClick={() => {
              if (blockNumber !== null) openBlock(blockNumber);
            }}
            className="mt-2.5 inline-flex items-center gap-1 text-[10.5px] font-medium text-accent hover:text-accent-strong"
          >
            Open latest block
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <div className="panel p-4">
          <div className="flex items-center gap-2">
            <Fuel className="h-4 w-4 text-violet" />
            <p className="text-[12px] font-semibold text-ink">
              Gas is charged either way
            </p>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
            A reverted transaction still consumes gas because the node performed
            the work before the halt. Look for receipt status 0 in the
            transaction list.
          </p>
          <ButtonLink
            to="/simulator?lab=revert"
            variant="ghost"
            size="sm"
            className="-ml-2 mt-1.5"
            rightIcon={<ArrowRight className="h-3 w-3" />}
          >
            Run a revert
          </ButtonLink>
        </div>

        <div className="panel p-4">
          <div className="flex items-center gap-2">
            <Hash className="h-4 w-4 text-warning" />
            <p className="text-[12px] font-semibold text-ink">
              Inspect the deployer
            </p>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
            SimpleVault was created by a transaction with an empty{" "}
            <span className="mono text-[10px]">to</span> field. Open the
            deployment transaction to see its bytecode input and receipt.
          </p>
          <button
            type="button"
            onClick={() =>
              openTransaction(deployment.contract.deploymentTxHash)
            }
            className="mt-2.5 inline-flex items-center gap-1 text-[10.5px] font-medium text-accent hover:text-accent-strong"
          >
            Deployment transaction
            <ArrowRight className="h-3 w-3" />
          </button>
          <div className="mt-2">
            <AddressChip address={deployment.contract.address} />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-faint">
          <span className="inline-flex items-center gap-1.5">
            <Hash className="h-3 w-3" />
            Hash searches use eth_getTransaction and eth_getBlockByHash
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Filter className="h-3 w-3" />
            Address filter matches from or to
          </span>
        </div>
        {addressFilter && knownFilter ? (
          <Link
            to={`/explorer?tab=transactions`}
            className="text-[10px] font-medium text-accent hover:text-accent-strong"
          >
            Clear address filter
          </Link>
        ) : null}
      </div>

      <TransactionInspector
        hash={txHash}
        open={txHash !== null}
        onClose={() => patchParams({ tx: null })}
        onOpenBlock={(number) => {
          patchParams({ block: String(number), tx: null });
        }}
      />

      <BlockInspector
        number={blockNumberParam}
        open={txHash === null && blockNumberParam !== null}
        onClose={() => patchParams({ block: null })}
        onOpenTransaction={(hash) => {
          patchParams({ tx: hash, block: null });
        }}
        onOpenBlock={(number) => {
          patchParams({ block: String(number) });
        }}
      />
    </div>
  );
}
