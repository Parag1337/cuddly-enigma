import { Loader2, Play, RefreshCw, Terminal } from "lucide-react";

import { RPC_URL } from "../../config/deployment";
import { useLab } from "../../context/LabContext";
import { Button } from "../ui/Button";
import { Notice } from "../ui/Notice";

function Command({ children }: { children: string }) {
  return (
    <code className="mono rounded border border-line bg-surface px-1.5 py-0.5 text-[10.5px] text-ink">
      {children}
    </code>
  );
}

export function ConnectionBanner() {
  const {
    connection,
    deploymentStatus,
    deploymentError,
    connectionError,
    chainId,
    expectedChainId,
    deployContract,
    isDeploying,
    refresh,
  } = useLab();

  if (connection === "connecting") {
    return (
      <div className="mx-auto w-full max-w-[1500px] px-4 pt-4 sm:px-6 lg:px-8">
        <Notice tone="info" compact>
          <span className="inline-flex items-center gap-2">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
            Connecting to the local Hardhat node at{" "}
            <span className="mono text-[10.5px]">{RPC_URL}</span>…
          </span>
        </Notice>
      </div>
    );
  }

  if (connection === "offline") {
    return (
      <div className="mx-auto w-full max-w-[1500px] px-4 pt-4 sm:px-6 lg:px-8">
        <Notice
          tone="danger"
          title="Local node unreachable"
          action={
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
          }
        >
          Start the development chain in a terminal with <Command>npm run chain</Command>
          , then deploy the vault with <Command>npm run deploy</Command>. The app
          expects <span className="mono text-[10.5px]">{RPC_URL}</span>.
          {connectionError ? (
            <span className="mt-1 block text-[11px] text-faint">
              {connectionError}
            </span>
          ) : null}
        </Notice>
      </div>
    );
  }

  if (deploymentStatus === "wrong-network") {
    return (
      <div className="mx-auto w-full max-w-[1500px] px-4 pt-4 sm:px-6 lg:px-8">
        <Notice
          tone="danger"
          title="Unexpected chain"
          action={
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                void refresh();
              }}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Recheck
            </Button>
          }
        >
          The node reports chain <span className="mono">{chainId}</span>, but
          EtherSim was built for chain{" "}
          <span className="mono">{expectedChainId}</span>. Start the standard
          local Hardhat node with <Command>npm run chain</Command>.
        </Notice>
      </div>
    );
  }

  if (deploymentStatus === "missing") {
    return (
      <div className="mx-auto w-full max-w-[1500px] px-4 pt-4 sm:px-6 lg:px-8">
        <Notice
          tone="warning"
          title="SimpleVault is not deployed at the configured address"
          action={
            <Button
              size="sm"
              variant="primary"
              loading={isDeploying}
              onClick={() => {
                void deployContract().catch(() => undefined);
              }}
              leftIcon={<Play className="h-3.5 w-3.5" />}
            >
              Deploy now
            </Button>
          }
        >
          A fresh contract can be deployed from the compiled bytecode in the
          generated manifest. The vault starts empty and uses the standard local
          Hardhat accounts.
          {deploymentError ? (
            <span className="mt-1 block text-[11px] text-faint">
              {deploymentError}
            </span>
          ) : null}
        </Notice>
      </div>
    );
  }

  if (deploymentStatus === "checking" && deploymentError === null) {
    return null;
  }

  return null;
}

export function TerminalHint() {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] text-faint">
      <Terminal className="h-3.5 w-3.5" />
      Commands run from the project root
    </span>
  );
}
