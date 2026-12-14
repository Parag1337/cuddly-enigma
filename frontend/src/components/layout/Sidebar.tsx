import { ChevronRight, X } from "lucide-react";
import { useEffect } from "react";
import { Link, NavLink } from "react-router-dom";

import {
  knowledgeNav,
  settingsNav,
  workspaceNav,
  type NavItem,
} from "../../config/navigation";
import { useLab } from "../../context/LabContext";
import { cn } from "../../utils/cn";
import { Logo } from "../ui/Logo";

function NavItemLink({
  item,
  onNavigate,
}: {
  item: NavItem;
  onNavigate: () => void;
}) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.path}
      end={item.path === "/"}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-[9px] text-[12.5px] font-medium transition-colors",
          isActive
            ? "bg-white/[0.065] text-white"
            : "text-[#8a9bb0] hover:bg-white/[0.035] hover:text-white",
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive ? (
            <span className="absolute left-0 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-full bg-[#38bdf8]" />
          ) : null}
          <Icon
            className={cn(
              "h-4 w-4 shrink-0 transition-colors",
              isActive
                ? "text-[#67d7fb]"
                : "text-[#64778e] group-hover:text-[#9db0c5]",
            )}
            aria-hidden="true"
          />
          <span className="truncate">{item.label}</span>
          {isActive ? (
            <ChevronRight className="ml-auto h-3 w-3 text-[#4d657e]" />
          ) : null}
        </>
      )}
    </NavLink>
  );
}

function EnvironmentCard() {
  const { connection, chainId, blockNumber, deploymentStatus } = useLab();

  const status = (() => {
    if (connection === "offline") {
      return { label: "Node offline", dot: "bg-rose-400", text: "text-rose-300" };
    }
    if (connection === "connecting") {
      return {
        label: "Connecting",
        dot: "bg-amber-300",
        text: "text-amber-200",
      };
    }
    if (deploymentStatus === "missing") {
      return {
        label: "Deploy needed",
        dot: "bg-amber-300",
        text: "text-amber-200",
      };
    }
    if (deploymentStatus === "wrong-network") {
      return {
        label: "Wrong network",
        dot: "bg-rose-400",
        text: "text-rose-300",
      };
    }
    return { label: "Local node", dot: "bg-emerald-400", text: "text-emerald-300" };
  })();

  return (
    <Link
      to="/settings"
      className="mx-3 block rounded-xl border border-white/[0.075] bg-white/[0.025] px-3 py-2.5 transition-colors hover:border-white/[0.13] hover:bg-white/[0.04]"
      aria-label="Open network settings"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#5f748b]">
          Environment
        </span>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 text-[9px] font-medium",
            status.text,
          )}
        >
          <span className={cn("h-1.5 w-1.5 rounded-full", status.dot)} />
          {status.label}
        </span>
      </div>
      <div className="mt-2 flex items-center justify-between">
        <span className="mono text-[10px] text-[#8094aa]">
          Hardhat · {chainId ?? 31337}
        </span>
        <span className="mono text-[10px] text-[#b9c9da]">
          {blockNumber !== null ? `#${blockNumber}` : "—"}
        </span>
      </div>
      <div className="mt-1 flex items-center justify-between text-[9.5px] text-[#50657c]">
        <span>Block height</span>
        <span>Automine</span>
      </div>
    </Link>
  );
}

interface SidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ mobileOpen, onClose }: SidebarProps) {
  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileOpen]);

  return (
    <>
      <button
        type="button"
        className={cn(
          "fixed inset-0 z-40 bg-[#02060d]/65 backdrop-blur-[2px] transition-opacity lg:hidden",
          mobileOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0",
        )}
        onClick={onClose}
        aria-label="Close navigation"
        tabIndex={mobileOpen ? 0 : -1}
      />
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[264px] flex-col border-r border-white/[0.065] bg-[#070f1b] transition-transform duration-200 ease-out lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
        aria-label="Primary navigation"
      >
        <div className="flex items-center justify-between px-5 pb-4 pt-5">
          <Link to="/" onClick={onClose} aria-label="EtherSim dashboard">
            <Logo />
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#71869d] transition-colors hover:bg-white/[0.06] hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <EnvironmentCard />

        <nav className="mt-4 flex-1 overflow-y-auto px-3 pb-4">
          <p className="px-2.5 pb-1.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#4f647a]">
            Workspace
          </p>
          <div className="space-y-0.5">
            {workspaceNav.map((item) => (
              <NavItemLink key={item.path} item={item} onNavigate={onClose} />
            ))}
          </div>

          <p className="mt-5 px-2.5 pb-1.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#4f647a]">
            Knowledge
          </p>
          <div className="space-y-0.5">
            {knowledgeNav.map((item) => (
              <NavItemLink key={item.path} item={item} onNavigate={onClose} />
            ))}
          </div>
        </nav>

        <div className="border-t border-white/[0.06] p-3">
          <NavItemLink item={settingsNav} onNavigate={onClose} />
          <p className="px-2.5 pb-1 pt-2.5 text-[9px] leading-relaxed text-[#465b71]">
            Local Hardhat simulation.
            <br />
            No real funds are ever used.
          </p>
        </div>
      </aside>
    </>
  );
}
