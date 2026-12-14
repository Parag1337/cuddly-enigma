import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  Blocks,
  CircleX,
  FlaskConical,
  Fuel,
  GraduationCap,
  Landmark,
  ShieldCheck,
} from "lucide-react";
import { Link } from "react-router-dom";

import { AccountPositions } from "../components/dashboard/AccountPositions";
import { ContractCard } from "../components/dashboard/ContractCard";
import { NetworkPulse } from "../components/dashboard/NetworkPulse";
import { NetworkStrip } from "../components/dashboard/NetworkStrip";
import { RecentActivity } from "../components/dashboard/RecentActivity";
import { AnimatedNumber } from "../components/ui/AnimatedNumber";
import { Badge } from "../components/ui/Badge";
import { ButtonLink } from "../components/ui/Button";
import { PageHeader } from "../components/ui/PageHeader";
import { StatCard } from "../components/ui/StatCard";
import { useChainHistory, useVaultSnapshot } from "../hooks/useLabData";
import { formatEth, formatGas, formatInteger, weiToEthNumber } from "../utils/format";

function learningPath() {
  return [
    {
      step: "01",
      title: "Send a real transaction",
      description:
        "Choose Alice, Bob or Charlie and deposit ETH into SimpleVault from the local chain.",
      to: "/simulator?account=alice&action=deposit&amount=0.5",
      action: "Open simulator",
      icon: FlaskConical,
    },
    {
      step: "02",
      title: "Follow all seven stages",
      description:
        "Trace signing, inclusion, EVM execution, contract checks, state and the receipt.",
      to: "/visualizer",
      action: "Open visualizer",
      icon: Activity,
    },
    {
      step: "03",
      title: "Read the contract that ran",
      description:
        "Connect each Solidity line — msg.sender, require, events, CEI — to real chain data.",
      to: "/solidity?fn=deposit",
      action: "Open Solidity",
      icon: ShieldCheck,
    },
  ];
}

