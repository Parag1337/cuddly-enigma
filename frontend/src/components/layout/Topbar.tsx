import {
  ChevronRight,
  Menu,
  Moon,
  Play,
  Radio,
  Sun,
  WifiOff,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import { getPageMeta } from "../../config/navigation";
import { useLab } from "../../context/LabContext";
import { useTheme } from "../../context/ThemeContext";
import { cn } from "../../utils/cn";
import { Button } from "../ui/Button";

interface TopbarProps {
  onOpenMenu: () => void;
  onOpenDemo: () => void;
}

function NetworkPill() {
  const {
    connection,
    chainId,
    blockNumber,
    deploymentStatus,
    expectedChainId,
  } = useLab();

  const state = (() => {
    if (connection === "offline") {
      return {
        label: "Node offline",
        dot: "bg-danger",
        tone: "border-danger/20 bg-danger-soft text-danger",
        icon: WifiOff,
      };
    }
    if (connection === "connecting") {
      return {
        label: "Connecting",
        dot: "bg-warning",
        tone: "border-line bg-elevated text-muted",
        icon: Radio,
      };
    }
    if (deploymentStatus === "missing") {
      return {
        label: "Not deployed",
        dot: "bg-warning",
        tone: "border-warning/20 bg-warning-soft text-warning",
        icon: Radio,
      };
    }
    if (deploymentStatus === "wrong-network") {
      return {
        label: "Wrong network",
        dot: "bg-danger",
        tone: "border-danger/20 bg-danger-soft text-danger",
        icon: WifiOff,
      };
    }
    return {
      label: "Local node",
      dot: "bg-success",
      tone: "border-line bg-surface text-muted",
      icon: Radio,
    };
  })();

  const Icon = state.icon;

  return (
    <Link
      to="/settings"
      className={cn(
        "inline-flex h-7 items-center gap-2 rounded-full border px-2.5 text-[10.5px] font-medium transition-colors hover:border-line-strong",
        state.tone,
      )}
      title="Local Hardhat network — view network settings"
      aria-label={`${state.label}, chain ${chainId ?? expectedChainId}, block ${blockNumber ?? "unknown"}. Open network settings.`}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", state.dot)} />
      <Icon className="h-3 w-3 sm:hidden" aria-hidden="true" />
      <span className="hidden sm:inline">{state.label}</span>
      <span className="hidden h-3 w-px bg-line sm:block" />
      <span className="mono text-[10px]">Chain {chainId ?? expectedChainId}</span>
      <span className="hidden items-center gap-1 sm:inline-flex">
        <span className="text-faint">·</span>
        <span className="mono text-[10px] tabular">
          #{blockNumber ?? "—"}
        </span>
      </span>
    </Link>
  );
}

export function Topbar({ onOpenMenu, onOpenDemo }: TopbarProps) {
  const location = useLocation();
  const page = getPageMeta(location.pathname);
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-canvas/80 backdrop-blur-xl">
      <div className="flex h-[60px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMenu}
            className="rounded-lg p-1.5 text-muted transition-colors hover:bg-elevated hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 lg:hidden"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="hidden items-center gap-1.5 text-[11px] text-faint sm:flex">
            <span className="font-medium text-muted">EtherSim</span>
            <ChevronRight className="h-3 w-3" aria-hidden="true" />
          </div>
          <h2 className="truncate text-[12.5px] font-semibold tracking-tight text-ink">
            {page.label}
          </h2>
          <span className="hidden rounded border border-line bg-elevated px-1.5 py-0.5 text-[9px] font-semibold tracking-[0.1em] text-faint md:inline">
            LOCAL
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <NetworkPill />
          <span className="hidden h-4 w-px bg-line sm:block" />
          <Button
            variant="ghost"
            size="sm"
            className="hidden md:inline-flex"
            onClick={onOpenDemo}
            leftIcon={<Play className="h-3.5 w-3.5" />}
          >
            Demo flow
          </Button>
          <button
            type="button"
            onClick={() =>
              setTheme(resolvedTheme === "dark" ? "light" : "dark")
            }
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted transition-colors hover:bg-elevated hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
            aria-label={`Switch to ${resolvedTheme === "dark" ? "light" : "dark"} theme`}
            title={`Switch to ${resolvedTheme === "dark" ? "light" : "dark"} theme`}
          >
            {resolvedTheme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
