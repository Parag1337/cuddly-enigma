import rawDeployment from "../generated/deployment.json";
import type { DeploymentConfig } from "../types";

export const baseDeployment = rawDeployment as unknown as DeploymentConfig;

export const RPC_URL =
  import.meta.env.VITE_RPC_URL?.trim() || baseDeployment.network.rpcUrl;

export const EXPECTED_CHAIN_ID = baseDeployment.network.chainId;

export const STORAGE_KEYS = {
  deployment: "ethersim.runtime-deployment.v1",
  theme: "ethersim.theme.v1",
  reduceMotion: "ethersim.reduce-motion.v1",
  activeAccount: "ethersim.active-account.v1",
  pendingTransaction: "ethersim.pending-tx.v1",
} as const;

export const LAB = {
  name: "EtherSim",
  subtitle: "Ethereum Smart Contract Simulator",
  version: "1.0.0",
  gasLimit: 300_000n,
  historyBlockLimit: 500,
} as const;
