import { formatUnits, parseEther } from "ethers";
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  CheckCircle2,
  CircleDollarSign,
  FlaskConical,
  Fuel,
  Info,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { Link, useSearchParams } from "react-router-dom";

import { AccountAvatar, ACCOUNT_COLORS } from "../components/ui/AccountAvatar";
import { AddressChip } from "../components/ui/AddressChip";
import { Badge, StatusBadge } from "../components/ui/Badge";
import { Button, ButtonLink } from "../components/ui/Button";
import { Card, CardBody, CardHeader } from "../components/ui/Card";
import { Field, inputStyles } from "../components/ui/FormField";
import { Notice } from "../components/ui/Notice";
import { ProgressBar } from "../components/ui/ProgressBar";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import {
  DataError,
  SkeletonRows,
} from "../components/ui/States";
import {
  TransactionLifecycle,
  type SubmissionState,
} from "../components/simulator/TransactionLifecycle";
import { baseDeployment, LAB } from "../config/deployment";
import { useLab } from "../context/LabContext";
import { useToast } from "../context/ToastContext";
import { useChainHistory, useVaultSnapshot } from "../hooks/useLabData";
import {
  fetchTransactionDetail,
} from "../services/chain";
import {
  submitVaultTransaction,
  waitForReceipt,
  type VaultAction,
} from "../services/transactions";
import type { TransactionDetail, UserId } from "../types";
import { cn } from "../utils/cn";
import { friendlyError } from "../utils/errors";
import {
  formatEth,
  formatPercent,
  formatRelativeTime,
  shortHash,
} from "../utils/format";

const users = baseDeployment.accounts.users;
const FEE_BUFFER = parseEther("0.001");

function asUserId(value: string | null): UserId | null {
  if (value === "alice" || value === "bob" || value === "charlie") {
    return value;
  }
  return null;
}

function asAction(value: string | null): VaultAction | null {
  if (value === "deposit" || value === "withdraw") return value;
  return null;
}

type ParsedAmount =
  | { ok: true; wei: bigint }
  | { ok: false; error: string };

function parseAmountInput(value: string): ParsedAmount {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: "Enter an amount in ETH." };
  }

  let normalized = trimmed;
  if (normalized.startsWith(".")) normalized = `0${normalized}`;
  if (normalized.endsWith(".")) normalized = normalized.slice(0, -1);

  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    return {
      ok: false,
      error: "Use a positive decimal number, for example 0.5.",
    };
  }

  try {
    const wei = parseEther(normalized);
    if (wei <= 0n) {
      return {
        ok: false,
        error:
          "Amount must be greater than zero. SimpleVault rejects zero-value calls.",
      };
    }
    return { ok: true, wei };
  } catch {
    return {
      ok: false,
      error: "ETH has 18 decimals, so use at most 18 decimal places.",
    };
  }
}

function formatAmountInput(wei: bigint): string {
  const raw = formatUnits(wei, 18);
  if (!raw.includes(".")) return raw;
  return raw.replace(/\.?0+$/, "");
}

function FormRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line/60 py-2 first:border-t-0">
      <span className="text-[10.5px] text-faint">{label}</span>
      <span className="text-right text-[11px] text-ink">{children}</span>
    </div>
  );
}

