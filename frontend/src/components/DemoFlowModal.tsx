import {
  ArrowUpRight,
  CheckCircle2,
  Circle,
  FlaskConical,
  Play,
  RefreshCw,
  RotateCcw,
  Terminal,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import { RPC_URL } from "../config/deployment";
import { useLab } from "../context/LabContext";
import { cn } from "../utils/cn";
import { Button } from "./ui/Button";
import { CopyButton } from "./ui/CopyButton";
import { Modal } from "./ui/Modal";
import { Notice } from "./ui/Notice";

interface DemoFlowModalProps {
  open: boolean;
  onClose: () => void;
}

export function DemoFlowModal({ open, onClose }: DemoFlowModalProps) {
  const navigate = useNavigate();
  const {
    connection,
    deploymentStatus,
    deployContract,
    isDeploying,
    refresh,
  } = useLab();

  const online = connection === "online";
  const ready = online && deploymentStatus === "ready";

  const go = (path: string) => {
    onClose();
    navigate(path);
  };

  const steps = [
    {
      title: "Start the local chain",
      body: (
        <>
          Run the development node in a terminal. EtherSim will connect to{" "}
          <span className="mono text-[10.5px]">{RPC_URL}</span>. This is a
          private, in-memory Ethereum simulation.
        </>
      ),
      done: online,
      command: "npm run chain",
    },
    {
      title: "Deploy the vault",
      body: (
        <>
          Deploy <span className="mono text-[10.5px]">SimpleVault</span> and
          generate the frontend manifest. The vault address, ABI, bytecode and
          source code all come from the real deployment.
        </>
      ),
      done: ready,
      command: "npm run deploy",
      action: !ready && online ? (
        <Button
          size="sm"
          variant="secondary"
          loading={isDeploying}
          onClick={() => {
            void deployContract().catch(() => undefined);
          }}
        >
          Deploy from browser
        </Button>
      ) : null,
    },
    {
      title: "Make a deposit as Alice",
      body: (
        <>
          Open the simulator with Alice selected and 0.5 ETH prefilled. Submit
          the transaction and watch EtherSim route you to the live execution
          visualizer.
        </>
      ),
      done: false,
      action: (
        <Button
          size="sm"
          variant="primary"
          onClick={() =>
            go("/simulator?account=alice&action=deposit&amount=0.5")
          }
          leftIcon={<FlaskConical className="h-3.5 w-3.5" />}
        >
          Open deposit demo
        </Button>
      ),
    },
    {
      title: "Follow the seven execution stages",
      body: (
        <>
          The visualizer shows the signed transaction, its block, EVM bytecode
          execution, the contract checks, committed state and the real receipt.
          Gas values and events are read from the local node.
        </>
      ),
      done: false,
      action: (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => go("/visualizer")}
          leftIcon={<Play className="h-3.5 w-3.5" />}
        >
          Open visualizer
        </Button>
      ),
    },
    {
      title: "Prove that failures revert",
      body: (
        <>
          Use the revert lab in the simulator to send a 0 ETH deposit or an
          over-withdrawal. Both are real transactions: they consume gas, emit no
          events and leave contract state unchanged.
        </>
      ),
      done: false,
      action: (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => go("/simulator?lab=revert")}
          leftIcon={<ArrowUpRight className="h-3.5 w-3.5" />}
        >
          Try a revert
        </Button>
      ),
    },
    {
      title: "Inspect the evidence",
      body: (
        <>
          Open the blockchain explorer to read the block hash, parent hash,
          sender, recipient, gas, status and decoded events. Then compare the
          results with the Solidity source.
        </>
      ),
      done: false,
      action: (
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => go("/explorer")}
          >
            Explorer
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => go("/solidity?fn=deposit")}
          >
            Solidity
          </Button>
        </div>
      ),
    },
    {
      title: "Reset for the next run",
      body: (
        <>
          Restore the post-deployment snapshot from Settings. This clears the
          vault, resets account balances and takes a new snapshot for the next
          presentation.
        </>
      ),
      done: false,
      action: (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => go("/settings")}
          leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
        >
          Open reset controls
        </Button>
      ),
    },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Academic demo flow"
      description="A seven-step EtherSim walkthrough for a university FinTech presentation. Every action uses the real local chain."
      size="lg"
      footer={
        <>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              void refresh();
            }}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Recheck environment
          </Button>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => go("/simulator")}
            leftIcon={<FlaskConical className="h-3.5 w-3.5" />}
          >
            Start in simulator
          </Button>
        </>
      }
    >
      <Notice tone={ready ? "success" : "info"} compact className="mb-4">
        {ready
          ? "Environment ready: local node connected and SimpleVault is deployed. You can run the full workflow now."
          : online
            ? "The local node is online, but SimpleVault is not ready. Deploy it before the deposit step."
            : "The local node is offline. Start it with `npm run chain` before beginning the presentation."}
      </Notice>

      <div className="mb-5 grid gap-2 rounded-xl border border-line bg-inset p-3 sm:grid-cols-2">
        <div className="flex items-center gap-3">
          <Terminal className="h-4 w-4 text-accent" />
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-faint">
              Terminal 1
            </p>
            <div className="flex items-center gap-1">
              <code className="mono text-[11px] text-ink">npm run chain</code>
              <CopyButton value="npm run chain" label="Copy chain command" />
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Play className="h-4 w-4 text-accent" />
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-faint">
              Terminal 2
            </p>
            <div className="flex items-center gap-1">
              <code className="mono text-[11px] text-ink">npm run deploy</code>
              <CopyButton value="npm run deploy" label="Copy deploy command" />
            </div>
          </div>
        </div>
      </div>

      <ol className="space-y-0">
        {steps.map((step, index) => {
          const isLast = index === steps.length - 1;
          return (
            <li key={step.title} className="relative flex gap-3.5 pb-5">
              {!isLast ? (
                <span className="absolute left-[9px] top-6 h-[calc(100%-18px)] w-px bg-line" />
              ) : null}
              <span
                className={cn(
                  "relative z-[1] mt-0.5 flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-full border",
                  step.done
                    ? "border-success/30 bg-success-soft text-success"
                    : "border-line bg-surface text-faint",
                )}
              >
                {step.done ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <Circle className="h-2.5 w-2.5" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-2">
                  <p className="text-[13px] font-semibold text-ink">
                    {step.title}
                  </p>
                  <span className="text-[10px] text-faint">
                    Step {index + 1}
                  </span>
                </div>
                <div className="mt-1 text-xs leading-relaxed text-muted">
                  {step.body}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {"command" in step && step.command ? (
                    <span className="inline-flex items-center gap-1 rounded-md border border-line bg-inset px-2 py-1">
                      <code className="mono text-[10.5px] text-ink">
                        {step.command}
                      </code>
                      <CopyButton value={step.command} />
                    </span>
                  ) : null}
                  {"action" in step && step.action ? step.action : null}
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="rounded-xl border border-line bg-surface-raised p-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-faint">
          Presentation tip
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Keep the execution visualizer open while explaining the pipeline. For
          the failure case, point out that the state cards stay unchanged while
          the gas fee is still deducted from the sender's wallet. That contrast
          is the core lesson.
        </p>
      </div>
    </Modal>
  );
}
