import { keccak256, toUtf8Bytes } from "ethers";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AppWindow,
  ArrowRight,
  Blocks,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleX,
  Code2,
  Coins,
  Cpu,
  Database,
  FileCode2,
  Fuel,
  Globe2,
  Info,
  Landmark,
  Layers,
  LockKeyhole,
  ReceiptText,
  Server,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import {
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Link, useSearchParams } from "react-router-dom";

import { AddressChip, HashChip } from "../components/ui/AddressChip";
import { Badge, StatusBadge } from "../components/ui/Badge";
import { Button, ButtonLink } from "../components/ui/Button";
import { ProgressBar } from "../components/ui/ProgressBar";
import { RPC_URL, baseDeployment } from "../config/deployment";
import { useLab } from "../context/LabContext";
import { useChainHistory } from "../hooks/useLabData";
import type { TransactionSummary } from "../types";
import { cn } from "../utils/cn";
import {
  formatDateTime,
  formatEth,
  formatGas,
  formatGwei,
  shortHash,
} from "../utils/format";

type TopicId =
  | "blockchain"
  | "ethereum"
  | "smart-contracts"
  | "evm"
  | "gas"
  | "nodes"
  | "proof-of-stake"
  | "dapps"
  | "defi"
  | "transactions";

interface Topic {
  id: TopicId;
  index: string;
  title: string;
  kicker: string;
  summary: string;
  icon: LucideIcon;
  group: "Foundations" | "Ethereum internals" | "Applications";
}

const TOPICS: Topic[] = [
  {
    id: "blockchain",
    index: "01",
    title: "Blockchain",
    kicker: "A ledger that remembers",
    summary:
      "Blocks, hashes and consensus make a shared history that is expensive to rewrite.",
    icon: Blocks,
    group: "Foundations",
  },
  {
    id: "ethereum",
    index: "02",
    title: "Ethereum",
    kicker: "A world computer",
    summary:
      "A general-purpose state machine with accounts, Ether and executable contracts.",
    icon: Globe2,
    group: "Foundations",
  },
  {
    id: "smart-contracts",
    index: "03",
    title: "Smart contracts",
    kicker: "Programs with state",
    summary:
      "Solidity compiles to bytecode that lives at an address and runs deterministically.",
    icon: FileCode2,
    group: "Foundations",
  },
  {
    id: "evm",
    index: "04",
    title: "The EVM",
    kicker: "Where execution happens",
    summary:
      "A stack machine executes opcodes, charges gas and reverts all effects on failure.",
    icon: Cpu,
    group: "Ethereum internals",
  },
  {
    id: "gas",
    index: "05",
    title: "Gas",
    kicker: "The price of computation",
    summary:
      "Every opcode consumes gas. The transaction fee is gas used multiplied by gas price.",
    icon: Fuel,
    group: "Ethereum internals",
  },
  {
    id: "nodes",
    index: "06",
    title: "Nodes & validators",
    kicker: "Who keeps the chain",
    summary:
      "Nodes verify state and gossip transactions. Validators order blocks on mainnet.",
    icon: Server,
    group: "Ethereum internals",
  },
  {
    id: "proof-of-stake",
    index: "07",
    title: "Proof of Stake",
    kicker: "Economic security",
    summary:
      "Validators lock ETH and attest to blocks. Finality makes a block very hard to undo.",
    icon: LockKeyhole,
    group: "Ethereum internals",
  },
  {
    id: "dapps",
    index: "08",
    title: "dApps",
    kicker: "Software without a server room",
    summary:
      "A frontend talks to contracts through an RPC node; the chain holds the shared state.",
    icon: AppWindow,
    group: "Applications",
  },
  {
    id: "defi",
    index: "09",
    title: "DeFi",
    kicker: "Finance as primitives",
    summary:
      "Vaults, lending markets and exchanges are contracts that compose — and carry real risk.",
    icon: Coins,
    group: "Applications",
  },
  {
    id: "transactions",
    index: "10",
    title: "Transactions & blocks",
    kicker: "The evidence trail",
    summary:
      "Nonce, signature, calldata, gas and receipt logs make every state change auditable.",
    icon: ReceiptText,
    group: "Applications",
  },
];

function ArticleSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-6 first:mt-0">
      <h2 className="text-[15px] font-semibold tracking-tight text-ink">
        {title}
      </h2>
      <div className="mt-2 space-y-2.5 text-[12.5px] leading-relaxed text-muted">
        {children}
      </div>
    </section>
  );
}