export function Simulator() {
  const [searchParams] = useSearchParams();
  const {
    connection,
    deploymentStatus,
    gasPrice,
    contractRef,
    deployment,
    refresh,
    blockNumber,
  } = useLab();
  const { toast } = useToast();
  const vault = useVaultSnapshot();
  const history = useChainHistory();

  const accountParam = searchParams.get("account");
  const actionParam = searchParams.get("action");
  const amountParam = searchParams.get("amount");
  const labParam = searchParams.get("lab");

  const [accountId, setAccountId] = useState<UserId>(
    () => asUserId(accountParam) ?? "alice",
  );
  const [action, setAction] = useState<VaultAction>(
    () => asAction(actionParam) ?? "deposit",
  );
  const [amount, setAmount] = useState<string>(() => amountParam ?? "");
  const [touched, setTouched] = useState(false);
  const [submission, setSubmission] = useState<SubmissionState | null>(null);
  const [busyKind, setBusyKind] = useState<"form" | "zero" | "over" | null>(
    null,
  );

  const resultRef = useRef<HTMLDivElement>(null);
  const labRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const nextAccount = asUserId(accountParam);
    if (nextAccount !== null) setAccountId(nextAccount);
    const nextAction = asAction(actionParam);
    if (nextAction !== null) setAction(nextAction);
    if (amountParam !== null) setAmount(amountParam);
  }, [accountParam, actionParam, amountParam]);

  useEffect(() => {
    if (labParam !== "revert") return;
    const timer = window.setTimeout(() => {
      labRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 160);
    return () => window.clearTimeout(timer);
  }, [labParam]);

  const ready = connection === "online" && deploymentStatus === "ready";
  const busy = busyKind !== null;

  const accountUser =
    users.find((user) => user.id === accountId) ?? users[0];
  const accountState =
    vault.data?.accounts.find((candidate) => candidate.id === accountId) ??
    null;

  const gasReserve = useMemo(
    () => (gasPrice ?? 0n) * LAB.gasLimit + FEE_BUFFER,
    [gasPrice],
  );

  const parsedAmount = useMemo(() => parseAmountInput(amount), [amount]);

  const validation = useMemo<string | null>(() => {
    if (!parsedAmount.ok) return parsedAmount.error;
    if (!accountState) return null;
    const wei = parsedAmount.wei;

    if (action === "deposit") {
      if (wei + gasReserve > accountState.walletBalance) {
        return `This deposit plus the gas reserve exceeds ${accountUser.name}'s wallet balance of ${formatEth(accountState.walletBalance, 4)} ETH.`;
      }
      return null;
    }

    if (wei > accountState.depositedBalance) {
      return `SimpleVault will revert: ${accountUser.name} only has ${formatEth(accountState.depositedBalance, 4)} ETH deposited. Use the revert lab below to send it anyway.`;
    }
    return null;
  }, [parsedAmount, accountState, action, gasReserve, accountUser.name]);

  const showError =
    validation !== null &&
    (touched || amount.trim().length > 0) &&
    (parsedAmount.ok ||
      amount.trim().length > 0 ||
      touched);

  const canSubmit =
    ready && !busy && validation === null && accountState !== null;

  const maxWei = useMemo(() => {
    if (!accountState) return null;
    if (action === "withdraw") return accountState.depositedBalance;
    if (accountState.walletBalance <= gasReserve) return 0n;
    return accountState.walletBalance - gasReserve;
  }, [accountState, action, gasReserve]);

  const projected = useMemo(() => {
    if (!parsedAmount.ok || !accountState) return null;
    const wei = parsedAmount.wei;
    const depositedBefore = accountState.depositedBalance;
    const totalBefore = vault.data?.totalDeposits ?? 0n;
    const depositedAfter =
      action === "deposit" ? depositedBefore + wei : depositedBefore - wei;
    const totalAfter =
      action === "deposit" ? totalBefore + wei : totalBefore - wei;
    const walletChange = action === "deposit" ? -wei : wei;
    return {
      depositedBefore,
      depositedAfter,
      totalBefore,
      totalAfter,
      walletChange,
    };
  }, [parsedAmount, accountState, action, vault.data?.totalDeposits]);

  const overWithdrawWei = accountState
    ? accountState.depositedBalance + parseEther("1")
    : null;

  const recentForAccount = useMemo(
    () =>
      (history.data?.transactions ?? [])
        .filter(
          (tx) => tx.accountId === accountId && tx.operation !== "deploy",
        )
        .slice(0, 4),
    [history.data, accountId],
  );

  const execute = useCallback(
    async (
      nextAction: VaultAction,
      amountWei: bigint,
      source: "form" | "zero" | "over",
    ) => {
      if (busy || !ready) return;

      setTouched(true);
      setBusyKind(source);
      setSubmission({
        phase: "signing",
        action: nextAction,
        amountWei,
        hash: null,
        from: accountUser.address,
        error: null,
        detail: null,
      });

      window.setTimeout(() => {
        resultRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
        });
      }, 100);

      let broadcastHash: string | null = null;

      try {
        const submitted = await submitVaultTransaction({
          userId: accountId,
          action: nextAction,
          amountWei,
          contractAddress: deployment.contract.address,
        });
        broadcastHash = submitted.hash;

        setSubmission((current) =>
          current
            ? {
                ...current,
                phase: "pending",
                hash: submitted.hash,
                from: submitted.from,
              }
            : current,
        );

        const receipt = await waitForReceipt(submitted.hash);

        let detail: TransactionDetail | null = null;
        try {
          detail = await fetchTransactionDetail(
            submitted.hash,
            contractRef,
          );
        } catch {
          detail = null;
        }

        const failed = receipt.status !== 1;
        setSubmission({
          phase: failed ? "failed" : "confirmed",
          action: nextAction,
          amountWei,
          hash: submitted.hash,
          from: submitted.from,
          error: null,
          detail,
        });

        void refresh();
        vault.refresh();

        if (failed) {
          toast({
            title: "Transaction reverted",
            description:
              detail?.revertReason ??
              "The EVM reverted the call. The sender still paid gas.",
            variant: "error",
          });
        } else {
          const isDeposit = nextAction === "deposit";
          toast({
            title: isDeposit ? "Deposit confirmed" : "Withdrawal confirmed",
            description: `${formatEth(amountWei, 6)} ETH ${isDeposit ? "deposited into" : "withdrawn from"} SimpleVault in block #${receipt.blockNumber}.`,
            variant: "success",
          });
        }
      } catch (error) {
        const message = friendlyError(error);
        setSubmission((current) => ({
          phase: "error",
          action: nextAction,
          amountWei,
          hash: current?.hash ?? broadcastHash,
          from: accountUser.address,
          error: message,
          detail: null,
        }));
        toast({
          title:
            broadcastHash === null
              ? "Transaction not sent"
              : "Could not confirm transaction",
          description: message,
          variant: "error",
        });
      } finally {
        setBusyKind(null);
      }
    },
    [
      busy,
      ready,
      accountUser.address,
      accountId,
      deployment.contract.address,
      contractRef,
      refresh,
      vault,
      toast,
    ],
  );

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    if (!canSubmit || !parsedAmount.ok) return;
    void execute(action, parsedAmount.wei, "form");
  };

  const runRevert = (kind: "zero" | "over") => {
    if (busy || !ready || !accountState) return;
    if (kind === "zero") {
      setAction("deposit");
      setAmount("0");
      void execute("deposit", 0n, "zero");
      return;
    }
    const overWei = accountState.depositedBalance + parseEther("1");
    setAction("withdraw");
    setAmount(formatAmountInput(overWei));
    void execute("withdraw", overWei, "over");
  };

  const dismissSubmission = () => {
    setSubmission(null);
    setBusyKind(null);
    setTouched(false);
  };

  const isDeposit = action === "deposit";
  const ActionIcon = isDeposit ? ArrowDownToLine : ArrowUpFromLine;
  const inputId = "simulator-amount";
  const amountLabel = parsedAmount.ok
    ? formatEth(parsedAmount.wei, 6)
    : amount.trim() || "0";

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="min-w-0 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <p className="micro-label">Contract simulator</p>
            <Badge tone="accent" dot>
              Real chain · chain {deployment.network.chainId}
            </Badge>
          </div>
          <h1 className="mt-1.5 text-[24px] font-semibold leading-tight tracking-[-0.03em] text-ink sm:text-[28px]">
            Send a vault transaction
          </h1>
          <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted">
            Choose a Hardhat account, then deposit or withdraw ETH through{" "}
            <span className="mono text-[12px] text-ink">SimpleVault</span>. The
            transaction is signed in your browser, broadcast to the local node
            and mined for real.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink
            to={`/solidity?fn=${action}`}
            variant="secondary"
            size="md"
            leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}
          >
            Read {action}()
          </ButtonLink>
          <ButtonLink
            to="/visualizer"
            variant="ghost"
            size="md"
            leftIcon={<ArrowRight className="h-3.5 w-3.5" />}
          >
            Open visualizer
          </ButtonLink>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-5">
          <section className="panel overflow-hidden">
            <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <ActionIcon className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-[14px] font-semibold tracking-tight text-ink">
                    Transaction builder
                  </h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted">
                    Calls{" "}
                    <span className="mono text-[11px] text-ink">
                      {action}()
                    </span>{" "}
                    on {deployment.contract.name} at{" "}
                    <span className="mono text-[11px] text-ink">
                      {shortHash(deployment.contract.address)}
                    </span>
                    .
                  </p>
                </div>
              </div>
              <Badge tone={ready ? "success" : "warning"} dot>
                {ready
                  ? `Ready · block #${blockNumber ?? "—"}`
                  : deploymentStatus === "offline"
                    ? "Node offline"
                    : "Waiting for deployment"}
              </Badge>
            </header>

            <div className="space-y-5 px-5 py-5">
              {!ready ? (
                <Notice
                  tone={connection === "offline" ? "danger" : "warning"}
                  compact
                  title={
                    connection === "offline"
                      ? "The local node is not reachable"
                      : "SimpleVault is not ready"
                  }
                  action={
                    connection === "online" && deploymentStatus === "missing" ? (
                      <ButtonLink to="/settings" size="sm" variant="secondary">
                        Deployment controls
                      </ButtonLink>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void refresh()}
                        leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                      >
                        Recheck
                      </Button>
                    )
                  }
                >
                  {connection === "offline"
                    ? "Start the chain with npm run chain. The form unlocks automatically when the node responds."
                    : "Use Settings to deploy a fresh vault from the compiled manifest, or check the connection banner above."}
                </Notice>
              ) : null}

              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
                    1 · Signing account
                  </p>
                  <span className="hidden items-center gap-1.5 text-[10px] text-faint sm:inline-flex">
                    <KeyRound className="h-3 w-3" />
                    Key stays in this browser tab
                  </span>
                </div>
                <div
                  role="radiogroup"
                  aria-label="Signing account"
                  className="grid gap-2 sm:grid-cols-3"
                >
                  {users.map((user) => {
                    const state =
                      vault.data?.accounts.find(
                        (candidate) => candidate.id === user.id,
                      ) ?? null;
                    const selected = user.id === accountId;
                    return (
                      <button
                        key={user.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        disabled={busy}
                        onClick={() => {
                          setAccountId(user.id);
                          setTouched(false);
                        }}
                        className={cn(
                          "group rounded-xl border p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-60",
                          selected
                            ? "border-accent/55 bg-accent-soft shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--accent)_25%,transparent)]"
                            : "border-line bg-surface-raised hover:border-line-strong hover:bg-elevated/50",
                        )}
                      >
                        <div className="flex items-center gap-2.5">
                          <AccountAvatar
                            id={user.id}
                            name={user.name}
                            size="sm"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[12px] font-semibold text-ink">
                              {user.name}
                            </p>
                            <p
                              className="mono truncate text-[9.5px]"
                              style={{ color: ACCOUNT_COLORS[user.id].hex }}
                            >
                              {shortHash(user.address)}
                            </p>
                          </div>
                          <span
                            className={cn(
                              "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                              selected
                                ? "border-accent bg-accent text-accent-ink"
                                : "border-line-strong text-transparent",
                            )}
                          >
                            <CheckCircle2 className="h-3 w-3" />
                          </span>
                        </div>
                        <div className="mt-2.5 flex items-center justify-between gap-2 text-[10px]">
                          <span className="text-faint">
                            Wallet{" "}
                            <span className="mono tabular text-muted">
                              {state
                                ? `${formatEth(state.walletBalance, 3)} ETH`
                                : "—"}
                            </span>
                          </span>
                          <span className="text-faint">
                            In vault{" "}
                            <span className="mono tabular text-muted">
                              {state
                                ? `${formatEth(state.depositedBalance, 3)} ETH`
                                : "—"}
                            </span>
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="hairline" />

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">
                    2 · Operation and amount
                  </p>
                  <SegmentedControl<VaultAction>
                    ariaLabel="Vault operation"
                    value={action}
                    onChange={(next) => {
                      if (busy) return;
                      setAction(next);
                      setTouched(false);
                    }}
                    options={[
                      {
                        value: "deposit",
                        label: "Deposit",
                        icon: ArrowDownToLine,
                      },
                      {
                        value: "withdraw",
                        label: "Withdraw",
                        icon: ArrowUpFromLine,
                      },
                    ]}
                  />
                </div>

                <Field
                  label="Amount"
                  htmlFor={inputId}
                  error={showError ? validation : null}
                  hint={
                    !showError ? (
                      <>
                        {isDeposit
                          ? "ETH attached to deposit() as msg.value."
                          : "Amount passed to withdraw(amount) in wei."}{" "}
                        {accountState ? (
                          <>
                            {isDeposit
                              ? `Spendable after gas reserve: ${formatEth(maxWei ?? 0n, 4)} ETH.`
                              : `Available to withdraw: ${formatEth(accountState.depositedBalance, 4)} ETH.`}
                          </>
                        ) : null}
                      </>
                    ) : undefined
                  }
                >
                  <div className="relative">
                    <span className="pointer-events-none absolute left-4 top-1/2 flex -translate-y-1/2 text-muted">
                      {isDeposit ? (
                        <ArrowDownToLine className="h-4 w-4" />
                      ) : (
                        <ArrowUpFromLine className="h-4 w-4" />
                      )}
                    </span>
                    <input
                      id={inputId}
                      name="amount"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="0.5"
                      value={amount}
                      disabled={busy || !ready}
                      onChange={(event) => setAmount(event.target.value)}
                      onBlur={() => setTouched(true)}
                      aria-invalid={showError || undefined}
                      aria-describedby={`${inputId}-unit`}
                      className={cn(
                        inputStyles,
                        "mono h-12 pl-11 pr-16 text-base font-medium",
                        showError &&
                          "border-danger/50 focus:border-danger/60 focus:ring-danger/15",
                      )}
                    />
                    <span
                      id={`${inputId}-unit`}
                      className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[11px] font-semibold uppercase tracking-[0.08em] text-faint"
                    >
                      ETH
                    </span>
                  </div>
                </Field>

                <div className="flex flex-wrap items-center gap-1.5">
                  {["0.1", "0.5", "1"].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={busy || !ready}
                      onClick={() => {
                        setAmount(preset);
                        setTouched(false);
                      }}
                      className="mono h-7 rounded-md border border-line bg-surface px-2.5 text-[10.5px] text-muted transition-colors hover:border-line-strong hover:text-ink disabled:pointer-events-none disabled:opacity-50"
                    >
                      {preset} ETH
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={busy || !ready || maxWei === null}
                    onClick={() => {
                      if (maxWei !== null) {
                        setAmount(formatAmountInput(maxWei));
                        setTouched(false);
                      }
                    }}
                    className="h-7 rounded-md border border-accent/25 bg-accent-soft px-2.5 text-[10.5px] font-medium text-accent transition-colors hover:border-accent/50 disabled:pointer-events-none disabled:opacity-50"
                  >
                    Max {isDeposit ? "after gas" : "vault balance"}
                  </button>
                  {amount.length > 0 ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setAmount("");
                        setTouched(false);
                      }}
                      className="ml-auto h-7 rounded-md px-2 text-[10.5px] text-faint transition-colors hover:bg-elevated hover:text-ink disabled:opacity-50"
                    >
                      Clear
                    </button>
                  ) : null}
                </div>

                <div className="rounded-xl border border-line bg-inset px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="micro-label">
                      If this {action} succeeds
                    </p>
                    <span className="text-[10px] text-faint">
                      Projected from live state
                    </span>
                  </div>
                  <div className="mt-2 grid gap-x-5 gap-y-1 sm:grid-cols-2">
                    <FormRow label={`${accountUser.name}'s deposit`}>
                      <span className="mono tabular">
                        {projected
                          ? `${formatEth(projected.depositedBefore, 4)} → ${formatEth(projected.depositedAfter, 4)} ETH`
                          : "—"}
                      </span>
                    </FormRow>
                    <FormRow label="Vault total deposits">
                      <span className="mono tabular">
                        {projected
                          ? `${formatEth(projected.totalBefore, 4)} → ${formatEth(projected.totalAfter, 4)} ETH`
                          : "—"}
                      </span>
                    </FormRow>
                    <FormRow label={`${accountUser.name}'s wallet`}>
                      <span
                        className={cn(
                          "mono tabular",
                          projected && projected.walletChange > 0n
                            ? "text-success"
                            : "text-ink",
                        )}
                      >
                        {projected
                          ? `${projected.walletChange > 0n ? "+" : "−"}${formatEth(projected.walletChange > 0n ? projected.walletChange : -projected.walletChange, 6)} ETH`
                          : "—"}
                        <span className="text-faint"> + gas</span>
                      </span>
                    </FormRow>
                    <FormRow label="Gas limit (fixed)">
                      <span className="mono tabular">
                        {Number(LAB.gasLimit).toLocaleString("en-US")}
                      </span>
                    </FormRow>
                  </div>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    loading={busyKind === "form"}
                    disabled={!canSubmit}
                    leftIcon={<ActionIcon className="h-4 w-4" />}
                    className="w-full sm:w-auto sm:min-w-[210px]"
                  >
                    {busyKind === "form"
                      ? submission?.phase === "pending"
                        ? "Mining transaction…"
                        : "Signing…"
                      : `${isDeposit ? "Deposit" : "Withdraw"} ${parsedAmount.ok ? amountLabel : "ETH"}${parsedAmount.ok ? " ETH" : ""}`}
                  </Button>
                  <p className="text-[10.5px] leading-relaxed text-faint">
                    Signed locally with {accountUser.name}&apos;s Hardhat key ·
                    broadcast to {deployment.network.name}
                  </p>
                </div>
              </form>
            </div>
          </section>

          <div ref={resultRef} className="scroll-mt-24">
            {submission ? (
              <TransactionLifecycle
                submission={submission}
                onDismiss={dismissSubmission}
              />
            ) : null}
          </div>

          <section
            ref={labRef}
            id="revert-lab"
            className="panel scroll-mt-24 overflow-hidden"
          >
            <header className="flex items-start gap-3 border-b border-line px-5 py-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-warning-soft text-warning">
                <FlaskConical className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-[14px] font-semibold tracking-tight text-ink">
                  Revert lab
                </h2>
                <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-muted">
                  Failures are part of Ethereum. Each button below sends a real
                  transaction that the EVM reverts. Because a fixed gas limit is
                  supplied, the call is mined, charged for gas and leaves the
                  vault untouched.
                </p>
              </div>
            </header>
            <div className="grid gap-3 px-5 py-5 md:grid-cols-2">
              <div className="flex flex-col rounded-xl border border-line bg-surface-raised p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12.5px] font-semibold text-ink">
                    Zero-value deposit
                  </p>
                  <Badge tone="danger">Reverts</Badge>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                  Calls{" "}
                  <span className="mono text-[10.5px] text-ink">
                    deposit()
                  </span>{" "}
                  with{" "}
                  <span className="mono text-[10.5px] text-ink">
                    msg.value = 0
                  </span>
                  . The first statement of the function rejects it.
                </p>
                <pre className="mono mt-3 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-line bg-inset px-3 py-2 text-[10px] leading-relaxed text-muted">
                  {`require(msg.value > 0,\n  "SimpleVault: deposit must be greater than zero");`}
                </pre>
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-3 w-full"
                  loading={busyKind === "zero"}
                  disabled={!ready || busy || accountState === null}
                  onClick={() => runRevert("zero")}
                  leftIcon={<FlaskConical className="h-3.5 w-3.5" />}
                >
                  Send 0 ETH as {accountUser.name}
                </Button>
              </div>

              <div className="flex flex-col rounded-xl border border-line bg-surface-raised p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12.5px] font-semibold text-ink">
                    Over-withdrawal
                  </p>
                  <Badge tone="danger">Reverts</Badge>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                  Calls{" "}
                  <span className="mono text-[10.5px] text-ink">
                    withdraw({overWithdrawWei !== null ? formatEth(overWithdrawWei, 4) : "—"} ETH)
                  </span>{" "}
                  — exactly {accountUser.name}&apos;s deposited balance plus 1
                  ETH.
                </p>
                <pre className="mono mt-3 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-line bg-inset px-3 py-2 text-[10px] leading-relaxed text-muted">
                  {`require(\n  amount <= accountBalance,\n  "SimpleVault: insufficient deposited balance");`}
                </pre>
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-3 w-full"
                  loading={busyKind === "over"}
                  disabled={!ready || busy || accountState === null}
                  onClick={() => runRevert("over")}
                  leftIcon={<FlaskConical className="h-3.5 w-3.5" />}
                >
                  Over-withdraw as {accountUser.name}
                </Button>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line bg-surface-raised px-5 py-3 text-[10.5px] text-faint">
              <span className="inline-flex items-center gap-1.5">
                <Fuel className="h-3 w-3" />
                Gas limit {Number(LAB.gasLimit).toLocaleString("en-US")} per call
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CircleDollarSign className="h-3 w-3" />
                Reverted calls pay gas, but move no ETH
              </span>
            </div>
          </section>
        </div>

        <aside className="min-w-0 space-y-5">
          <Card>
            <CardHeader
              title="Active signer"
              eyebrow="Account snapshot"
              icon={<Wallet className="h-4 w-4" />}
              action={
                <span
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-raised px-2 py-0.5 text-[10px] font-medium"
                  style={{ color: ACCOUNT_COLORS[accountId].hex }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{
                      backgroundColor: ACCOUNT_COLORS[accountId].hex,
                    }}
                  />
                  {accountUser.name}
                </span>
              }
            />
            <CardBody>
              {vault.error ? (
                <DataError message={vault.error} onRetry={vault.refresh} />
              ) : vault.loading ? (
                <SkeletonRows rows={3} />
              ) : accountState ? (
                <>
                  <div className="flex items-center gap-3">
                    <AccountAvatar
                      id={accountId}
                      name={accountUser.name}
                      size="lg"
                    />
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-ink">
                        {accountUser.name}
                      </p>
                      <AddressChip address={accountUser.address} />
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <div className="rounded-lg border border-line bg-inset px-3 py-2.5">
                      <p className="micro-label">Wallet</p>
                      <p className="mono mt-1 text-[13px] font-medium tabular text-ink">
                        {formatEth(accountState.walletBalance, 4)}{" "}
                        <span className="text-[10px] font-normal text-faint">
                          ETH
                        </span>
                      </p>
                    </div>
                    <div className="rounded-lg border border-line bg-inset px-3 py-2.5">
                      <p className="micro-label">In vault</p>
                      <p className="mono mt-1 text-[13px] font-medium tabular text-ink">
                        {formatEth(accountState.depositedBalance, 4)}{" "}
                        <span className="text-[10px] font-normal text-faint">
                          ETH
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="mt-4">
                    <div className="mb-1.5 flex items-center justify-between text-[10.5px]">
                      <span className="text-faint">Share of vault deposits</span>
                      <span className="mono tabular text-muted">
                        {formatPercent(accountState.share)}
                      </span>
                    </div>
                    <ProgressBar
                      value={accountState.share}
                      tone="accent"
                    />
                    <div className="mt-2 flex items-center justify-between text-[10px] text-faint">
                      <span>
                        deposits[{shortHash(accountUser.address)}]
                      </span>
                      <span className="mono tabular">
                        {formatEth(accountState.depositedBalance, 6)} ETH
                      </span>
                    </div>
                  </div>
                </>
              ) : null}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Before you sign"
              eyebrow={`${action}() checks`}
              icon={<ShieldCheck className="h-4 w-4" />}
              action={
                <Link
                  to={`/solidity?fn=${action}`}
                  className="text-[10.5px] font-medium text-accent hover:text-accent-strong"
                >
                  Source
                </Link>
              }
            />
            <CardBody className="space-y-2.5">
              {(isDeposit
                ? [
                    {
                      code: "require(msg.value > 0, …)",
                      text: "Rejects calls that attach no ETH.",
                    },
                    {
                      code: "deposits[msg.sender] += msg.value",
                      text: "Credits the caller — never tx.origin or a hard-coded address.",
                    },
                    {
                      code: "totalDeposits += msg.value",
                      text: "Tracks the sum of all deposits.",
                    },
                    {
                      code: "emit Deposit(…)",
                      text: "Writes an event log to the receipt.",
                    },
                  ]
                : [
                    {
                      code: "modifier nonReentrant()",
                      text: "Locks _lockStatus while withdraw() runs.",
                    },
                    {
                      code: "require(amount > 0, …)",
                      text: "Rejects zero-value withdrawals.",
                    },
                    {
                      code: "amount <= deposits[msg.sender]",
                      text: "You can only withdraw your own deposited balance.",
                    },
                    {
                      code: "Effects before interaction",
                      text: "Balances update, then ETH is sent last with call{value: amount}.",
                    },
                  ]
              ).map((item) => (
                <div key={item.code} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success/80" />
                  <div className="min-w-0">
                    <p className="mono break-words text-[10.5px] text-ink">
                      {item.code}
                    </p>
                    <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">
                      {item.text}
                    </p>
                  </div>
                </div>
              ))}
              <div className="mt-3 rounded-lg border border-line bg-inset px-3 py-2 text-[10px] leading-relaxed text-faint">
                SimpleVault follows Checks-Effects-Interactions: accounting
                updates before any external call.
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title={`${accountUser.name}'s activity`}
              eyebrow="Latest transactions"
              icon={<ArrowRight className="h-4 w-4" />}
            />
            <CardBody className="px-0 pb-0">
              {history.loading ? (
                <div className="px-5 pb-4">
                  <SkeletonRows rows={2} />
                </div>
              ) : history.error ? (
                <div className="px-5 pb-4">
                  <DataError message={history.error} onRetry={history.refresh} />
                </div>
              ) : recentForAccount.length === 0 ? (
                <p className="px-5 pb-5 text-[11px] leading-relaxed text-muted">
                  {accountUser.name} has not sent a vault transaction yet. Make
                  the first deposit to see it here.
                </p>
              ) : (
                <div className="border-t border-line">
                  {recentForAccount.map((tx) => (
                    <Link
                      key={tx.hash}
                      to={`/visualizer?tx=${tx.hash}`}
                      className="flex items-center gap-2.5 border-b border-line/60 px-5 py-2.5 transition-colors last:border-b-0 hover:bg-elevated/40"
                    >
                      <StatusBadge status={tx.status} />
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-medium text-ink">
                          {tx.operation === "deposit"
                            ? "Deposit"
                            : tx.operation === "withdraw"
                              ? "Withdrawal"
                              : tx.functionName}
                        </p>
                        <p className="mono text-[9.5px] text-faint">
                          {shortHash(tx.hash)} · block #{tx.blockNumber}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="mono text-[10px] tabular text-muted">
                          {formatRelativeTime(tx.timestamp)}
                        </p>
                        <p className="text-[9px] text-faint">Trace →</p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>

          <Notice tone="info" compact>
            <span className="inline-flex items-start gap-1.5">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue" />
              <span>
                Signing happens in this tab with the public Hardhat development
                keys. They control no real funds and only work on chain{" "}
                {deployment.network.chainId}.
              </span>
            </span>
          </Notice>
        </aside>
      </div>
    </div>
  );
}
