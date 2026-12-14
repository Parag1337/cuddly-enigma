import { id as keccakId } from "ethers";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Code2,
  Cpu,
  Database,
  FileCode2,
  FunctionSquare,
  Hash,
  Info,
  Layers,
  Loader2,
  Play,
  ScrollText,
  ShieldCheck,
  Terminal,
  Zap,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useSearchParams } from "react-router-dom";

import { AddressChip, HashChip } from "../components/ui/AddressChip";
import { Badge, StatusBadge } from "../components/ui/Badge";
import { ButtonLink } from "../components/ui/Button";
import { Card, CardBody, CardHeader } from "../components/ui/Card";
import { CopyButton } from "../components/ui/CopyButton";
import { PageHeader } from "../components/ui/PageHeader";
import { DataError, Skeleton } from "../components/ui/States";
import { Tabs } from "../components/ui/Tabs";
import { useLab } from "../context/LabContext";
import { useTheme } from "../context/ThemeContext";
import { useTransactionDetail } from "../hooks/useLabData";
import type {
  SolidityEvent,
  SolidityFunction,
  SolidityRequire,
} from "../utils/solidity";
import {
  analyzeSolidity,
  getEventSignature,
  getFunctionBody,
  getFunctionEvents,
} from "../utils/solidity";
import { cn } from "../utils/cn";
import {
  formatEth,
  formatGas,
  shortHash,
} from "../utils/format";
import {
  transactionAmountWei,
  transactionTitle,
} from "../utils/execution";

type GuideTab = "checks" | "events" | "storage";

interface FunctionGuide {
  summary: string;
  steps: string[];
  why: string;
}

const FUNCTION_GUIDES: Record<string, FunctionGuide> = {
  deposit: {
    summary:
      "Adds the ETH attached to the call to msg.sender's balance inside the vault.",
    steps: [
      "Check that msg.value is greater than zero.",
      "Credit deposits[msg.sender] by msg.value.",
      "Increase totalDeposits by the same amount.",
      "Emit Deposit with the caller, amount and new balances.",
    ],
    why: "There is no external call in deposit(), so the main security concern is simply using msg.sender rather than tx.origin.",
  },
  withdraw: {
    summary:
      "Returns part of the caller's own deposited ETH, following Checks-Effects-Interactions.",
    steps: [
      "Run the nonReentrant modifier and set _lockStatus to 2.",
      "Check amount > 0 and amount <= deposits[msg.sender].",
      "Reduce the caller's deposit and totalDeposits before sending ETH.",
      "Emit Withdrawal, then call the sender with the requested value.",
      "Require the ETH transfer to succeed and unlock the modifier.",
    ],
    why: "State is updated before the external call. Even if the recipient re-enters, the lock and the already-reduced balance stop a second withdrawal.",
  },
  balanceOf: {
    summary:
      "A read-only helper that returns the deposited balance of any address.",
    steps: [
      "Read deposits[account] from contract storage.",
      "Return the value without changing state or emitting logs.",
    ],
    why: "The function is view-only. Calling it through eth_call costs no gas on-chain and produces no transaction.",
  },
  receive: {
    summary:
      "The fallback for plain ETH transfers. It deliberately rejects every transfer without calldata.",
    steps: [
      "An empty-calldata call enters receive().",
      "It immediately reverts with 'use deposit()'.",
      "No balance is credited and no event is emitted.",
    ],
    why: "Forcing deposits through deposit() keeps accounting consistent. Otherwise ETH could arrive without increasing deposits or totalDeposits.",
  },
};

function decorateHtml(
  html: string,
  range: { startLine: number; endLine: number } | null,
  focusLine: number | null,
): string {
  let line = 0;
  return html.replace(/<span class="line"/g, () => {
    line += 1;
    const classes = ["line"];
    if (range !== null && line >= range.startLine && line <= range.endLine) {
      classes.push("highlighted-line");
    }
    if (focusLine === line) {
      classes.push("soft-highlighted-line");
    }
    return `<span class="${classes.join(" ")}" data-line="${line}"`;
  });
}

