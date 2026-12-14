import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Code2,
  FileCode2,
  Landmark,
  Radio,
} from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { useLab } from "../../context/LabContext";
import { useVaultSnapshot } from "../../hooks/useLabData";
import { formatEth, shortHash } from "../../utils/format";
import { AddressChip } from "../ui/AddressChip";
import { Badge } from "../ui/Badge";
import { ButtonLink } from "../ui/Button";
import { Card, CardBody, CardHeader } from "../ui/Card";
import { CopyButton } from "../ui/CopyButton";

function Row({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line/60 py-2.5 last:border-0">
      <span className="text-[10.5px] text-faint">{label}</span>
      <div className="min-w-0 text-right">{children}</div>
    </div>
  );
}

export function ContractCard() {
  const { deployment, deploymentStatus, blockNumber, connection } = useLab();
  const { data } = useVaultSnapshot();

  const ready = connection === "online" && deploymentStatus === "ready";
  const statusBadge = (() => {
    if (ready) return <Badge tone="success" dot>Deployed</Badge>;
    if (deploymentStatus === "missing")
      return <Badge tone="warning" dot>Not deployed</Badge>;
    if (deploymentStatus === "wrong-network")
      return <Badge tone="danger" dot>Wrong chain</Badge>;
    if (deploymentStatus === "offline")
      return <Badge tone="danger" dot>Node offline</Badge>;
    return <Badge tone="neutral" dot>Checking</Badge>;
  })();

  return (
    <Card className="h-full">
      <CardHeader
        title="Vault contract"
        eyebrow="Deployment"
        description="SimpleVault is compiled, deployed and read directly from the local chain."
        icon={<Landmark className="h-4 w-4" />}
        action={statusBadge}
      />
      <CardBody className="pt-0">
        <div className="rounded-xl border border-line bg-inset px-3.5 py-1">
          <Row label="Address">
            <AddressChip address={deployment.contract.address} />
          </Row>
          <Row label="Network">
            <span className="mono text-[10.5px] text-muted">
              Hardhat Local · {deployment.network.chainId}
            </span>
          </Row>
          <Row label="Deployment block">
            <Link
              to={`/explorer?block=${deployment.contract.deploymentBlock}`}
              className="mono text-[10.5px] text-accent hover:text-accent-strong"
            >
              #{deployment.contract.deploymentBlock}
            </Link>
          </Row>
          <Row label="Deploy transaction">
            <span className="inline-flex items-center gap-1">
              <Link
                to={`/explorer?tx=${deployment.contract.deploymentTxHash}`}
                className="mono text-[10.5px] text-accent hover:text-accent-strong"
                title={deployment.contract.deploymentTxHash}
              >
                {shortHash(deployment.contract.deploymentTxHash)}
              </Link>
              <CopyButton
                value={deployment.contract.deploymentTxHash}
                label="Copy deployment transaction hash"
              />
            </span>
          </Row>
          <Row label="Compiler">
            <span className="mono text-[10.5px] text-muted">
              {deployment.contract.compilerVersion.split("+")[0]}
            </span>
          </Row>
          <Row label="Contract balance">
            <span className="mono text-[10.5px] tabular text-ink">
              {data ? `${formatEth(data.contractBalance, 5)} ETH` : "—"}
            </span>
          </Row>
          <Row label="Current block">
            <span className="mono text-[10.5px] tabular text-muted">
              #{blockNumber ?? "—"}
            </span>
          </Row>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <ButtonLink
            to="/simulator?account=alice&action=deposit"
            variant="primary"
            size="sm"
            leftIcon={<ArrowDownToLine className="h-3.5 w-3.5" />}
            className="w-full"
          >
            Deposit
          </ButtonLink>
          <ButtonLink
            to="/simulator?account=alice&action=withdraw"
            variant="secondary"
            size="sm"
            leftIcon={<ArrowUpFromLine className="h-3.5 w-3.5" />}
            className="w-full"
          >
            Withdraw
          </ButtonLink>
          <ButtonLink
            to="/solidity"
            variant="secondary"
            size="sm"
            leftIcon={<FileCode2 className="h-3.5 w-3.5" />}
            className="w-full"
          >
            Read source
          </ButtonLink>
          <ButtonLink
            to="/visualizer"
            variant="secondary"
            size="sm"
            leftIcon={<Radio className="h-3.5 w-3.5" />}
            className="w-full"
          >
            Trace execution
          </ButtonLink>
        </div>

        <Link
          to="/solidity"
          className="mt-3 flex items-center justify-center gap-1.5 text-[10.5px] font-medium text-muted transition-colors hover:text-accent"
        >
          <Code2 className="h-3 w-3" />
          Open Solidity explorer
        </Link>
      </CardBody>
    </Card>
  );
}
