import { RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { RPC_URL } from "../../config/deployment";
import { useLab } from "../../context/LabContext";
import { cn } from "../../utils/cn";
import { formatGwei } from "../../utils/format";
import { AddressChip } from "../ui/AddressChip";
import { Badge } from "../ui/Badge";
import { CopyButton } from "../ui/CopyButton";

function Item({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className="micro-label">{label}</p>
      <div className="mt-1">{children}</div>
    </div>
  );
}

export function NetworkStrip() {
  const {
    connection,
    chainId,
    blockNumber,
    gasPrice,
    deployment,
    deploymentStatus,
    expectedChainId,
    refresh,
    lastUpdated,
  } = useLab();

  const isReady = deploymentStatus === "ready";

  return (
    <section className="panel lab-grid px-4 py-3.5 sm:px-5">
      <div className="grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-3 lg:flex lg:items-center lg:gap-0">
        <Item label="Environment" className="col-span-2 sm:col-span-1 lg:min-w-[190px] lg:pr-5">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                connection === "online"
                  ? "bg-success shadow-[0_0_0_3px_var(--success-soft)]"
                  : connection === "connecting"
                    ? "bg-warning"
                    : "bg-danger",
              )}
            />
            <span className="text-[12.5px] font-medium text-ink">
              {connection === "online" ? "Hardhat local node" : connection === "connecting" ? "Connecting…" : "Node offline"}
            </span>
            <Badge tone="accent" className="hidden sm:inline-flex">
              LOCAL
            </Badge>
          </div>
          <p className="mono mt-0.5 truncate text-[10px] text-faint">{RPC_URL}</p>
        </Item>

        <div className="hidden h-8 w-px bg-line lg:mx-5 lg:block" />

        <Item label="Chain ID" className="lg:min-w-[92px]">
          <span className="mono text-[12.5px] text-ink">{chainId ?? expectedChainId}</span>
        </Item>

        <div className="hidden h-8 w-px bg-line lg:mx-5 lg:block" />

        <Item label="Block" className="lg:min-w-[92px]">
          <span className="mono text-[12.5px] tabular text-ink">
            #{blockNumber ?? "—"}
          </span>
        </Item>

        <div className="hidden h-8 w-px bg-line lg:mx-5 lg:block" />

        <Item label="Gas price" className="lg:min-w-[110px]">
          <span className="mono text-[12.5px] text-ink">
            {gasPrice !== null ? `${formatGwei(gasPrice)} gwei` : "—"}
          </span>
        </Item>

        <div className="hidden h-8 w-px bg-line lg:mx-5 lg:block" />

        <Item label="SimpleVault" className="col-span-2 min-w-0 sm:col-span-3 lg:flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={isReady ? "success" : "warning"} dot>
              {isReady
                ? "Deployed"
                : deploymentStatus === "missing"
                  ? "Not deployed"
                  : "Unavailable"}
            </Badge>
            <AddressChip address={deployment.contract.address} />
            <Link
              to="/solidity"
              className="text-[10.5px] font-medium text-accent hover:text-accent-strong"
            >
              View source
            </Link>
          </div>
        </Item>

        <button
          type="button"
          onClick={() => {
            void refresh();
          }}
          className="col-span-2 mt-0.5 inline-flex h-7 items-center justify-center gap-1.5 self-start rounded-lg border border-line bg-surface px-2.5 text-[10.5px] font-medium text-muted transition-colors hover:border-line-strong hover:text-ink sm:col-span-1 lg:ml-4"
          aria-label="Refresh network status"
          title="Refresh network status"
        >
          <RefreshCw
            className={cn(
              "h-3.5 w-3.5",
              connection === "connecting" && "animate-spin",
            )}
          />
          Refresh
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line/70 pt-2.5 text-[10px] text-faint">
        <span>
          Last sync{" "}
          {lastUpdated !== null
            ? new Date(lastUpdated).toLocaleTimeString()
            : "waiting"}
        </span>
        <span className="hidden h-2.5 w-px bg-line sm:block" />
        <span>Automine · no pending pool</span>
        <span className="hidden h-2.5 w-px bg-line sm:block" />
        <span>All values are read from the local JSON-RPC node</span>
        <span className="ml-auto hidden items-center gap-1 sm:flex">
          <CopyButton
            value={deployment.contract.address}
            label="Copy contract address"
          />
          <span>contract address</span>
        </span>
      </div>
    </section>
  );
}
