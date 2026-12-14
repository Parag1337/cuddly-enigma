import {
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  FileCode2,
  KeyRound,
  Laptop,
  Moon,
  Network,
  Play,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldAlert,
  Sun,
  Trash2,
  TriangleAlert,
  UserRound,
  Wallet,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { AccountAvatar } from "../components/ui/AccountAvatar";
import { AddressChip } from "../components/ui/AddressChip";
import { Badge } from "../components/ui/Badge";
import { Button, ButtonLink } from "../components/ui/Button";
import { CopyButton } from "../components/ui/CopyButton";
import { Modal } from "../components/ui/Modal";
import { Notice } from "../components/ui/Notice";
import { PageHeader } from "../components/ui/PageHeader";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { Switch } from "../components/ui/Switch";
import { baseDeployment, LAB, RPC_URL, STORAGE_KEYS } from "../config/deployment";
import { useLab } from "../context/LabContext";
import { useTheme } from "../context/ThemeContext";
import { useVaultSnapshot } from "../hooks/useLabData";
import type { LocalUser, ThemeMode } from "../types";
import { cn } from "../utils/cn";
import {
  formatDateTime,
  formatEth,
  formatGwei,
  shortAddress,
} from "../utils/format";

type ConfirmAction = "deploy" | "reset" | "clear" | null;

function Panel({
  title,
  description,
  icon,
  badge,
  children,
  className,
}: {
  title: string;
  description?: string;
  icon: ReactNode;
  badge?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("panel overflow-hidden", className)}>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-3.5">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
            {icon}
          </span>
          <div className="min-w-0">
            <h2 className="text-[13px] font-semibold tracking-tight text-ink">
              {title}
            </h2>
            {description ? (
              <p className="mt-0.5 max-w-2xl text-[10.5px] leading-relaxed text-muted">
                {description}
              </p>
            ) : null}
          </div>
        </div>
        {badge ? <div className="shrink-0">{badge}</div> : null}
      </header>
      <div className="px-5 py-4">{children}</div>
    </section>
  );
}

function DataRow({
  label,
  children,
  mono = false,
}: {
  label: string;
  children: ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-line/60 py-2 first:border-t-0">
      <span className="text-[10px] text-faint">{label}</span>
      <span
        className={cn(
          "min-w-0 text-right text-[10.5px] text-ink",
          mono && "mono break-all",
        )}
      >
        {children}
      </span>
    </div>
  );
}

function AccountRow({
  user,
  walletBalance,
  depositedBalance,
  revealed,
  onToggleReveal,
}: {
  user: LocalUser;
  walletBalance: bigint | null;
  depositedBalance: bigint | null;
  revealed: boolean;
  onToggleReveal: () => void;
}) {
  return (
    <div className="border-t border-line/60 py-3 first:border-t-0 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <AccountAvatar id={user.id} name={user.name} size="sm" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="text-[12px] font-semibold text-ink">{user.name}</p>
              <Badge tone="neutral">EOA</Badge>
            </div>
            <AddressChip address={user.address} />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="text-right">
            <p className="mono text-[10.5px] tabular text-muted">
              {walletBalance !== null
                ? `${formatEth(walletBalance, 4)} ETH wallet`
                : "—"}
            </p>
            <p className="mono text-[9px] tabular text-faint">
              {depositedBalance !== null
                ? `${formatEth(depositedBalance, 4)} ETH deposited`
                : "—"}
            </p>
          </div>
          <Button
            size="sm"
            variant="ghost"
            onClick={onToggleReveal}
            leftIcon={
              revealed ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )
            }
          >
            {revealed ? "Hide" : "Reveal"}
          </Button>
        </div>
      </div>
      {revealed ? (
        <div className="mt-2 flex items-center gap-1.5 rounded-lg border border-warning/25 bg-warning-soft px-2.5 py-1.5">
          <KeyRound className="h-3 w-3 shrink-0 text-warning" />
          <code className="mono min-w-0 flex-1 break-all text-[9.5px] text-ink">
            {user.privateKey}
          </code>
          <CopyButton value={user.privateKey} label="Copy private key" />
        </div>
      ) : null}
    </div>
  );
}