function eventTopic(event: SolidityEvent): string {
  return keccakId(getEventSignature(event));
}

function FunctionPill({
  fn,
  active,
  onSelect,
}: {
  fn: SolidityFunction;
  active: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "min-w-0 rounded-lg border px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50",
        active
          ? "border-accent/40 bg-accent-soft text-ink"
          : "border-line bg-surface-raised text-muted hover:border-line-strong hover:text-ink",
      )}
      aria-pressed={active}
    >
      <span className="mono block truncate text-[10.5px] font-medium">
        {fn.signature}
      </span>
      <span className="mt-0.5 flex items-center gap-1.5 text-[9px] text-faint">
        {fn.isPayable ? "payable" : fn.isView ? "view" : "write"}
        <span>·</span>
        L{fn.startLine}–{fn.endLine}
      </span>
    </button>
  );
}

function FunctionGuidePanel({
  fn,
  analysis,
  events,
  requires,
  stateTouched,
  onJump,
}: {
  fn: SolidityFunction;
  analysis: ReturnType<typeof analyzeSolidity>;
  events: SolidityEvent[];
  requires: SolidityRequire[];
  stateTouched: string[];
  onJump: (line: number) => void;
}) {
  const guide = FUNCTION_GUIDES[fn.name] ?? {
    summary: `Calls the ${fn.signature} entry point.`,
    steps: ["Inspect the highlighted source lines to follow this function."],
    why: "Every line in this contract is intentionally small enough to read.",
  };

  return (
    <div className="rounded-xl border border-accent/20 bg-accent-soft/60 p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-accent">
            Selected function
          </p>
          <p className="mono mt-1 break-all text-[12px] font-semibold text-ink">
            {fn.signature}
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          <Badge tone="accent">{fn.visibility}</Badge>
          {fn.isPayable ? <Badge tone="warning">payable</Badge> : null}
          {fn.isView ? <Badge tone="blue">view</Badge> : null}
          {!/nonReentrant/.test(fn.mutability) ? null : (
            <Badge tone="violet">nonReentrant</Badge>
          )}
        </div>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-muted">
        {guide.summary}
      </p>
      <ol className="mt-2.5 space-y-1.5">
        {guide.steps.map((step, index) => (
          <li key={step} className="flex items-start gap-2">
            <span className="mono mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded bg-surface text-[8.5px] font-semibold text-accent">
              {index + 1}
            </span>
            <span className="text-[10.5px] leading-relaxed text-muted">
              {step}
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-2.5 flex items-start gap-1.5 border-t border-accent/15 pt-2.5">
        <Info className="mt-0.5 h-3 w-3 shrink-0 text-accent" />
        <p className="text-[10px] leading-relaxed text-faint">{guide.why}</p>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {requires.length > 0 ? (
          <button
            type="button"
            onClick={() => onJump(requires[0].line)}
            className="rounded-md border border-line bg-surface px-2 py-1 text-[9.5px] font-medium text-muted transition-colors hover:border-line-strong hover:text-ink"
          >
            {requires.length} require{requires.length === 1 ? "" : "s"}
          </button>
        ) : null}
        {events.map((event) => (
          <span
            key={event.name}
            className="rounded-md border border-violet/20 bg-violet-soft px-2 py-1 text-[9.5px] font-medium text-violet"
          >
            {event.name}
          </span>
        ))}
        {stateTouched.map((name) => (
          <span
            key={name}
            className="mono rounded-md border border-line bg-surface px-2 py-1 text-[9.5px] text-faint"
          >
            {name}
          </span>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-1.5 text-[9.5px] text-faint">
        <ScrollText className="h-3 w-3" />
        Highlighted lines {fn.startLine}–{fn.endLine} of{" "}
        {analysis.lines.length}
      </div>
    </div>
  );
}

function LinkedExecution({
  hash,
  onShowFunction,
}: {
  hash: string | null;
  onShowFunction: (name: string) => void;
}) {
  const { detail, loading, error, refresh } = useTransactionDetail(hash);

  if (hash === null) {
    return (
      <section className="panel flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
            <Zap className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[12px] font-semibold text-ink">
              See this source execute
            </p>
            <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">
              Deposit or withdraw ETH, then return here to connect every check
              and event to a real transaction.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <ButtonLink
            to="/simulator?account=alice&action=deposit&amount=0.5"
            variant="primary"
            size="sm"
            leftIcon={<Play className="h-3.5 w-3.5" />}
          >
            Run deposit()
          </ButtonLink>
          <ButtonLink
            to="/visualizer"
            variant="ghost"
            size="sm"
            leftIcon={<Cpu className="h-3.5 w-3.5" />}
          >
            Visualizer
          </ButtonLink>
        </div>
      </section>
    );
  }

  if (loading && detail === null) {
    return (
      <section className="panel flex items-center gap-3 px-4 py-3.5">
        <Loader2 className="h-4 w-4 animate-spin text-accent" />
        <p className="text-[11px] text-muted">
          Loading the linked transaction from the local chain…
        </p>
      </section>
    );
  }

  if (error || detail === null) {
    return (
      <section className="panel px-4 py-3.5">
        <DataError
          message={
            error ??
            "The linked transaction could not be loaded. A reset may have cleared it."
          }
          onRetry={refresh}
        />
      </section>
    );
  }

  const operationFn =
    detail.operation === "withdraw"
      ? "withdraw"
      : detail.operation === "deposit"
        ? "deposit"
        : null;
  const amount = transactionAmountWei(detail);

  return (
    <section className="panel overflow-hidden">
      <div className="flex flex-col gap-3 px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
              detail.status === "success"
                ? "bg-success-soft text-success"
                : detail.status === "failed"
                  ? "bg-danger-soft text-danger"
                  : "bg-warning-soft text-warning",
            )}
          >
            <FileCode2 className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[12px] font-semibold text-ink">
                Linked execution · {transactionTitle(detail)}
              </p>
              <StatusBadge status={detail.status} />
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-faint">
              <span className="mono">{shortHash(detail.hash)}</span>
              <span>·</span>
              <span>block #{detail.blockNumber}</span>
              <span>·</span>
              <span className="mono">{formatGas(detail.gasUsed)} gas</span>
              <span>·</span>
              <span>{formatEth(amount, 5)} ETH moved</span>
              {detail.status === "failed" ? (
                <>
                  <span>·</span>
                  <span className="text-danger">
                    {detail.revertReason ?? "reverted"}
                  </span>
                </>
              ) : null}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {operationFn ? (
            <ButtonLink
              to={`/visualizer?tx=${detail.hash}`}
              variant="primary"
              size="sm"
              leftIcon={<Cpu className="h-3.5 w-3.5" />}
            >
              Trace execution
            </ButtonLink>
          ) : null}
          <ButtonLink
            to={`/explorer?tx=${detail.hash}`}
            variant="ghost"
            size="sm"
          >
            Explorer
          </ButtonLink>
          {operationFn ? (
            <button
              type="button"
              onClick={() => onShowFunction(operationFn)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-xs font-medium text-muted transition-colors hover:border-line-strong hover:text-ink"
            >
              Show {operationFn}()
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function SolidityExplorer() {
  const { deployment, connection } = useLab();
  const { resolvedTheme } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();
  const source = deployment.contract.source;
  const txHash = searchParams.get("tx");
  const fnParam = searchParams.get("fn");

  const analysis = useMemo(() => analyzeSolidity(source), [source]);

  const selectedFn = useMemo(() => {
    const requested = analysis.functions.find((fn) => fn.name === fnParam);
    if (requested) return requested;
    return (
      analysis.functions.find((fn) => fn.name === "deposit") ??
      analysis.functions[0] ??
      null
    );
  }, [analysis.functions, fnParam]);

  const [activeTab, setActiveTab] = useState<GuideTab>("checks");
  const [focusLine, setFocusLine] = useState<number | null>(null);
  const [baseHtml, setBaseHtml] = useState("");
  const [loading, setLoading] = useState(true);
  const [highlightError, setHighlightError] = useState<string | null>(null);
  const codeScrollRef = useRef<HTMLDivElement>(null);
  const autoScrolledRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setHighlightError(null);

    void (async () => {
      try {
        const { codeToHtml } = await import("shiki");
        const html = await codeToHtml(source, {
          lang: "solidity",
          theme: resolvedTheme === "dark" ? "github-dark" : "github-light",
        });
        if (!cancelled) {
          setBaseHtml(html);
          setLoading(false);
        }
      } catch (error) {
        if (!cancelled) {
          setHighlightError(
            error instanceof Error
              ? error.message
              : "Syntax highlighting is unavailable.",
          );
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [source, resolvedTheme]);

  const fnRange = useMemo(() => {
    if (!selectedFn) return null;
    return { startLine: selectedFn.startLine, endLine: selectedFn.endLine };
  }, [selectedFn]);

  const displayHtml = useMemo(
    () => decorateHtml(baseHtml, fnRange, focusLine),
    [baseHtml, fnRange, focusLine],
  );

  const selectedRequires = useMemo(() => {
    if (!selectedFn) return [];
    const modifierChecks = /nonReentrant/.test(selectedFn.mutability)
      ? analysis.requires.filter(
          (check) =>
            check.functionName === null &&
            check.condition.includes("_lockStatus"),
        )
      : [];
    return [
      ...modifierChecks,
      ...analysis.requires.filter(
        (check) => check.functionName === selectedFn.name,
      ),
    ];
  }, [analysis.requires, selectedFn]);

  const selectedEvents = useMemo(() => {
    if (!selectedFn) return [];
    const names = new Set(getFunctionEvents(analysis, selectedFn));
    return analysis.events.filter((event) => names.has(event.name));
  }, [analysis, selectedFn]);

  const selectedState = useMemo(() => {
    if (!selectedFn) return [];
    const body = getFunctionBody(analysis, selectedFn);
    return analysis.stateVariables.filter(
      (variable) =>
        body.includes(variable.name) ||
        (variable.name === "_lockStatus" &&
          /nonReentrant/.test(selectedFn.mutability)),
    );
  }, [analysis, selectedFn]);

  const scrollToLine = useCallback(
    (line: number, delay = 30) => {
      window.setTimeout(() => {
        const container = codeScrollRef.current;
        if (!container) return;
        const element = container.querySelector(
          `[data-line="${line}"]`,
        ) as HTMLElement | null;
        if (!element) return;
        const top =
          element.getBoundingClientRect().top -
          container.getBoundingClientRect().top +
          container.scrollTop -
          container.clientHeight / 3;
        container.scrollTo({
          top: Math.max(0, top),
          behavior: "smooth",
        });
      }, delay);
    },
    [],
  );

  useEffect(() => {
    if (!baseHtml || !selectedFn) return;
    const key = `${selectedFn.name}:${selectedFn.startLine}`;
    if (autoScrolledRef.current === key) return;

    const id = window.setTimeout(() => {
      const container = codeScrollRef.current;
      if (!container) return;
      const element = container.querySelector(
        `[data-line="${selectedFn.startLine}"]`,
      ) as HTMLElement | null;
      if (!element) return;
      const top =
        element.getBoundingClientRect().top -
        container.getBoundingClientRect().top +
        container.scrollTop -
        container.clientHeight / 3;
      container.scrollTo({ top: Math.max(0, top) });
      autoScrolledRef.current = key;
    }, 80);

    return () => window.clearTimeout(id);
  }, [baseHtml, selectedFn]);

  const selectFunction = useCallback(
    (fn: SolidityFunction, focus: number | null = null) => {
      const next = new URLSearchParams(searchParams);
      next.set("fn", fn.name);
      setSearchParams(next, { replace: true });
      setFocusLine(focus);
      scrollToLine(focus ?? fn.startLine, 80);
    },
    [searchParams, setSearchParams, scrollToLine],
  );

  const jumpToLine = useCallback(
    (line: number) => {
      setFocusLine(line);
      scrollToLine(line);
    },
    [scrollToLine],
  );

  const handleShowFunction = useCallback(
    (name: string) => {
      const fn = analysis.functions.find((candidate) => candidate.name === name);
      if (fn) selectFunction(fn);
    },
    [analysis.functions, selectFunction],
  );

  const bytecodeSize = Math.max(
    0,
    Math.floor((deployment.contract.bytecode.length - 2) / 2),
  );

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Solidity explorer"
        title="SimpleVault.sol"
        description={
          <>
            This is the exact Solidity source compiled into the bytecode deployed
            at{" "}
            <span className="mono text-[11.5px] text-ink">
              {shortHash(deployment.contract.address)}
            </span>
            . Select a function to highlight its lines, checks, events and
            storage.
          </>
        }
        badge={
          <>
            <Badge tone="violet" dot>
              Solidity {deployment.contract.compilerVersion.split("+")[0]}
            </Badge>
            <Badge tone="accent">Deployed source</Badge>
          </>
        }
        actions={
          <>
            <ButtonLink
              to="/simulator?account=alice&action=deposit&amount=0.5"
              variant="primary"
              size="md"
              leftIcon={<Play className="h-3.5 w-3.5" />}
            >
              Run deposit()
            </ButtonLink>
            <ButtonLink
              to="/visualizer"
              variant="secondary"
              size="md"
              leftIcon={<Cpu className="h-3.5 w-3.5" />}
            >
              Visualizer
            </ButtonLink>
          </>
        }
      />

      <LinkedExecution hash={txHash} onShowFunction={handleShowFunction} />

      <section className="panel flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
        <div>
          <p className="micro-label">Contract address</p>
          <div className="mt-0.5">
            <AddressChip address={deployment.contract.address} />
          </div>
        </div>
        <div className="hidden h-8 w-px bg-line md:block" />
        <div>
          <p className="micro-label">Compiler</p>
          <p className="mono mt-0.5 text-[11px] text-muted">
            {deployment.contract.compilerVersion.split("+")[0]}
          </p>
        </div>
        <div>
          <p className="micro-label">Optimizer</p>
          <p className="mono mt-0.5 text-[11px] text-muted">
            {deployment.contract.optimizer.enabled ? "on" : "off"} ·{" "}
            {deployment.contract.optimizer.runs} runs
          </p>
        </div>
        <div>
          <p className="micro-label">Deployed bytecode</p>
          <p className="mono mt-0.5 text-[11px] text-muted">
            {bytecodeSize.toLocaleString("en-US")} bytes
          </p>
        </div>
        <div>
          <p className="micro-label">Source</p>
          <p className="mono mt-0.5 text-[11px] text-muted">
            {analysis.lines.length} lines · {analysis.functions.length} functions
          </p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Badge tone={connection === "online" ? "success" : "warning"} dot>
            {connection === "online" ? "Node online" : "Node offline"}
          </Badge>
          <Link
            to={`/explorer?tx=${deployment.contract.deploymentTxHash}`}
            className="inline-flex items-center gap-1 text-[10.5px] font-medium text-accent hover:text-accent-strong"
          >
            Deployment tx
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,0.85fr)]">
        <section className="panel min-w-0 overflow-hidden">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-soft text-violet">
                <Code2 className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="mono truncate text-[11.5px] font-semibold text-ink">
                  contracts/SimpleVault.sol
                </p>
                <p className="text-[9.5px] text-faint">
                  SPDX-License-Identifier: MIT · pragma 0.8.39
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {selectedFn ? (
                <span className="hidden rounded-md border border-line bg-inset px-2 py-1 text-[9.5px] text-faint sm:inline-flex">
                  L{selectedFn.startLine}–{selectedFn.endLine}
                </span>
              ) : null}
              <div className="inline-flex h-7 items-center gap-0.5 rounded-md border border-line bg-surface px-1">
                <CopyButton
                  value={source}
                  label="Copy Solidity source"
                  className="h-5 w-5"
                />
                <span className="pr-0.5 text-[9.5px] text-faint">Copy</span>
              </div>
            </div>
          </header>

          {loading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 14 }, (_, index) => (
                <Skeleton
                  key={index}
                  className={cn(
                    "h-3",
                    [
                      "w-[62%]",
                      "w-[44%]",
                      "w-[78%]",
                      "w-[53%]",
                      "w-[70%]",
                      "w-[38%]",
                      "w-[84%]",
                    ][index % 7],
                  )}
                />
              ))}
            </div>
          ) : highlightError !== null ? (
            <div className="p-4">
              <div className="mb-3 rounded-lg border border-warning/25 bg-warning-soft px-3 py-2 text-[10.5px] text-muted">
                Syntax highlighting could not load ({highlightError}). Showing
                plain text.
              </div>
              <pre className="mono max-h-[70vh] overflow-auto whitespace-pre-wrap break-words text-[11px] leading-relaxed text-ink">
                {source}
              </pre>
            </div>
          ) : (
            <div
              ref={codeScrollRef}
              className="source-code code-scroll max-h-[70vh] overflow-auto overscroll-contain"
            >
              <div dangerouslySetInnerHTML={{ __html: displayHtml }} />
            </div>
          )}

          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface-raised px-4 py-2.5 text-[9.5px] text-faint">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3 w-3 text-success" />
              Source from the deployment manifest · lines highlighted from
              annotations
            </span>
            <span className="mono">
              EOF · {analysis.lines.length} lines
            </span>
          </footer>
        </section>

        <aside className="min-w-0 space-y-3">
          <Card>
            <CardHeader
              title="Reading guide"
              eyebrow="Functions"
              description="Click a function to highlight its source and inspect its checks."
              icon={<BookOpen className="h-4 w-4" />}
              compact
            />
            <CardBody className="pt-1">
              <div
                className="grid gap-1.5 sm:grid-cols-2"
                role="group"
                aria-label="Contract functions"
              >
                {analysis.functions.map((fn) => (
                  <FunctionPill
                    key={`${fn.name}-${fn.startLine}`}
                    fn={fn}
                    active={selectedFn?.name === fn.name}
                    onSelect={() => selectFunction(fn)}
                  />
                ))}
              </div>
            </CardBody>
          </Card>

          {selectedFn ? (
            <FunctionGuidePanel
              fn={selectedFn}
              analysis={analysis}
              events={selectedEvents}
              requires={selectedRequires}
              stateTouched={selectedState.map((variable) => variable.name)}
              onJump={jumpToLine}
            />
          ) : null}

          <section className="panel overflow-hidden">
            <div className="border-b border-line px-4 pt-3">
              <Tabs<GuideTab>
                ariaLabel="Source annotations"
                value={activeTab}
                onChange={setActiveTab}
                options={[
                  {
                    value: "checks",
                    label: "Checks",
                    icon: ShieldCheck,
                    count: analysis.requires.length,
                  },
                  {
                    value: "events",
                    label: "Events",
                    icon: Zap,
                    count: analysis.events.length,
                  },
                  {
                    value: "storage",
                    label: "Storage",
                    icon: Database,
                    count: analysis.stateVariables.length,
                  },
                ]}
              />
            </div>
            <div className="px-4 py-3">
              {activeTab === "checks" ? (
                selectedRequires.length === 0 ? (
                  <p className="text-[10.5px] leading-relaxed text-muted">
                    <span className="mono">{selectedFn?.signature}</span> has no
                    require statements. The modifier still executes if present.
                  </p>
                ) : (
                  <ol className="space-y-2.5">
                    {selectedRequires.map((check) => (
                      <li key={`${check.line}-${check.condition}`}>
                        <button
                          type="button"
                          onClick={() => jumpToLine(check.line)}
                          className="group w-full rounded-lg border border-line bg-surface-raised px-3 py-2 text-left transition-colors hover:border-accent/30"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10.5px] font-semibold text-ink">
                              {check.functionName ?? "contract"}()
                            </span>
                            <span className="mono text-[9px] text-faint">
                              line {check.line}
                            </span>
                          </div>
                          <code className="mono mt-1 block break-words text-[10px] text-accent">
                            {check.condition}
                          </code>
                          <p className="mt-1 text-[10px] leading-relaxed text-muted">
                            Reverts with{" "}
                            <span className="text-ink">
                              &quot;{check.message}&quot;
                            </span>
                          </p>
                        </button>
                      </li>
                    ))}
                  </ol>
                )
              ) : activeTab === "events" ? (
                <ol className="space-y-2.5">
                  {analysis.events.map((event) => {
                    const topic = eventTopic(event);
                    return (
                      <li
                        key={event.name}
                        className="rounded-lg border border-line bg-surface-raised px-3 py-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <Zap className="h-3 w-3 text-violet" />
                            <span className="mono text-[10.5px] font-semibold text-ink">
                              {event.name}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => jumpToLine(event.line)}
                            className="text-[9px] text-faint transition-colors hover:text-accent"
                          >
                            line {event.line}
                          </button>
                        </div>
                        <p className="mono mt-1 break-words text-[9.5px] leading-relaxed text-muted">
                          {event.parameters || "no parameters"}
                        </p>
                        <div className="mt-1.5 flex items-center gap-1">
                          <Hash className="h-3 w-3 text-faint" />
                          <span className="text-[9px] text-faint">topic0</span>
                          <HashChip hash={topic} />
                        </div>
                        <p className="mt-1 text-[9px] leading-relaxed text-faint">
                          topic0 = keccak256(&quot;{getEventSignature(event)}
                          &quot;)
                        </p>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <ol className="space-y-2">
                  {analysis.stateVariables.map((variable, index) => (
                    <li
                      key={variable.name}
                      className="rounded-lg border border-line bg-surface-raised px-3 py-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <Database className="h-3 w-3 text-blue" />
                          <span className="mono text-[10.5px] font-semibold text-ink">
                            {variable.name}
                          </span>
                          <Badge tone="blue">slot {index}</Badge>
                        </div>
                        <button
                          type="button"
                          onClick={() => jumpToLine(variable.line)}
                          className="text-[9px] text-faint transition-colors hover:text-accent"
                        >
                          line {variable.line}
                        </button>
                      </div>
                      <p className="mono mt-1 break-words text-[9.5px] text-muted">
                        {variable.type}{" "}
                        <span className="text-faint">
                          ({variable.visibility})
                        </span>
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
            <footer className="border-t border-line bg-surface-raised px-4 py-2.5 text-[9px] leading-relaxed text-faint">
              {activeTab === "checks"
                ? "require() strings are shown exactly as compiled into the contract."
                : activeTab === "events"
                  ? "Topic hashes are computed locally with keccak256."
                  : "Storage slots follow declaration order in the deployed source."}
            </footer>
          </section>

          <div className="rounded-xl border border-line bg-surface px-3.5 py-3">
            <div className="flex items-start gap-2">
              <Terminal className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
              <p className="text-[10px] leading-relaxed text-faint">
                The Solidity explorer is read-only. To change code, edit{" "}
                <span className="mono text-muted">contracts/SimpleVault.sol</span>{" "}
                and redeploy with{" "}
                <span className="mono text-muted">npm run deploy</span>.
              </p>
            </div>
          </div>
        </aside>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {[
          {
            icon: FunctionSquare,
            title: "Functions declare behavior",
            body: "External functions are entry points. visibility and mutability decide who can call them and whether they can change state.",
          },
          {
            icon: ShieldCheck,
            title: "require() guards state",
            body: "Every failed require reverts all writes. The string becomes the reason EtherSim decodes in the visualizer.",
          },
          {
            icon: Layers,
            title: "Events are evidence",
            body: "Logs do not change storage, but they are written to the receipt and let interfaces reconstruct what happened.",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="panel flex gap-3 p-4">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <Icon className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[12px] font-semibold text-ink">{item.title}</p>
                <p className="mt-1 text-[10.5px] leading-relaxed text-muted">
                  {item.body}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
