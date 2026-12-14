import { ArrowRight, Wallet } from "lucide-react";
import { Link } from "react-router-dom";

import { useVaultSnapshot } from "../../hooks/useLabData";
import type { AccountState } from "../../types";
import { formatEth, formatPercent, shortAddress } from "../../utils/format";
import { AccountAvatar, ACCOUNT_COLORS } from "../ui/AccountAvatar";
import { ButtonLink } from "../ui/Button";
import { Card, CardBody, CardHeader } from "../ui/Card";
import { DataError, SkeletonRows } from "../ui/States";

function AccountRow({ account }: { account: AccountState }) {
  return (
    <Link
      to={`/simulator?account=${account.id}`}
      className="group grid grid-cols-[1.35fr_1fr_1fr] items-center gap-3 border-t border-line/70 px-5 py-3 transition-colors hover:bg-elevated/50 sm:grid-cols-[1.3fr_1fr_1fr_0.9fr]"
      title={`Open the simulator as ${account.name}`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <AccountAvatar id={account.id} name={account.name} size="sm" />
        <div className="min-w-0">
          <p className="truncate text-[12.5px] font-medium text-ink">
            {account.name}
          </p>
          <p className="mono text-[9.5px] text-faint">
            {shortAddress(account.address)}
          </p>
        </div>
      </div>
      <div className="text-right sm:text-left">
        <p className="mono text-[11.5px] tabular text-ink">
          {formatEth(account.walletBalance, 4)}
        </p>
        <p className="text-[9.5px] text-faint">ETH wallet</p>
      </div>
      <div className="text-right sm:text-left">
        <p className="mono text-[11.5px] tabular text-ink">
          {formatEth(account.depositedBalance, 4)}
        </p>
        <p className="text-[9.5px] text-faint">ETH deposited</p>
      </div>
      <div className="hidden min-w-0 sm:block">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] tabular text-muted">
            {formatPercent(account.share)}
          </span>
          <ArrowRight className="h-3 w-3 text-faint opacity-0 transition-opacity group-hover:opacity-100" />
        </div>
        <div className="mt-1 h-1 overflow-hidden rounded-full bg-elevated">
          <div
            className="h-full rounded-full transition-[width] duration-500"
            style={{
              width: `${Math.min(100, account.share)}%`,
              backgroundColor: ACCOUNT_COLORS[account.id].hex,
            }}
          />
        </div>
      </div>
    </Link>
  );
}

export function AccountPositions() {
  const { data, loading, error, refresh } = useVaultSnapshot();

  return (
    <Card>
      <CardHeader
        title="Account positions"
        eyebrow="Live balances"
        description="Wallet balances and vault deposits for the three local Hardhat accounts."
        icon={<Wallet className="h-4 w-4" />}
        action={
          <ButtonLink to="/simulator" variant="ghost" size="sm">
            Open simulator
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
            <SkeletonRows rows={3} />
          </div>
        ) : data ? (
          <>
            <div className="hidden grid-cols-[1.3fr_1fr_1fr_0.9fr] gap-3 border-y border-line bg-inset/60 px-5 py-2 sm:grid">
              <span className="micro-label">Account</span>
              <span className="micro-label">Wallet</span>
              <span className="micro-label">In vault</span>
              <span className="micro-label">Vault share</span>
            </div>
            {data.accounts.map((account) => (
              <AccountRow key={account.id} account={account} />
            ))}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface-raised px-5 py-3">
              <div>
                <p className="micro-label">Total vault</p>
                <p className="mt-0.5 font-display text-[15px] font-semibold tabular text-ink">
                  {formatEth(data.totalDeposits, 5)} ETH
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] text-faint">
                  Contract ETH balance
                </p>
                <p className="mono mt-0.5 text-[11px] tabular text-muted">
                  {formatEth(data.contractBalance, 5)} ETH
                </p>
              </div>
            </div>
          </>
        ) : null}
      </CardBody>
    </Card>
  );
}