function Callout({
  tone = "info",
  title,
  children,
}: {
  tone?: "info" | "warning" | "success";
  title: string;
  children: ReactNode;
}) {
  const styles = {
    info: "border-blue/20 bg-blue-soft",
    warning: "border-warning/25 bg-warning-soft",
    success: "border-success/20 bg-success-soft",
  } as const;
  const Icon =
    tone === "info" ? Info : tone === "warning" ? TriangleAlert : CheckCircle2;
  const iconColor =
    tone === "info"
      ? "text-blue"
      : tone === "warning"
        ? "text-warning"
        : "text-success";
  return (
    <div className={cn("mt-4 rounded-xl border px-3.5 py-3", styles[tone])}>
      <div className="flex items-start gap-2.5">
        <Icon className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", iconColor)} />
        <div>
          <p className="text-[11.5px] font-semibold text-ink">{title}</p>
          <div className="mt-0.5 text-[11px] leading-relaxed text-muted">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

function Definition({
  term,
  children,
}: {
  term: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-lg border border-line bg-surface-raised px-3 py-2.5">
      <dt className="mono text-[10px] font-semibold text-accent">{term}</dt>
      <dd className="mt-0.5 text-[11px] leading-relaxed text-muted">
        {children}
      </dd>
    </div>
  );
}

function DiagramNode({
  icon: Icon,
  label,
  sublabel,
  tone = "neutral",
}: {
  icon: LucideIcon;
  label: string;
  sublabel: string;
  tone?: "neutral" | "accent" | "violet" | "success";
}) {
  const tones = {
    neutral: "border-line bg-surface-raised text-muted",
    accent: "border-accent/25 bg-accent-soft text-accent",
    violet: "border-violet/20 bg-violet-soft text-violet",
    success: "border-success/20 bg-success-soft text-success",
  } as const;
  return (
    <div className={cn("min-w-0 flex-1 rounded-xl border p-3", tones[tone])}>
      <Icon className="h-4 w-4" />
      <p className="mt-2 text-[11px] font-semibold text-ink">{label}</p>
      <p className="mt-0.5 text-[9.5px] leading-relaxed text-faint">
        {sublabel}
      </p>
    </div>
  );
}

function FlowArrow() {
  return (
    <ArrowRight className="mx-auto h-3.5 w-3.5 shrink-0 rotate-90 text-faint sm:rotate-0" />
  );
}

function ChainDiagram() {
  return (
    <div className="mt-4 rounded-xl border border-line bg-inset p-3">
      <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
        {[
          { title: "Block n−2", parent: "0x91c4…8af2", tone: "violet" },
          { title: "Block n−1", parent: "0x4d10…b77e", tone: "accent" },
          { title: "Block n", parent: "0x7a3f…19cc", tone: "success" },
        ].map((block, index) => (
          <div key={block.title} className="contents">
            {index > 0 ? <FlowArrow /> : null}
            <div
              className={cn(
                "flex-1 rounded-lg border bg-surface px-3 py-2.5",
                block.tone === "success"
                  ? "border-success/25"
                  : block.tone === "accent"
                    ? "border-accent/20"
                    : "border-line",
              )}
            >
              <p className="text-[10.5px] font-semibold text-ink">
                {block.title}
              </p>
              <p className="mono mt-1 text-[8.5px] text-faint">
                hash {block.tone === "success" ? "0x2be0…" : block.parent}
              </p>
              <p className="mt-1 text-[8.5px] text-faint">
                parent{" "}
                <span className="mono">
                  {index === 0 ? "0x08ab…" : "previous hash"}
                </span>
              </p>
              <p className="mt-1.5 text-[8px] uppercase tracking-[0.08em] text-faint">
                {2 + index} transactions
              </p>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-center text-[9px] text-faint">
        Schematic. Each block header commits to the previous block&apos;s hash.
      </p>
    </div>
  );
}

function KeccakLab() {
  const [value, setValue] = useState("EtherSim");
  const digest = useMemo(() => keccak256(toUtf8Bytes(value)), [value]);

  return (
    <div className="mt-4 rounded-xl border border-line bg-surface-raised p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11.5px] font-semibold text-ink">
            Keccak-256 playground
          </p>
          <p className="mt-0.5 text-[9.5px] text-faint">
            Computed in your browser with the same hash function Ethereum uses.
          </p>
        </div>
        <Badge tone="violet">Live hash</Badge>
      </div>
      <label
        htmlFor="keccak-input"
        className="mt-3 block text-[9px] font-semibold uppercase tracking-[0.1em] text-faint"
      >
        Input bytes
      </label>
      <input
        id="keccak-input"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        spellCheck={false}
        className="mono mt-1 h-9 w-full rounded-lg border border-line bg-inset px-3 text-[11px] text-ink focus:border-accent/50 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/15"
      />
      <div className="mt-2 rounded-lg border border-line bg-inset px-3 py-2">
        <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">
          keccak256(utf8(input))
        </p>
        <p className="mono mt-1 break-all text-[10px] leading-relaxed text-accent">
          {digest}
        </p>
      </div>
      <p className="mt-2 text-[10px] leading-relaxed text-faint">
        Change one character and the output changes completely. That avalanche
        property makes hashes useful for block links, transaction IDs and event
        topics.
      </p>
    </div>
  );
}

function GasCalculator({ latestTx }: { latestTx: TransactionSummary | null }) {
  const { gasPrice, connection } = useLab();
  const [unitsInput, setUnitsInput] = useState("65000");
  const [error, setError] = useState<string | null>(null);

  const units = useMemo(() => {
    const normalized = unitsInput.trim().replaceAll(",", "");
    if (!/^\d+$/.test(normalized)) return null;
    try {
      return BigInt(normalized);
    } catch {
      return null;
    }
  }, [unitsInput]);

  const fee =
    units !== null && gasPrice !== null ? units * gasPrice : null;

  const useLatest = () => {
    if (!latestTx) return;
    setUnitsInput(latestTx.gasUsed.toString());
    setError(null);
  };

  return (
    <div className="mt-4 rounded-xl border border-line bg-surface-raised p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11.5px] font-semibold text-ink">
            Fee calculator with the live gas price
          </p>
          <p className="mt-0.5 text-[9.5px] text-faint">
            The gas price below is read from the local node, not a placeholder.
          </p>
        </div>
        <Badge tone={connection === "online" ? "success" : "warning"} dot>
          {gasPrice !== null ? `${formatGwei(gasPrice)} gwei` : "unavailable"}
        </Badge>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div>
          <label
            htmlFor="gas-units"
            className="block text-[9px] font-semibold uppercase tracking-[0.1em] text-faint"
          >
            Gas units
          </label>
          <input
            id="gas-units"
            value={unitsInput}
            inputMode="numeric"
            onChange={(event) => {
              setUnitsInput(event.target.value);
              setError(null);
            }}
            className={cn(
              "mono mt-1 h-9 w-full rounded-lg border bg-inset px-3 text-[11px] text-ink focus:bg-surface focus:outline-none focus:ring-2",
              units === null
                ? "border-danger/40 focus:border-danger/50 focus:ring-danger/15"
                : "border-line focus:border-accent/50 focus:ring-accent/15",
            )}
          />
        </div>
        <div className="flex items-end">
          <Button
            variant="secondary"
            size="md"
            disabled={latestTx === null}
            onClick={useLatest}
            leftIcon={<ReceiptText className="h-3.5 w-3.5" />}
          >
            Use latest vault tx
          </Button>
        </div>
      </div>

      {units === null ? (
        <p className="mt-1.5 text-[10px] text-danger" role="alert">
          {error ?? "Enter a whole number of gas units."}
        </p>
      ) : null}

      <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
        <div className="rounded-lg border border-line bg-inset px-3 py-2">
          <p className="micro-label">Gas units</p>
          <p className="mono mt-1 text-[12px] text-ink">
            {units !== null ? formatGas(units) : "—"}
          </p>
        </div>
        <div className="rounded-lg border border-line bg-inset px-3 py-2">
          <p className="micro-label">Gas price</p>
          <p className="mono mt-1 text-[12px] text-ink">
            {gasPrice !== null ? `${formatGwei(gasPrice)} gwei` : "—"}
          </p>
        </div>
        <div className="rounded-lg border border-accent/20 bg-accent-soft px-3 py-2">
          <p className="micro-label">Estimated fee</p>
          <p className="mono mt-1 text-[12px] font-semibold text-ink">
            {fee !== null ? `${formatEth(fee, 9)} ETH` : "—"}
          </p>
        </div>
      </div>

      {latestTx ? (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-inset px-3 py-2 text-[9.5px] text-faint">
          <span>
            Latest vault transaction used{" "}
            <span className="mono text-muted">
              {formatGas(latestTx.gasUsed)}
            </span>{" "}
            gas and paid{" "}
            <span className="mono text-muted">
              {formatEth(latestTx.fee, 8)} ETH
            </span>
            .
          </span>
          <Link
            to={`/explorer?tx=${latestTx.hash}`}
            className="inline-flex items-center gap-1 font-medium text-accent hover:text-accent-strong"
          >
            Open receipt
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      ) : (
        <p className="mt-2 text-[9.5px] text-faint">
          No vault transaction yet. Send one in the simulator to compare its
          actual gas against this estimate.
        </p>
      )}
    </div>
  );
}

function NetworkDiagram({
  address,
  rpcUrl,
}: {
  address: string;
  rpcUrl: string;
}) {
  return (
    <div className="mt-4 rounded-xl border border-line bg-inset p-3">
      <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
        <DiagramNode
          icon={Wallet}
          label="Your wallet"
          sublabel="Signs with a private key"
          tone="violet"
        />
        <FlowArrow />
        <DiagramNode
          icon={Server}
          label="RPC node"
          sublabel={rpcUrl}
          tone="accent"
        />
        <FlowArrow />
        <DiagramNode
          icon={FileCode2}
          label="SimpleVault"
          sublabel={`${address.slice(0, 10)}…`}
          tone="success"
        />
        <FlowArrow />
        <DiagramNode
          icon={Database}
          label="World state"
          sublabel="Storage and balances"
        />
      </div>
      <p className="mt-2 text-center text-[9px] text-faint">
        This diagram mirrors the actual path used by EtherSim. The wallet signs
        locally; the node verifies and broadcasts.
      </p>
    </div>
  );
}

function TransactionEvidence({
  latestTx,
}: {
  latestTx: TransactionSummary | null;
}) {
  if (!latestTx) {
    return (
      <div className="mt-4 rounded-xl border border-line bg-surface-raised px-3.5 py-3 text-[11px] leading-relaxed text-muted">
        No vault transaction has been mined yet. Open the simulator and send a
        deposit to populate this card with real evidence from the local chain.
        <div className="mt-2">
          <ButtonLink
            to="/simulator?account=alice&action=deposit&amount=0.5"
            size="sm"
            variant="primary"
          >
            Make the first deposit
          </ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-xl border border-line bg-surface-raised p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <StatusBadge status={latestTx.status} />
          <Badge tone="accent">{latestTx.functionName}</Badge>
        </div>
        <span className="text-[9.5px] text-faint">
          {formatDateTime(latestTx.timestamp)}
        </span>
      </div>
      <div className="mt-2 rounded-lg border border-line bg-inset px-3 py-2">
        <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">
          Transaction hash
        </p>
        <div className="mt-0.5">
          <HashChip hash={latestTx.hash} full />
        </div>
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        <div className="rounded-lg border border-line bg-inset px-3 py-2">
          <p className="micro-label">Block</p>
          <p className="mono mt-1 text-[11px] text-ink">
            #{latestTx.blockNumber}
          </p>
        </div>
        <div className="rounded-lg border border-line bg-inset px-3 py-2">
          <p className="micro-label">Gas used</p>
          <p className="mono mt-1 text-[11px] text-ink">
            {formatGas(latestTx.gasUsed)}
          </p>
        </div>
        <div className="rounded-lg border border-line bg-inset px-3 py-2">
          <p className="micro-label">Fee</p>
          <p className="mono mt-1 text-[11px] text-ink">
            {formatEth(latestTx.fee, 8)} ETH
          </p>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <ButtonLink
          to={`/explorer?tx=${latestTx.hash}`}
          size="sm"
          variant="secondary"
          leftIcon={<ReceiptText className="h-3.5 w-3.5" />}
        >
          Open in explorer
        </ButtonLink>
        <ButtonLink
          to={`/visualizer?tx=${latestTx.hash}`}
          size="sm"
          variant="ghost"
          leftIcon={<Cpu className="h-3.5 w-3.5" />}
        >
          Trace in visualizer
        </ButtonLink>
      </div>
    </div>
  );
}

interface QuizQuestion {
  question: string;
  options: string[];
  correct: number;
  explanation: string;
}

const QUIZ: QuizQuestion[] = [
  {
    question:
      "A transaction reverts after writing to storage. What happens to that storage write?",
    options: [
      "It is kept, but the event is dropped",
      "It is rolled back with the rest of the call's effects",
      "It is queued for the next block",
      "It is kept only if the sender has enough ETH",
    ],
    correct: 1,
    explanation:
      "A revert discards every state change and log produced by the call. Gas consumed before the halt is still charged.",
  },
  {
    question: "What does msg.sender identify inside a contract function?",
    options: [
      "The original transaction submitter, always",
      "The contract's deployer",
      "The immediate caller of this call",
      "The block producer",
    ],
    correct: 2,
    explanation:
      "msg.sender is the immediate caller. It can be an externally owned account or another contract. tx.origin is the original submitter and should not be used for authorization.",
  },
  {
    question: "Why does SimpleVault update balances before sending ETH?",
    options: [
      "To save gas on storage writes",
      "To follow Checks-Effects-Interactions and reduce reentrancy risk",
      "Because Solidity requires it",
      "To increase the vault's total deposits",
    ],
    correct: 1,
    explanation:
      "Updating accounting first means a reentrant call sees the reduced balance. The nonReentrant modifier adds a second layer of protection.",
  },
  {
    question: "A transaction uses 50,000 gas at 20 gwei. What is the fee?",
    options: [
      "0.001 ETH",
      "0.01 ETH",
      "0.0001 ETH",
      "1 ETH",
    ],
    correct: 0,
    explanation:
      "50,000 × 20 gwei = 1,000,000 gwei = 0.001 ETH. Gas units multiplied by gas price gives the fee.",
  },
  {
    question: "What makes a block hash useful for linking history?",
    options: [
      "It is random and impossible to reproduce",
      "It commits to the header, including the parent hash",
      "It contains the private keys of validators",
      "It is stored only by the sender",
    ],
    correct: 1,
    explanation:
      "Each block hash commits to its header, which includes the previous block's hash. Altering old data changes every later hash.",
  },
];

function Quiz() {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const score = QUIZ.reduce(
    (total, question, index) =>
      answers[index] === question.correct ? total + 1 : total,
    0,
  );
  const allAnswered = Object.keys(answers).length === QUIZ.length;

  return (
    <section className="mt-8 border-t border-line pt-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="micro-label">Check your understanding</p>
          <h2 className="mt-1 text-[18px] font-semibold tracking-tight text-ink">
            Five questions, no wallet required.
          </h2>
          <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
            Pick an answer for each question, then reveal the explanations.
          </p>
        </div>
        {submitted ? (
          <Badge tone={score === QUIZ.length ? "success" : "accent"} dot>
            {score} / {QUIZ.length} correct
          </Badge>
        ) : null}
      </div>

      <ol className="mt-4 space-y-3">
        {QUIZ.map((question, questionIndex) => {
          const selected = answers[questionIndex];
          return (
            <li
              key={question.question}
              className="rounded-xl border border-line bg-surface-raised p-3.5"
            >
              <div className="flex items-start gap-2.5">
                <span className="mono mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-elevated text-[9px] font-semibold text-muted">
                  {questionIndex + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-medium leading-relaxed text-ink">
                    {question.question}
                  </p>
                  <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                    {question.options.map((option, optionIndex) => {
                      const isSelected = selected === optionIndex;
                      const isCorrect = optionIndex === question.correct;
                      const showResult = submitted;
                      return (
                        <button
                          key={option}
                          type="button"
                          disabled={submitted}
                          aria-pressed={isSelected}
                          onClick={() =>
                            setAnswers((current) => ({
                              ...current,
                              [questionIndex]: optionIndex,
                            }))
                          }
                          className={cn(
                            "flex items-start gap-2 rounded-lg border px-2.5 py-2 text-left text-[10.5px] leading-relaxed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-default",
                            showResult
                              ? isCorrect
                                ? "border-success/30 bg-success-soft text-ink"
                                : isSelected
                                  ? "border-danger/30 bg-danger-soft text-ink"
                                  : "border-line bg-surface text-muted"
                              : isSelected
                                ? "border-accent/40 bg-accent-soft text-ink"
                                : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink",
                          )}
                        >
                          {showResult && isCorrect ? (
                            <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-success" />
                          ) : showResult && isSelected ? (
                            <CircleX className="mt-0.5 h-3 w-3 shrink-0 text-danger" />
                          ) : (
                            <span className="mono mt-0.5 flex h-3 w-3 shrink-0 items-center justify-center text-[8px] text-faint">
                              {String.fromCharCode(65 + optionIndex)}
                            </span>
                          )}
                          {option}
                        </button>
                      );
                    })}
                  </div>
                  {submitted ? (
                    <p className="mt-2 rounded-lg border border-line bg-inset px-2.5 py-2 text-[10px] leading-relaxed text-muted">
                      <span className="font-semibold text-ink">
                        {selected === question.correct
                          ? "Correct. "
                          : "Not quite. "}
                      </span>
                      {question.explanation}
                    </p>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button
          variant="primary"
          disabled={!allAnswered || submitted}
          onClick={() => setSubmitted(true)}
        >
          Reveal answers
        </Button>
        {submitted ? (
          <Button
            variant="secondary"
            onClick={() => {
              setAnswers({});
              setSubmitted(false);
            }}
          >
            Try again
          </Button>
        ) : (
          <p className="text-[10px] text-faint">
            Answer all {QUIZ.length} questions to submit.
          </p>
        )}
      </div>
    </section>
  );
}

function TopicContent({
  topic,
  latestTx,
  gasPrice,
  contractAddress,
}: {
  topic: TopicId;
  latestTx: TransactionSummary | null;
  gasPrice: bigint | null;
  contractAddress: string;
}) {
  switch (topic) {
    case "blockchain":
      return (
        <>
          <ArticleSection title="A ledger with a memory">
            <p>
              A blockchain is a replicated database whose history is grouped
              into blocks. Each block contains a header and a list of
              transactions. The header commits to the previous block through its
              parent hash, so the blocks form a chain that reaches back to the
              genesis block.
            </p>
            <p>
              Changing a transaction in an old block changes that block&apos;s
              hash, which breaks the parent link in every later block. A node
              would immediately see that its copy no longer matches the network.
              This is what people mean by tamper-evidence: history is not
              impossible to rewrite, but rewriting it gets more expensive the
              deeper it is buried under later blocks.
            </p>
          </ArticleSection>
          <ChainDiagram />
          <ArticleSection title="Why replication matters">
            <p>
              Independent nodes verify the same rules and keep their own copy of
              state. If one node disappears, the network continues. If one node
              lies, honest nodes reject its invalid block. EtherSim runs a single
              local node for learning, so there is no peer-to-peer consensus
              here — but the block and hash structure is the same.
            </p>
          </ArticleSection>
          <Callout tone="info" title="Try the real thing">
            Open the blockchain explorer and look at a block&apos;s parent hash,
            its transactions and its receipt logs. Every field comes from the
            local node&apos;s blocks.
          </Callout>
          <KeccakLab />
        </>
      );

    case "ethereum":
      return (
        <>
          <ArticleSection title="A state machine, not a spreadsheet">
            <p>
              Ethereum is a general-purpose blockchain. Its state includes
              account balances, contract code and contract storage. A
              transaction is a request to change that state; the network agrees
              on the result by executing the transaction according to the EVM
              rules.
            </p>
            <p>
              There are two account types. An externally owned account (EOA) is
              controlled by a private key. A contract account has code and can
              execute logic when it receives a transaction or call. Ether (ETH)
              pays for computation and can be transferred between accounts.
            </p>
          </ArticleSection>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <Definition term="EOA">
              Controlled by a key. EtherSim&apos;s Alice, Bob and Charlie are
              EOAs derived from the standard Hardhat mnemonic.
            </Definition>
            <Definition term="Contract">
              Code at an address. SimpleVault is deployed at{" "}
              <span className="mono text-[10px]">{shortHash(contractAddress)}</span>{" "}
              and holds its own storage.
            </Definition>
            <Definition term="World state">
              The agreed set of account balances, nonces, code and storage at a
              particular block.
            </Definition>
            <Definition term="Ether">
              The native asset used for value transfers and gas fees. This lab
              uses locally funded test ETH only.
            </Definition>
          </div>
          <Callout tone="warning" title="Local and real are not the same as mainnet">
            Chain ID 31337 is a private development chain. Addresses, gas and
            state are real outcomes of a real EVM, but the ETH has no market
            value and no public consensus protects this chain.
          </Callout>
          <div className="mt-4 flex flex-wrap gap-2">
            <ButtonLink
              to="/simulator?account=alice&action=deposit&amount=0.5"
              variant="primary"
              size="sm"
              leftIcon={<Wallet className="h-3.5 w-3.5" />}
            >
              Deposit as Alice
            </ButtonLink>
            <ButtonLink to="/explorer" variant="secondary" size="sm">
              Inspect the chain
            </ButtonLink>
          </div>
        </>
      );

    case "smart-contracts":
      return (
        <>
          <ArticleSection title="Code that owns state">
            <p>
              A smart contract is a program deployed to an address. Its code is
              immutable in practice: the deployed bytecode cannot be edited, only
              replaced by deploying a new contract. The contract can read and
              write its own storage when a transaction calls it.
            </p>
            <p>
              SimpleVault stores a mapping from address to deposited balance and
              a total. A deposit calls{" "}
              <span className="mono text-[10.5px] text-ink">deposit()</span>{" "}
              with ETH attached, checks that{" "}
              <span className="mono text-[10.5px] text-ink">msg.value</span> is
              nonzero, updates storage and emits an event. A withdrawal checks
              the caller&apos;s balance, updates accounting first, then sends ETH.
            </p>
          </ArticleSection>
          <div className="mt-4 rounded-xl border border-line bg-inset">
            <div className="flex items-center justify-between border-b border-line px-3 py-2">
              <span className="mono text-[9.5px] text-faint">
                SimpleVault.sol · deposit()
              </span>
              <Badge tone="violet">Solidity</Badge>
            </div>
            <pre className="mono overflow-x-auto px-3 py-2.5 text-[10px] leading-relaxed text-muted">
              {`function deposit() external payable {\n    require(msg.value > 0, "SimpleVault: deposit must be greater than zero");\n    deposits[msg.sender] += msg.value;\n    totalDeposits += msg.value;\n    emit Deposit(msg.sender, msg.value, deposits[msg.sender], totalDeposits);\n}`}
            </pre>
          </div>
          <ArticleSection title="Three ideas worth knowing">
            <div className="grid gap-2 sm:grid-cols-3">
              <Definition term="require">
                A guard. If the condition is false, the call reverts and all of
                its effects are discarded.
              </Definition>
              <Definition term="Event">
                A cheap log written to the receipt. Events are not readable by
                contracts, but they are perfect for indexers and UIs.
              </Definition>
              <Definition term="CEI">
                Checks, then Effects, then Interactions. Update accounting before
                calling external addresses to reduce reentrancy risk.
              </Definition>
            </div>
          </ArticleSection>
          <Callout tone="success" title="Read the deployed source">
            The Solidity Explorer shows the exact source compiled into the
            deployed bytecode, highlights each function and connects its checks
            to real transactions.
          </Callout>
          <div className="mt-4 flex flex-wrap gap-2">
            <ButtonLink
              to="/solidity?fn=deposit"
              variant="primary"
              size="sm"
              leftIcon={<FileCode2 className="h-3.5 w-3.5" />}
            >
              Open Solidity Explorer
            </ButtonLink>
            <ButtonLink
              to="/visualizer"
              variant="secondary"
              size="sm"
              leftIcon={<Cpu className="h-3.5 w-3.5" />}
            >
              See execution
            </ButtonLink>
          </div>
        </>
      );

    case "evm":
      return (
        <>
          <ArticleSection title="The machine inside the protocol">
            <p>
              The Ethereum Virtual Machine (EVM) is the execution environment for
              every contract call. It is a stack machine: most instructions push
              and pop 32-byte words. Solidity is compiled to bytecode, and the
              bytecode is what the EVM actually runs.
            </p>
            <p>
              The EVM is deterministic. Given the same pre-state, calldata,
              block context and gas, every node must reach the same result. That
              is essential for consensus. When execution hits{" "}
              <span className="mono text-[10.5px] text-ink">REVERT</span>, the
              state changes of that call are rolled back, but the gas spent up to
              that point is not refunded.
            </p>
          </ArticleSection>
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            {[
              {
                stage: "Bytecode",
                body: "Deployed code is a sequence of opcodes plus data.",
              },
              {
                stage: "Stack & memory",
                body: "Temporary values live on a 1024-item stack; memory is a byte array for the call.",
              },
              {
                stage: "Storage",
                body: "Persistent 32-byte slots belong to the contract account and survive the call.",
              },
            ].map((item, index) => (
              <div
                key={item.stage}
                className="rounded-xl border border-line bg-surface-raised p-3"
              >
                <p className="mono text-[9px] font-semibold text-accent">
                  0{index + 1}
                </p>
                <p className="mt-1 text-[11.5px] font-semibold text-ink">
                  {item.stage}
                </p>
                <p className="mt-0.5 text-[10px] leading-relaxed text-muted">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
          <Callout tone="info" title="The visualizer is a teaching model">
            EtherSim&apos;s seven-stage pipeline groups real evidence into a
            narrative. The EVM does not literally pause between &quot;broadcast&quot;,
            &quot;block&quot; and &quot;checks&quot;. The transaction fields,
            opcode trace, gas and receipts are real.
          </Callout>
          <div className="mt-4 flex flex-wrap gap-2">
            <ButtonLink
              to="/visualizer"
              variant="primary"
              size="sm"
              leftIcon={<Cpu className="h-3.5 w-3.5" />}
            >
              Open the Execution Visualizer
            </ButtonLink>
            <ButtonLink to="/explorer" variant="secondary" size="sm">
              Inspect a receipt
            </ButtonLink>
          </div>
        </>
      );

    case "gas":
      return (
        <>
          <ArticleSection title="You pay for work, not for success">
            <p>
              Gas is a unit of computational work. Each opcode has a gas cost;
              storage writes are much more expensive than arithmetic. A
              transaction declares a gas limit, and the node charges for the gas
              actually used. If execution runs out of gas or reverts, the call
              fails — but the sender still pays for the work performed.
            </p>
            <p>
              The fee is{" "}
              <span className="mono text-[10.5px] text-ink">
                gas used × gas price
              </span>
              . On modern Ethereum, EIP-1559 splits the price into a base fee
              and a priority fee. This local Hardhat node exposes a gas price
              that EtherSim reads directly from{" "}
              <span className="mono text-[10.5px] text-ink">feeData</span>.
            </p>
          </ArticleSection>
          <GasCalculator latestTx={latestTx} />
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            <Definition term="Gas limit">
              The maximum work the sender authorizes. Unused gas is not charged.
            </Definition>
            <Definition term="Gas used">
              The actual work performed, recorded in the receipt.
            </Definition>
            <Definition term="Gas price">
              The price per gas unit. The fee is gas used multiplied by the
              effective price.
            </Definition>
          </div>
          <Callout tone="warning" title="Reverts are not free">
            A reverted deposit of 0 ETH still spends gas on calldata,
            dispatch, the failed check and the revert. EtherSim&apos;s revert lab
            shows the real receipt so the difference between state and gas is
            visible.
          </Callout>
          <div className="mt-4 flex flex-wrap gap-2">
            <ButtonLink
              to="/simulator?lab=revert"
              variant="primary"
              size="sm"
              leftIcon={<Fuel className="h-3.5 w-3.5" />}
            >
              Run a revert experiment
            </ButtonLink>
            <ButtonLink to="/explorer?tab=transactions" variant="secondary" size="sm">
              Compare receipts
            </ButtonLink>
          </div>
        </>
      );

    case "nodes":
      return (
        <>
          <ArticleSection title="The node is your view of the chain">
            <p>
              A node validates blocks and transactions against the protocol
              rules, maintains state and answers RPC requests. A full node keeps
              enough state to validate new blocks. An archive node keeps
              historical state. A light client relies on proofs or trusted
              providers instead of storing everything.
            </p>
            <p>
              EtherSim talks to a Hardhat node at{" "}
              <span className="mono text-[10.5px] text-ink">{RPC_URL}</span> over
              JSON-RPC. When you send a transaction, the node verifies the
              signature and nonce, executes it, mines a block and returns a
              receipt. This lab uses automine: one accepted transaction produces
              a block immediately.
            </p>
          </ArticleSection>
          <div className="mt-4 rounded-xl border border-line bg-surface-raised p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11.5px] font-semibold text-ink">
                The local node as EtherSim sees it
              </p>
              <Badge tone="accent" dot>
                chain {baseDeployment.network.chainId}
              </Badge>
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <div className="rounded-lg border border-line bg-inset px-3 py-2">
                <p className="micro-label">JSON-RPC endpoint</p>
                <p className="mono mt-1 truncate text-[10px] text-muted">
                  {RPC_URL}
                </p>
              </div>
              <div className="rounded-lg border border-line bg-inset px-3 py-2">
                <p className="micro-label">Block production</p>
                <p className="mt-1 text-[10.5px] text-muted">
                  Automine · one transaction, one block
                </p>
              </div>
              <div className="rounded-lg border border-line bg-inset px-3 py-2">
                <p className="micro-label">Current live gas price</p>
                <p className="mono mt-1 text-[10.5px] text-muted">
                  {gasPrice !== null ? `${formatGwei(gasPrice)} gwei` : "unavailable"}
                </p>
              </div>
              <div className="rounded-lg border border-line bg-inset px-3 py-2">
                <p className="micro-label">Contract address</p>
                <div className="mt-1">
                  <AddressChip address={contractAddress} />
                </div>
              </div>
            </div>
          </div>
          <ArticleSection title="Validators are different from RPC providers">
            <p>
              On Ethereum mainnet, validators propose and attest to blocks under
              proof of stake. Most dApps do not run a validator; they read from an
              RPC provider, which itself may run nodes. A node can be a
              non-validating full node. This local chain has no validators and no
              real consensus — it is a single development node.
            </p>
          </ArticleSection>
          <Callout tone="info" title="Inspect the node">
            The Settings page shows the RPC endpoint, chain ID, block height,
            deployment metadata and reset controls for this exact node.
          </Callout>
          <div className="mt-4">
            <ButtonLink
              to="/settings"
              variant="primary"
              size="sm"
              leftIcon={<Server className="h-3.5 w-3.5" />}
            >
              Open network settings
            </ButtonLink>
          </div>
        </>
      );

    case "proof-of-stake":
      return (
        <>
          <ArticleSection title="Security backed by locked capital">
            <p>
              Ethereum uses proof of stake. Validators deposit ETH as collateral,
              then take turns proposing blocks and attesting to the blocks they
              see. Honest participation earns rewards; provable misbehaviour can
              be slashed, destroying part of the stake. The cost of attacking the
              chain is therefore tied to the value of the staked ETH.
            </p>
            <p>
              Time is divided into 12-second slots and 32-slot epochs. A block
              that gathers enough attestations can be finalized. Finality is a
              strong guarantee: reverting a finalized block would require an
              enormous amount of stake to be destroyed, and the protocol is
              designed to prevent two conflicting finalized histories.
            </p>
          </ArticleSection>
          <div className="mt-4 rounded-xl border border-line bg-inset p-3">
            <div className="grid gap-2 sm:grid-cols-4">
              {[
                { step: "Stake", body: "Validators lock ETH and join the active set." },
                { step: "Propose", body: "One validator builds the next block." },
                { step: "Attest", body: "Others vote on the block they observe." },
                { step: "Finalize", body: "Enough weight makes the block irreversible." },
              ].map((item, index) => (
                <div
                  key={item.step}
                  className="rounded-lg border border-line bg-surface px-3 py-2.5"
                >
                  <p className="mono text-[9px] font-semibold text-accent">
                    0{index + 1}
                  </p>
                  <p className="mt-1 text-[11px] font-semibold text-ink">
                    {item.step}
                  </p>
                  <p className="mt-0.5 text-[9.5px] leading-relaxed text-faint">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
          <Callout tone="warning" title="This lab is not proof of stake">
            Hardhat runs a single local node with automine. No staking, fork
            choice, attestations or finality are happening here. The concepts on
            this page describe Ethereum mainnet, not the simulation underneath
            EtherSim.
          </Callout>
          <ArticleSection title="Slashing and incentives">
            <p>
              Validators can be penalized for being offline or for signing
              conflicting messages. The threat of losing stake aligns their
              incentives with the network. Users do not need to stake to use
              Ethereum; they pay fees to have their transactions included, and
              they can rely on RPC providers for access.
            </p>
          </ArticleSection>
        </>
      );

    case "dapps":
      return (
        <>
          <ArticleSection title="A different kind of backend">
            <p>
              A decentralized application usually has a familiar frontend and a
              very different backend: one or more smart contracts on a chain. The
              frontend reads state through an RPC node and asks a wallet to sign
              transactions. The contract holds the shared state and enforces the
              rules; there is no application server that can quietly rewrite a
              balance.
            </p>
          </ArticleSection>
          <NetworkDiagram address={contractAddress} rpcUrl={RPC_URL} />
          <ArticleSection title="What the wallet actually does">
            <p>
              The wallet stores a private key and builds a transaction. It signs
              the transaction fields with that key, then sends the signed payload
              to an RPC node. The key never needs to leave the wallet. EtherSim
              uses the standard, publicly known Hardhat development keys inside
              this browser tab for teaching; real wallets should never expose
              keys to a web page like this.
            </p>
          </ArticleSection>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            <Definition term="Read path">
              Frontend calls a view function via eth_call. No gas and no
              transaction.
            </Definition>
            <Definition term="Write path">
              Wallet signs a transaction, node executes it and a receipt records
              the result.
            </Definition>
            <Definition term="Indexer">
              A service that follows events to build fast read models without
              changing the chain.
            </Definition>
          </div>
          <Callout tone="info" title="This app is the dApp">
            The React frontend you are using is connected to a local chain. The
            deposit and withdraw flows are real signed transactions, not
            animations of a fake backend.
          </Callout>
          <div className="mt-4 flex flex-wrap gap-2">
            <ButtonLink
              to="/simulator?account=alice&action=deposit&amount=0.5"
              variant="primary"
              size="sm"
              leftIcon={<AppWindow className="h-3.5 w-3.5" />}
            >
              Use the dApp
            </ButtonLink>
            <ButtonLink to="/solidity" variant="secondary" size="sm">
              Read the contract
            </ButtonLink>
          </div>
        </>
      );

    case "defi":
      return (
        <>
          <ArticleSection title="Financial primitives as contracts">
            <p>
              DeFi (decentralized finance) applies smart contracts to financial
              primitives: custody, lending, trading, collateral and derivatives.
              A vault contract pools deposits. A lending market lets users supply
              assets and borrow against collateral. An automated market maker
              holds two assets in a pool and prices swaps with a formula.
            </p>
            <p>
              Composability is the defining feature. Contracts can call other
              contracts, so a lending market can use a price oracle, a liquidator
              can repay bad debt, and a wallet can route a trade across several
              pools in one transaction. That same composability transmits risk:
              one faulty oracle or reentrancy bug can affect everything that
              depends on it.
            </p>
          </ArticleSection>
          <div className="mt-4 rounded-xl border border-line bg-inset p-3">
            <div className="grid gap-2 sm:grid-cols-4">
              <DiagramNode icon={Landmark} label="Vault" sublabel="Pool deposits" tone="accent" />
              <DiagramNode icon={Coins} label="Lending" sublabel="Collateral and debt" tone="violet" />
              <DiagramNode icon={Layers} label="AMM" sublabel="Swap against a pool" tone="success" />
              <DiagramNode icon={ShieldCheck} label="Oracle" sublabel="External price feed" />
            </div>
            <p className="mt-2 text-center text-[9px] text-faint">
              Schematic. SimpleVault is a custody primitive, not a yield or
              lending protocol.
            </p>
          </div>
          <ArticleSection title="Risk is part of the product">
            <div className="grid gap-2 sm:grid-cols-2">
              <Definition term="Smart contract risk">
                Bugs, reentrancy, access-control mistakes and upgrade keys can
                drain funds.
              </Definition>
              <Definition term="Oracle risk">
                If a protocol trusts a manipulated price, attackers can borrow or
                liquidate at the wrong value.
              </Definition>
              <Definition term="Liquidity risk">
                A position may be impossible to exit at a fair price, especially
                during stress.
              </Definition>
              <Definition term="Composability risk">
                Failures can cascade through contracts that depend on each other.
              </Definition>
            </div>
          </ArticleSection>
          <Callout tone="warning" title="Educational simulation only">
            EtherSim&apos;s vault does not earn yield and is not audited for
            production use. This lab uses worthless local ETH. Do not treat a
            tutorial contract as a template for real funds.
          </Callout>
          <div className="mt-4">
            <ButtonLink
              to="/simulator"
              variant="primary"
              size="sm"
              leftIcon={<Landmark className="h-3.5 w-3.5" />}
            >
              Experiment with the vault
            </ButtonLink>
          </div>
        </>
      );

    case "transactions":
      return (
        <>
          <ArticleSection title="Anatomy of a transaction">
            <p>
              A transaction is a signed instruction. Important fields include the
              sender&apos;s nonce (to order their transactions), the recipient,
              the ETH value, the calldata, the gas limit, the fee fields and the
              chain ID. The signature proves that the holder of the sender&apos;s
              key authorized exactly those fields.
            </p>
            <p>
              Once mined, the transaction gets a hash, a block number and a
              receipt. The receipt records status (1 for success, 0 for revert),
              gas used, the effective gas price and event logs. Blocks batch
              transactions and commit to the previous block through the parent
              hash.
            </p>
          </ArticleSection>
          <TransactionEvidence latestTx={latestTx} />
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Definition term="Nonce">
              Per-sender counter. It prevents replay and fixes transaction order.
            </Definition>
            <Definition term="Calldata">
              The function selector plus ABI-encoded arguments. Deposits also
              attach ETH as msg.value.
            </Definition>
            <Definition term="Receipt status">
              1 means execution completed; 0 means it reverted. Both can consume
              gas.
            </Definition>
            <Definition term="Event log">
              A receipt entry emitted by the contract. Indexed topics make logs
              filterable.
            </Definition>
          </div>
          <Callout tone="success" title="Follow the evidence">
            The visualizer walks from signature to receipt using the real
            transaction. The explorer shows the same evidence in table form.
            Compare a successful deposit with a reverted call to see what
            changes and what does not.
          </Callout>
          <div className="mt-4 flex flex-wrap gap-2">
            <ButtonLink
              to="/explorer?tab=transactions"
              variant="primary"
              size="sm"
              leftIcon={<ReceiptText className="h-3.5 w-3.5" />}
            >
              Browse transactions
            </ButtonLink>
            <ButtonLink
              to="/visualizer"
              variant="secondary"
              size="sm"
              leftIcon={<Cpu className="h-3.5 w-3.5" />}
            >
              Open the visualizer
            </ButtonLink>
          </div>
        </>
      );

    default:
      return null;
  }
}

export function Learn() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { gasPrice, deployment } = useLab();
  const history = useChainHistory();
  const reduceMotion = useReducedMotion();

  const topicParam = searchParams.get("topic");
  const activeIndex = Math.max(
    0,
    TOPICS.findIndex((candidate) => candidate.id === topicParam),
  );
  const active = TOPICS[activeIndex];
  const ActiveIcon = active.icon;

  const latestTx =
    history.data?.transactions.find((tx) => !tx.isDeployment) ?? null;

  const groups = ["Foundations", "Ethereum internals", "Applications"] as const;

  const selectTopic = (id: TopicId) => {
    const next = new URLSearchParams(searchParams);
    next.set("topic", id);
    setSearchParams(next, { replace: true });
  };

  const goRelative = (direction: -1 | 1) => {
    const nextIndex = Math.min(
      TOPICS.length - 1,
      Math.max(0, activeIndex + direction),
    );
    selectTopic(TOPICS[nextIndex].id);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="min-w-0 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <p className="micro-label">Learning center</p>
            <Badge tone="accent" dot>
              10 topics · interactive examples
            </Badge>
            <Badge tone="violet">No wallet required</Badge>
          </div>
          <h1 className="mt-1.5 text-[24px] font-semibold leading-tight tracking-[-0.03em] text-ink sm:text-[28px]">
            The ideas behind the simulation.
          </h1>
          <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted">
            Start with the ledger and work up to DeFi. Each topic connects a core
            Ethereum concept to something you can inspect in EtherSim. The
            examples use the live local chain where marked, and schematics are
            labelled.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink
            to="/simulator?account=alice&action=deposit&amount=0.5"
            variant="primary"
            size="md"
            leftIcon={<Sparkles className="h-3.5 w-3.5" />}
          >
            Try a transaction
          </ButtonLink>
          <ButtonLink
            to="/solidity"
            variant="secondary"
            size="md"
            leftIcon={<Code2 className="h-3.5 w-3.5" />}
          >
            Read the contract
          </ButtonLink>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[268px_minmax(0,1fr)]">
        <aside className="min-w-0">
          <div className="panel overflow-hidden xl:sticky xl:top-[78px]">
            <div className="border-b border-line px-4 py-3">
              <p className="micro-label">Curriculum</p>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium text-ink">
                  Topic {active.index} of 10
                </p>
                <span className="mono text-[9px] text-faint">
                  {Math.round(((activeIndex + 1) / TOPICS.length) * 100)}%
                </span>
              </div>
              <ProgressBar
                value={activeIndex + 1}
                max={TOPICS.length}
                tone="accent"
                className="mt-1.5"
                label="Curriculum progress"
              />
            </div>

            <nav aria-label="Learning topics" className="p-2">
              {groups.map((group) => (
                <div key={group} className="mb-2 last:mb-0">
                  <p className="px-2 pb-1 pt-1.5 text-[8.5px] font-semibold uppercase tracking-[0.12em] text-faint">
                    {group}
                  </p>
                  <div className="space-y-0.5">
                    {TOPICS.filter((item) => item.group === group).map(
                      (topic) => {
                        const Icon = topic.icon;
                        const selected = topic.id === active.id;
                        return (
                          <button
                            key={topic.id}
                            type="button"
                            onClick={() => selectTopic(topic.id)}
                            aria-current={selected ? "page" : undefined}
                            className={cn(
                              "flex w-full items-center gap-2 rounded-lg px-2 py-[7px] text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50",
                              selected
                                ? "bg-accent-soft text-ink ring-1 ring-accent/15"
                                : "text-muted hover:bg-elevated/60 hover:text-ink",
                            )}
                          >
                            <span
                              className={cn(
                                "mono w-4 shrink-0 text-[8.5px]",
                                selected ? "text-accent" : "text-faint",
                              )}
                            >
                              {topic.index}
                            </span>
                            <Icon
                              className={cn(
                                "h-3.5 w-3.5 shrink-0",
                                selected ? "text-accent" : "text-faint",
                              )}
                            />
                            <span className="min-w-0 flex-1 truncate text-[11px] font-medium">
                              {topic.title}
                            </span>
                            {selected ? (
                              <ChevronRight className="h-3 w-3 text-accent" />
                            ) : null}
                          </button>
                        );
                      },
                    )}
                  </div>
                </div>
              ))}
            </nav>
          </div>

          <div className="mt-3 rounded-xl border border-line bg-surface px-3 py-2.5 text-[10px] leading-relaxed text-faint">
            <span className="inline-flex items-start gap-1.5">
              <BookOpen className="mt-0.5 h-3 w-3 shrink-0" />
              Schematics are for explanation. Data marked as live is read from
              the local Hardhat chain.
            </span>
          </div>

          <Link
            to="/learn?topic=transactions"
            className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2.5 text-[10px] font-medium text-muted transition-colors hover:border-line-strong hover:text-ink"
          >
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3 w-3 text-accent" />
              Jump to the final quiz
            </span>
            <ChevronRight className="h-3 w-3" />
          </Link>
        </aside>

        <main className="panel min-w-0 overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            <motion.article
              key={active.id}
              initial={
                reduceMotion ? false : { opacity: 0, y: 6 }
              }
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="p-5 sm:p-6"
            >
              <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <ActiveIcon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="micro-label">
                      Topic {active.index} · {active.group}
                    </p>
                    <h2 className="mt-1 text-[24px] font-semibold tracking-[-0.03em] text-ink">
                      {active.title}
                    </h2>
                    <p className="mt-0.5 text-[12px] font-medium text-accent">
                      {active.kicker}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={activeIndex === 0}
                    onClick={() => goRelative(-1)}
                    leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                  >
                    Prev
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={activeIndex === TOPICS.length - 1}
                    onClick={() => goRelative(1)}
                    rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                  >
                    Next
                  </Button>
                </div>
              </header>

              <p className="mt-4 max-w-3xl text-[13px] leading-relaxed text-muted">
                {active.summary}
              </p>

              <TopicContent
                topic={active.id}
                latestTx={latestTx}
                gasPrice={gasPrice}
                contractAddress={deployment.contract.address}
              />

              {active.id === "transactions" ? <Quiz /> : null}

              <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={activeIndex === 0}
                  onClick={() => goRelative(-1)}
                  leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                >
                  Previous topic
                </Button>
                <span className="text-[9.5px] text-faint">
                  {TOPICS[activeIndex + 1]?.title
                    ? `Up next · ${TOPICS[activeIndex + 1].title}`
                    : "End of curriculum"}
                </span>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={activeIndex === TOPICS.length - 1}
                  onClick={() => goRelative(1)}
                  rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                >
                  Next topic
                </Button>
              </footer>
            </motion.article>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
