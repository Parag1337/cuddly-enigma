import {
  Activity,
  Blocks,
  Code2,
  FlaskConical,
  GraduationCap,
  LayoutDashboard,
  Settings2,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  description: string;
  shortcut?: string;
}

export const workspaceNav: NavItem[] = [
  {
    label: "Dashboard",
    path: "/",
    icon: LayoutDashboard,
    description: "Network, vault and activity at a glance",
    shortcut: "G D",
  },
  {
    label: "Contract Simulator",
    path: "/simulator",
    icon: FlaskConical,
    description: "Deposit and withdraw real ETH on the local chain",
    shortcut: "G S",
  },
  {
    label: "Execution Visualizer",
    path: "/visualizer",
    icon: Activity,
    description: "Follow a transaction through the EVM",
    shortcut: "G V",
  },
  {
    label: "Solidity Explorer",
    path: "/solidity",
    icon: Code2,
    description: "Read the deployed contract and its checks",
    shortcut: "G C",
  },
  {
    label: "Blockchain Explorer",
    path: "/explorer",
    icon: Blocks,
    description: "Inspect blocks, transactions and event logs",
    shortcut: "G B",
  },
];

export const knowledgeNav: NavItem[] = [
  {
    label: "Learn",
    path: "/learn",
    icon: GraduationCap,
    description: "Ethereum, the EVM, gas, DeFi and more",
    shortcut: "G L",
  },
];

export const settingsNav: NavItem = {
  label: "Settings",
  path: "/settings",
  icon: Settings2,
  description: "Appearance, network, accounts and reset",
};

export const allNavItems: NavItem[] = [
  ...workspaceNav,
  ...knowledgeNav,
  settingsNav,
];

export function getPageMeta(pathname: string): {
  label: string;
  description: string;
} {
  const exact = allNavItems.find((item) => item.path === pathname);
  if (exact) {
    return { label: exact.label, description: exact.description };
  }
  return { label: "EtherSim", description: "Local Ethereum laboratory" };
}