export function Settings() {
  const {
    connection,
    chainId,
    blockNumber,
    gasPrice,
    lastUpdated,
    deployment,
    deploymentStatus,
    deploymentError,
    deployContract,
    resetSimulation,
    refresh,
    isDeploying,
    isResetting,
    expectedChainId,
  } = useLab();
  const { theme, resolvedTheme, setTheme, reduceMotion, setReduceMotion } =
    useTheme();
  const vault = useVaultSnapshot();
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [actionBusy, setActionBusy] = useState(false);

  const ready = connection === "online" && deploymentStatus === "ready";
  const online = connection === "online";

  const users = baseDeployment.accounts.users;
  const balances = useMemo(() => {
    const map = new Map<string, { wallet: bigint; deposited: bigint }>();
    for (const account of vault.data?.accounts ?? []) {
      map.set(account.id, {
        wallet: account.walletBalance,
        deposited: account.depositedBalance,
      });
    }
    return map;
  }, [vault.data]);

  const allRevealed = users.every((user) => revealed.has(user.address));

  const toggleReveal = (address: string) => {
    setRevealed((current) => {
      const next = new Set(current);
      if (next.has(address)) next.delete(address);
      else next.add(address);
      return next;
    });
  };

  const toggleAll = () => {
    if (allRevealed) {
      setRevealed(new Set());
      return;
    }
    setRevealed(new Set(users.map((user) => user.address)));
  };

  const handleConfirm = async () => {
    if (confirmAction === "clear") {
      for (const key of Object.values(STORAGE_KEYS)) {
        localStorage.removeItem(key);
      }
      setConfirmAction(null);
      window.location.reload();
      return;
    }

    setActionBusy(true);
    try {
      if (confirmAction === "deploy") {
        await deployContract();
      } else if (confirmAction === "reset") {
        await resetSimulation();
      }
      setConfirmAction(null);
    } catch {
      // The context already surfaces the error as a toast. Keep the dialog open
      // so the action can be retried.
    } finally {
      setActionBusy(false);
    }
  };

  const actionMeta = {
    deploy: {
      title: "Deploy a fresh SimpleVault?",
      description:
        "This deploys new bytecode from the manifest and creates a new contract address and snapshot on the local node.",
      confirm: "Deploy fresh vault",
      variant: "primary" as const,
      body: (
        <div className="space-y-2.5">
          <Notice tone="warning" compact title="What changes">
            The active contract address and all vault activity move to the new
            deployment. The old contract may remain on chain, but EtherSim will
            no longer follow it. A fresh browser deployment writes a runtime
            override to local storage.
          </Notice>
          <div className="rounded-lg border border-line bg-inset px-3 py-2.5 text-[11px] leading-relaxed text-muted">
            The deployer is{" "}
            <span className="mono text-ink">
              {shortAddress(baseDeployment.accounts.deployer.address)}
            </span>
            . Deployment will consume real local gas from that account.
          </div>
        </div>
      ),
    },
    reset: {
      title: "Restore the post-deployment snapshot?",
      description:
        "This rewinds the local chain to the snapshot captured immediately after the active SimpleVault deployment.",
      confirm: "Reset simulation",
      variant: "danger" as const,
      body: (
        <div className="space-y-2.5">
          <Notice tone="danger" compact title="This erases lab activity">
            Every deposit, withdrawal, failed transaction and block mined after
            the snapshot will disappear. Account balances return to their
            post-deployment values and the vault becomes empty.
          </Notice>
          <div className="rounded-lg border border-line bg-inset px-3 py-2.5 text-[11px] leading-relaxed text-muted">
            Snapshot{" "}
            <span className="mono text-ink">
              {deployment.contract.snapshotId || "—"}
            </span>{" "}
            belongs to the current node process. If the Hardhat node was
            restarted, the reset falls back to deploying a fresh vault.
          </div>
        </div>
      ),
    },
    clear: {
      title: "Clear local EtherSim data?",
      description:
        "Removes the browser-side runtime deployment override and app preferences.",
      confirm: "Clear and reload",
      variant: "danger" as const,
      body: (
        <div className="space-y-2.5">
          <Notice tone="warning" compact title="The chain is not affected">
            This only clears data in this browser: runtime deployment overrides,
            theme, motion preference and pending transaction hints. It does not
            stop the node, delete blocks or change on-chain state.
          </Notice>
          <div className="rounded-lg border border-line bg-inset px-3 py-2.5">
            <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">
              Keys to remove
            </p>
            <ul className="mono mt-1 space-y-0.5 text-[9.5px] text-muted">
              {Object.values(STORAGE_KEYS).map((key) => (
                <li key={key}>{key}</li>
              ))}
            </ul>
          </div>
        </div>
      ),
    },
  } as const;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Settings"
        title="Appearance, network and reset controls."
        description="Tune the interface, inspect the real deployment, reveal the public Hardhat development keys and control the local lab lifecycle. Reset and deployment actions are confirmed before they run."
        badge={
          <Badge tone={ready ? "success" : "warning"} dot>
            {ready
              ? `Ready · chain ${chainId ?? expectedChainId}`
              : deploymentStatus === "offline"
                ? "Node offline"
                : "Deployment needs attention"}
          </Badge>
        }
        actions={
          <>
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                void refresh();
              }}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Recheck environment
            </Button>
            <ButtonLink
              to="/simulator?account=alice&action=deposit&amount=0.5"
              variant="primary"
              size="md"
              leftIcon={<Play className="h-3.5 w-3.5" />}
            >
              Open simulator
            </ButtonLink>
          </>
        }
      />

      {!ready ? (
        <Notice
          tone={online ? "warning" : "danger"}
          title={
            online
              ? "The local node is online, but SimpleVault is not ready"
              : "The local Hardhat node is unreachable"
          }
          action={
            online ? (
              <Button
                size="sm"
                variant="primary"
                loading={isDeploying}
                onClick={() => setConfirmAction("deploy")}
              >
                Deploy fresh vault
              </Button>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  void refresh();
                }}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              >
                Retry
              </Button>
            )
          }
        >
          {deploymentError ??
            (online
              ? "Deploy the compiled contract before using the simulator."
              : `Start the node with npm run chain. EtherSim expects ${RPC_URL}.`)}
        </Notice>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div className="min-w-0 space-y-5">
          <Panel
            title="Appearance"
            description="Theme and motion preferences are stored in this browser."
            icon={<Sun className="h-3.5 w-3.5" />}
            badge={
              <Badge tone="neutral">
                {resolvedTheme === "dark" ? "Dark" : "Light"} currently active
              </Badge>
            }
          >
            <div className="space-y-4">
              <div>
                <p className="text-[11px] font-semibold text-ink">Theme</p>
                <p className="mt-0.5 text-[10.5px] text-muted">
                  Choose a fixed theme or follow the operating system.
                </p>
                <SegmentedControl<ThemeMode>
                  ariaLabel="Theme"
                  value={theme}
                  onChange={setTheme}
                  className="mt-2"
                  options={[
                    { value: "dark", label: "Dark", icon: Moon },
                    { value: "light", label: "Light", icon: Sun },
                    { value: "system", label: "System", icon: Laptop },
                  ]}
                />
              </div>
              <div className="hairline" />
              <Switch
                checked={reduceMotion}
                onChange={setReduceMotion}
                label="Reduce motion"
                description="Disables transitions and animated counters across the lab. The operating system's reduced-motion preference is still respected."
              />
              <div className="rounded-lg border border-line bg-inset px-3 py-2 text-[10px] leading-relaxed text-faint">
                The interface defaults to dark. A light theme is available for
                projectors and printed screenshots.
              </div>
            </div>
          </Panel>

          <Panel
            title="Network"
            description="EtherSim connects to one Hardhat JSON-RPC endpoint. All reads and writes go through it."
            icon={<Network className="h-3.5 w-3.5" />}
            badge={
              <Badge tone={online ? "success" : "danger"} dot>
                {online ? "Online" : "Offline"}
              </Badge>
            }
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <DataRow label="RPC endpoint" mono>
                  {RPC_URL}
                </DataRow>
                <DataRow label="Expected chain ID" mono>
                  {expectedChainId}
                </DataRow>
                <DataRow label="Reported chain ID" mono>
                  {chainId ?? "—"}
                </DataRow>
                <DataRow label="Block height" mono>
                  #{blockNumber ?? "—"}
                </DataRow>
              </div>
              <div>
                <DataRow label="Gas price" mono>
                  {gasPrice !== null ? `${formatGwei(gasPrice)} gwei` : "—"}
                </DataRow>
                <DataRow label="Block production">
                  Automine · one transaction, one block
                </DataRow>
                <DataRow label="Last poll" mono>
                  {lastUpdated !== null
                    ? new Date(lastUpdated).toLocaleTimeString("en-US")
                    : "—"}
                </DataRow>
                <DataRow label="Connection">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        online ? "bg-success" : "bg-danger",
                      )}
                    />
                    {online ? "eth_chainId responded" : "No response"}
                  </span>
                </DataRow>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Badge tone="violet">Hardhat 3 local node</Badge>
              <Badge tone="neutral">Automine</Badge>
              <Badge tone="neutral">No public peers</Badge>
              <span className="text-[9.5px] text-faint">
                Private development network · no real funds
              </span>
            </div>
          </Panel>

          <Panel
            title="Deployment"
            description="The address, transaction and compiler metadata of the active SimpleVault instance."
            icon={<FileCode2 className="h-3.5 w-3.5" />}
            badge={
              <Badge
                tone={
                  deploymentStatus === "ready"
                    ? "success"
                    : deploymentStatus === "checking"
                      ? "warning"
                      : "danger"
                }
                dot
              >
                {deploymentStatus}
              </Badge>
            }
          >
            <div className="space-y-4">
              <div className="rounded-xl border border-line bg-inset px-3.5 py-3">
                <p className="micro-label">Contract address</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <AddressChip address={deployment.contract.address} full />
                  <Badge tone="accent">SimpleVault</Badge>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <DataRow label="Deployer">
                    <AddressChip
                      address={deployment.contract.deployer}
                      copy={false}
                    />
                  </DataRow>
                  <DataRow label="Deployment block" mono>
                    #{deployment.contract.deploymentBlock}
                  </DataRow>
                  <DataRow label="Deployment gas" mono>
                    {Number(deployment.contract.deploymentGasUsed).toLocaleString(
                      "en-US",
                    )}
                  </DataRow>
                  <DataRow label="Deployed at" mono>
                    {deployment.generatedAt
                      ? formatDateTime(
                          new Date(deployment.generatedAt).getTime() / 1000,
                        )
                      : "—"}
                  </DataRow>
                </div>
                <div>
                  <DataRow label="Compiler" mono>
                    {deployment.contract.compilerVersion}
                  </DataRow>
                  <DataRow label="Optimizer" mono>
                    {deployment.contract.optimizer.enabled ? "enabled" : "disabled"}{" "}
                    · {deployment.contract.optimizer.runs} runs
                  </DataRow>
                  <DataRow label="Snapshot" mono>
                    {deployment.contract.snapshotId || "—"}
                  </DataRow>
                  <DataRow label="Chain ID" mono>
                    {deployment.network.chainId}
                  </DataRow>
                </div>
              </div>

              <div className="rounded-lg border border-line bg-surface-raised px-3 py-2">
                <p className="micro-label">Deployment transaction</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <Link
                    to={`/explorer?tx=${deployment.contract.deploymentTxHash}`}
                    className="mono break-all text-[10px] text-accent hover:text-accent-strong"
                  >
                    {deployment.contract.deploymentTxHash}
                  </Link>
                  <CopyButton
                    value={deployment.contract.deploymentTxHash}
                    label="Copy deployment transaction hash"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                <Button
                  variant="secondary"
                  size="md"
                  loading={isDeploying}
                  disabled={!online || actionBusy}
                  onClick={() => setConfirmAction("deploy")}
                  leftIcon={<Play className="h-3.5 w-3.5" />}
                >
                  Deploy fresh vault
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  loading={isResetting}
                  disabled={!ready || actionBusy}
                  onClick={() => setConfirmAction("reset")}
                  leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                >
                  Reset to snapshot
                </Button>
                <span className="text-[9.5px] leading-relaxed text-faint">
                  Reset requires the current node process. A fresh deployment
                  always works while the node is online.
                </span>
              </div>
            </div>
          </Panel>

          <Panel
            title="Local accounts"
            description="EtherSim signs in the browser with the standard Hardhat development keys. These keys are public and fund nothing."
            icon={<Wallet className="h-3.5 w-3.5" />}
            badge={
              <Button
                variant="ghost"
                size="sm"
                onClick={toggleAll}
                leftIcon={
                  allRevealed ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )
                }
              >
                {allRevealed ? "Hide all" : "Reveal all"}
              </Button>
            }
          >
            <Notice tone="warning" compact title="Development keys only">
              These private keys are derived from the well-known Hardhat
              mnemonic. Anyone can spend from these addresses. Never send real
              funds to them or reuse this setup on a public network.
            </Notice>

            <div className="mt-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface-raised px-3 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <UserRound className="h-3.5 w-3.5 shrink-0 text-violet" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-ink">
                      Deployer
                    </p>
                    <AddressChip
                      address={baseDeployment.accounts.deployer.address}
                    />
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    toggleReveal(baseDeployment.accounts.deployer.address)
                  }
                  leftIcon={
                    revealed.has(baseDeployment.accounts.deployer.address) ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )
                  }
                >
                  {revealed.has(baseDeployment.accounts.deployer.address)
                    ? "Hide"
                    : "Reveal"}
                </Button>
              </div>
              {revealed.has(baseDeployment.accounts.deployer.address) ? (
                <div className="mt-1.5 flex items-center gap-1.5 rounded-lg border border-warning/25 bg-warning-soft px-2.5 py-1.5">
                  <KeyRound className="h-3 w-3 shrink-0 text-warning" />
                  <code className="mono min-w-0 flex-1 break-all text-[9.5px] text-ink">
                    {baseDeployment.accounts.deployer.privateKey}
                  </code>
                  <CopyButton
                    value={baseDeployment.accounts.deployer.privateKey}
                    label="Copy deployer private key"
                  />
                </div>
              ) : null}
            </div>

            <div className="mt-3">
              {vault.error ? (
                <div className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-[10.5px] text-muted">
                  Vault balances could not be loaded: {vault.error}
                </div>
              ) : null}
              {users.map((user) => {
                const balance = balances.get(user.id);
                return (
                  <AccountRow
                    key={user.id}
                    user={user}
                    walletBalance={balance?.wallet ?? null}
                    depositedBalance={balance?.deposited ?? null}
                    revealed={revealed.has(user.address)}
                    onToggleReveal={() => toggleReveal(user.address)}
                  />
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
              <ButtonLink
                to="/simulator?account=alice&action=deposit&amount=0.5"
                variant="secondary"
                size="sm"
              >
                Use accounts in simulator
              </ButtonLink>
              <ButtonLink to="/explorer?tab=transactions" variant="ghost" size="sm">
                See account activity
              </ButtonLink>
            </div>
          </Panel>
        </div>

        <div className="min-w-0 space-y-5">
          <Panel
            title="Lab lifecycle"
            description="Reset for a repeatable demo, or deploy a fresh instance if the node was restarted."
            icon={<RotateCcw className="h-3.5 w-3.5" />}
          >
            <ol className="space-y-3">
              {[
                {
                  title: "Deploy once",
                  body: "The deploy script compiles SimpleVault, deploys it, captures a snapshot and writes the frontend manifest.",
                  done: ready,
                },
                {
                  title: "Run the experiments",
                  body: "Deposits, withdrawals, reverts and inspections all mutate the local chain.",
                  done: (blockNumber ?? 0) >
                    deployment.contract.deploymentBlock,
                },
                {
                  title: "Reset to the snapshot",
                  body: "The node rewinds to the post-deployment state and takes a new snapshot for the next run.",
                  done: false,
                },
              ].map((step, index) => (
                <li key={step.title} className="flex items-start gap-2.5">
                  <span
                    className={cn(
                      "mono mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-[8.5px] font-semibold",
                      step.done
                        ? "border-success/25 bg-success-soft text-success"
                        : "border-line bg-inset text-faint",
                    )}
                  >
                    {step.done ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      `0${index + 1}`
                    )}
                  </span>
                  <div>
                    <p className="text-[11.5px] font-semibold text-ink">
                      {step.title}
                    </p>
                    <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">
                      {step.body}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={!ready || actionBusy}
                onClick={() => setConfirmAction("reset")}
                loading={isResetting}
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              >
                Reset lab
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={!online || actionBusy}
                onClick={() => setConfirmAction("deploy")}
                loading={isDeploying}
                leftIcon={<Play className="h-3.5 w-3.5" />}
              >
                New deployment
              </Button>
            </div>
            <p className="mt-2 text-[9.5px] leading-relaxed text-faint">
              Resetting never stops the node. If the node was restarted, the
              snapshot is invalid and EtherSim deploys a new vault instead.
            </p>
          </Panel>

          <Panel
            title="Commands"
            description="The terminal workflow that backs this UI."
            icon={<Server className="h-3.5 w-3.5" />}
          >
            <div className="space-y-2">
              {[
                { cmd: "npm run chain", note: "Start the local Hardhat node" },
                { cmd: "npm run deploy", note: "Deploy and regenerate the manifest" },
                { cmd: "npm run test", note: "Run the contract test suite" },
                { cmd: "npm run dev", note: "Start chain + deploy + frontend" },
              ].map((item) => (
                <div
                  key={item.cmd}
                  className="flex items-center justify-between gap-2 rounded-lg border border-line bg-inset px-2.5 py-2"
                >
                  <div className="min-w-0">
                    <code className="mono block text-[10.5px] text-ink">
                      {item.cmd}
                    </code>
                    <p className="mt-0.5 text-[9px] text-faint">{item.note}</p>
                  </div>
                  <CopyButton value={item.cmd} label={`Copy ${item.cmd}`} />
                </div>
              ))}
            </div>
          </Panel>

          <Panel
            title="Local browser data"
            description="EtherSim stores preferences and a runtime deployment override in localStorage."
            icon={<Trash2 className="h-3.5 w-3.5" />}
          >
            <div className="rounded-lg border border-line bg-inset px-3 py-2.5">
              <p className="text-[10px] leading-relaxed text-muted">
                Clearing this data does not delete blocks, reset the vault or
                stop the node. It only removes browser-side state, then reloads
                the app.
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Badge tone="neutral">{Object.keys(STORAGE_KEYS).length} keys</Badge>
                <Badge tone="neutral">No cookies</Badge>
                <Badge tone="neutral">No analytics</Badge>
              </div>
            </div>
            <Button
              variant="danger"
              size="sm"
              className="mt-3"
              onClick={() => setConfirmAction("clear")}
              leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            >
              Clear local data
            </Button>
          </Panel>

          <Panel
            title="About EtherSim"
            description="An educational Ethereum laboratory built on a real local chain."
            icon={<BookOpen className="h-3.5 w-3.5" />}
          >
            <div className="space-y-2">
              <DataRow label="Version" mono>
                v{LAB.version}
              </DataRow>
              <DataRow label="Frontend">
                React · TypeScript · Vite · Tailwind
              </DataRow>
              <DataRow label="Chain client">
                Hardhat 3 · Solidity {deployment.contract.compilerVersion.split("+")[0]}
              </DataRow>
              <DataRow label="Contract">
                SimpleVault · {deployment.contract.optimizer.runs} optimizer runs
              </DataRow>
              <DataRow label="Network">
                {deployment.network.name} · chain {deployment.network.chainId}
              </DataRow>
            </div>
            <Notice tone="info" compact className="mt-3">
              All chain data is local test data. Gas values, balances and hashes
              are real outputs of the local EVM but have no market value.
            </Notice>
            <div className="mt-3 flex flex-wrap gap-2">
              <ButtonLink
                to="/learn"
                variant="secondary"
                size="sm"
                leftIcon={<BookOpen className="h-3.5 w-3.5" />}
              >
                Learning center
              </ButtonLink>
              <ButtonLink
                to="/solidity"
                variant="ghost"
                size="sm"
                leftIcon={<FileCode2 className="h-3.5 w-3.5" />}
              >
                Deployed source
              </ButtonLink>
            </div>
          </Panel>

          <div className="rounded-xl border border-line bg-surface px-4 py-3 text-[10px] leading-relaxed text-faint">
            <span className="inline-flex items-start gap-1.5">
              <TriangleAlert className="mt-0.5 h-3 w-3 shrink-0 text-warning" />
              Restart safety: node state is in memory. If you stop the Hardhat
              node, its blocks and snapshot vanish. Run{" "}
              <span className="mono text-muted">npm run deploy</span> after a
              restart, or use “Deploy fresh vault” once the node is online.
            </span>
          </div>
        </div>
      </div>

      <Modal
        open={confirmAction !== null}
        onClose={() => {
          if (!actionBusy) setConfirmAction(null);
        }}
        title={confirmAction ? actionMeta[confirmAction].title : ""}
        description={
          confirmAction ? actionMeta[confirmAction].description : undefined
        }
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={actionBusy}
              onClick={() => setConfirmAction(null)}
            >
              Cancel
            </Button>
            <Button
              variant={
                confirmAction ? actionMeta[confirmAction].variant : "primary"
              }
              size="sm"
              loading={actionBusy}
              onClick={() => {
                void handleConfirm();
              }}
              leftIcon={
                confirmAction === "reset" || confirmAction === "clear" ? (
                  <ShieldAlert className="h-3.5 w-3.5" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )
              }
            >
              {confirmAction ? actionMeta[confirmAction].confirm : "Confirm"}
            </Button>
          </>
        }
      >
        {confirmAction ? actionMeta[confirmAction].body : null}
      </Modal>
    </div>
  );
}