export function Dashboard() {
  const vault = useVaultSnapshot();
  const history = useChainHistory();

  const vaultTransactions =
    history.data?.transactions.filter((tx) => !tx.isDeployment) ?? [];
  const successCount = vaultTransactions.filter(
    (tx) => tx.status === "success",
  ).length;
  const failedCount = vaultTransactions.filter(
    (tx) => tx.status === "failed",
  ).length;
  const totalDeposits = vault.data?.totalDeposits ?? 0n;
  const totalGasUsed = vaultTransactions.reduce(
    (total, tx) => total + tx.gasUsed,
    0n,
  );
  const totalFees = vaultTransactions.reduce(
    (total, tx) => total + tx.fee,
    0n,
  );

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Local Ethereum laboratory"
        title="Understand Ethereum by running it."
        description={
          <>
            EtherSim wires a compiled Solidity contract to a real Hardhat node.
            Every balance, block, transaction hash, event and gas value on this
            screen is read from that chain — never mocked.
          </>
        }
        badge={
          <Badge tone="accent" dot>
            Chain 31337 · local only
          </Badge>
        }
        actions={
          <>
            <ButtonLink
              to="/simulator?account=alice&action=deposit&amount=0.5"
              variant="primary"
              size="md"
              leftIcon={<ArrowDownToLine className="h-4 w-4" />}
            >
              Make a deposit
            </ButtonLink>
            <ButtonLink
              to="/explorer"
              variant="secondary"
              size="md"
              leftIcon={<Blocks className="h-4 w-4" />}
            >
              Explore the chain
            </ButtonLink>
          </>
        }
      />

      <NetworkStrip />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Vault deposits"
          icon={Landmark}
          tone="accent"
          value={
            vault.loading ? (
              "—"
            ) : (
              <span>
                <AnimatedNumber
                  value={weiToEthNumber(totalDeposits)}
                  format={(current) =>
                    new Intl.NumberFormat("en-US", {
                      maximumFractionDigits: 4,
                    }).format(current)
                  }
                  ariaLabel={`${formatEth(totalDeposits, 5)} ETH deposited`}
                />
                <span className="ml-1.5 text-[13px] font-medium text-muted">
                  ETH
                </span>
              </span>
            )
          }
          caption={
            vault.data
              ? `${formatEth(vault.data.contractBalance, 5)} ETH held by the contract`
              : "Sum of every account's deposits"
          }
          footer={
            <div className="flex items-center gap-2 text-[10px] text-faint">
              <span className="live-dot" aria-hidden="true" />
              Updated from block #{vault.data?.blockNumber ?? "—"}
            </div>
          }
        />

        <StatCard
          label="Vault transactions"
          icon={FlaskConical}
          tone="blue"
          value={history.loading ? "—" : formatInteger(vaultTransactions.length)}
          caption={
            history.data
              ? `${successCount} confirmed · ${failedCount} reverted`
              : "Deposits, withdrawals and failed attempts"
          }
          footer={
            <Link
              to="/explorer"
              className="inline-flex items-center gap-1 text-[10.5px] font-medium text-accent hover:text-accent-strong"
            >
              Inspect transactions
              <ArrowRight className="h-3 w-3" />
            </Link>
          }
        />

        <StatCard
          label="Gas consumed"
          icon={Fuel}
          tone="violet"
          value={history.loading ? "—" : formatGas(totalGasUsed)}
          caption={
            history.data
              ? `Actual gas used by vault calls · ${formatEth(totalFees, 6)} ETH in fees`
              : "Actual gas used by every vault call"
          }
          footer={
            <span className="text-[10px] text-faint">
              Reverted attempts still pay for gas
            </span>
          }
        />

        <StatCard
          label="Reverted attempts"
          icon={CircleX}
          tone="warning"
          value={history.loading ? "—" : formatInteger(failedCount)}
          caption="Failed calls that were mined, charged gas and changed no contract state."
          footer={
            <Link
              to="/simulator?lab=revert"
              className="inline-flex items-center gap-1 text-[10.5px] font-medium text-accent hover:text-accent-strong"
            >
              Run a revert experiment
              <ArrowUpRight className="h-3 w-3" />
            </Link>
          }
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-5">
          <RecentActivity />
          <div className="grid gap-5 lg:grid-cols-2">
            <ContractCard />
            <AccountPositions />
          </div>
        </div>
        <div className="space-y-5">
          <NetworkPulse />
          <section className="panel lab-grid overflow-hidden p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="micro-label">Guided lab</p>
                <h2 className="mt-1 text-[15px] font-semibold tracking-tight text-ink">
                  From Solidity to state change
                </h2>
                <p className="mt-1.5 max-w-md text-xs leading-relaxed text-muted">
                  Follow a single deposit through the stack. Each step opens the
                  real tool with the right context already selected.
                </p>
              </div>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <GraduationCap className="h-4 w-4" />
              </span>
            </div>
            <ol className="mt-4 space-y-1.5">
              {learningPath().map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.step}>
                    <Link
                      to={item.to}
                      className="group flex items-start gap-3 rounded-xl border border-transparent p-2.5 transition-colors hover:border-line hover:bg-elevated/50"
                    >
                      <span className="mono mt-0.5 text-[10px] font-semibold text-accent">
                        {item.step}
                      </span>
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-elevated text-muted group-hover:text-ink">
                        <Icon className="h-3 w-3" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-[12px] font-medium text-ink">
                            {item.title}
                          </span>
                          <ArrowUpRight className="h-3 w-3 shrink-0 text-faint transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent" />
                        </span>
                        <span className="mt-0.5 block text-[10.5px] leading-relaxed text-muted">
                          {item.description}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
            <Link
              to="/learn"
              className="mt-3 flex items-center justify-center gap-1.5 border-t border-line pt-3 text-[10.5px] font-medium text-muted transition-colors hover:text-accent"
            >
              <GraduationCap className="h-3 w-3" />
              Browse the learning center
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
