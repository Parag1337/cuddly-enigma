import { Contract } from "ethers";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { baseDeployment, STORAGE_KEYS } from "../config/deployment";
import {
  fetchCode,
  fetchNetworkSnapshot,
  toContractRef,
  type ContractRef,
} from "../services/chain";
import {
  deployFreshVault,
  revertToSnapshot,
} from "../services/deployment";
import { provider } from "../services/provider";
import type {
  ConnectionStatus,
  DeploymentConfig,
  DeploymentStatus,
  RuntimeDeployment,
} from "../types";
import { friendlyError } from "../utils/errors";
import { shortAddress } from "../utils/format";
import { useToast } from "./ToastContext";

interface LabContextValue {
  connection: ConnectionStatus;
  chainId: number | null;
  blockNumber: number | null;
  gasPrice: bigint | null;
  lastUpdated: number | null;
  connectionError: string | null;
  deployment: DeploymentConfig;
  runtime: RuntimeDeployment;
  contractRef: ContractRef;
  deploymentStatus: DeploymentStatus;
  deploymentError: string | null;
  deployContract: () => Promise<void>;
  resetSimulation: () => Promise<"snapshot" | "redeploy">;
  refresh: () => Promise<void>;
  isDeploying: boolean;
  isResetting: boolean;
  dataVersion: number;
  expectedChainId: number;
}

const LabContext = createContext<LabContextValue | null>(null);

function getBaseRuntime(): RuntimeDeployment {
  return {
    address: baseDeployment.contract.address,
    txHash: baseDeployment.contract.deploymentTxHash,
    blockNumber: baseDeployment.contract.deploymentBlock,
    gasUsed: baseDeployment.contract.deploymentGasUsed,
    deployedAt: baseDeployment.generatedAt,
    chainId: baseDeployment.network.chainId,
    snapshotId: baseDeployment.contract.snapshotId,
  };
}

function isValidRuntime(value: unknown): value is RuntimeDeployment {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.address === "string" &&
    /^0x[0-9a-fA-F]{40}$/.test(candidate.address) &&
    typeof candidate.txHash === "string" &&
    /^0x[0-9a-fA-F]{64}$/.test(candidate.txHash) &&
    typeof candidate.blockNumber === "number" &&
    Number.isFinite(candidate.blockNumber) &&
    typeof candidate.gasUsed === "string" &&
    typeof candidate.deployedAt === "string" &&
    typeof candidate.chainId === "number" &&
    typeof candidate.snapshotId === "string"
  );
}

function loadRuntime(): RuntimeDeployment {
  const base = getBaseRuntime();
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.deployment);
    if (raw === null) return base;
    const parsed: unknown = JSON.parse(raw);
    if (!isValidRuntime(parsed)) return base;
    if (parsed.chainId !== baseDeployment.network.chainId) return base;

    // If the generated manifest was refreshed after this runtime override,
    // prefer the manifest: `npm run deploy` created a newer deployment.
    const manifestTime = new Date(baseDeployment.generatedAt).getTime();
    const runtimeTime = new Date(parsed.deployedAt).getTime();
    if (Number.isFinite(manifestTime) && manifestTime > runtimeTime + 1000) {
      return base;
    }

    return parsed;
  } catch {
    return base;
  }
}

export function LabProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();
  const [runtime, setRuntime] = useState<RuntimeDeployment>(loadRuntime);
  const runtimeRef = useRef(runtime);
  const requestIdRef = useRef(0);
  const [connection, setConnection] =
    useState<ConnectionStatus>("connecting");
  const [chainId, setChainId] = useState<number | null>(null);
  const [blockNumber, setBlockNumber] = useState<number | null>(null);
  const [gasPrice, setGasPrice] = useState<bigint | null>(null);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [deploymentStatus, setDeploymentStatus] =
    useState<DeploymentStatus>("checking");
  const [deploymentError, setDeploymentError] = useState<string | null>(null);
  const [isDeploying, setIsDeploying] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [dataVersion, setDataVersion] = useState(0);

  const applyRuntime = useCallback((next: RuntimeDeployment) => {
    runtimeRef.current = next;
    requestIdRef.current += 1;
    setRuntime(next);
    setDeploymentStatus("checking");
    setDeploymentError(null);
    setDataVersion((version) => version + 1);
    localStorage.setItem(STORAGE_KEYS.deployment, JSON.stringify(next));
  }, []);

  const refresh = useCallback(async () => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    const address = runtimeRef.current.address;

    try {
      const snapshot = await fetchNetworkSnapshot();
      if (requestId !== requestIdRef.current) return;

      setChainId(snapshot.chainId);
      setBlockNumber(snapshot.blockNumber);
      setGasPrice(snapshot.gasPrice);
      setLastUpdated(Date.now());
      setConnection("online");
      setConnectionError(null);

      if (snapshot.chainId !== baseDeployment.network.chainId) {
        setDeploymentStatus("wrong-network");
        setDeploymentError(
          `The node is on chain ${snapshot.chainId}, but this lab was built for chain ${baseDeployment.network.chainId}. Start the standard Hardhat local node.`,
        );
        return;
      }

      const code = await fetchCode(address);
      if (requestId !== requestIdRef.current) return;

      if (code === "0x") {
        setDeploymentStatus("missing");
        setDeploymentError(
          "No SimpleVault bytecode exists at the configured address. Deploy a fresh vault to start the lab.",
        );
        return;
      }

      try {
        const contract = new Contract(
          address,
          baseDeployment.contract.abi,
          provider,
        );
        await contract.totalDeposits();
      } catch {
        if (requestId !== requestIdRef.current) return;
        setDeploymentStatus("missing");
        setDeploymentError(
          "A contract exists at this address, but it does not respond like SimpleVault. Deploy a fresh vault.",
        );
        return;
      }

      if (requestId !== requestIdRef.current) return;
      setDeploymentStatus("ready");
      setDeploymentError(null);
    } catch (error) {
      if (requestId !== requestIdRef.current) return;
      setConnection("offline");
      setDeploymentStatus("offline");
      const message = friendlyError(error);
      setConnectionError(message);
      setDeploymentError(message);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const run = () => {
      if (active) {
        void refresh();
      }
    };

    run();
    const interval = window.setInterval(run, 4000);
    const handleFocus = () => run();
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleFocus);

    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleFocus);
    };
  }, [refresh]);

  const deployContract = useCallback(async () => {
    setIsDeploying(true);
    try {
      const next = await deployFreshVault();
      applyRuntime(next);
      await refresh();
      toast({
        title: "Fresh vault deployed",
        description: `SimpleVault is live at ${shortAddress(next.address)} on the local node.`,
        variant: "success",
      });
    } catch (error) {
      toast({
        title: "Deployment failed",
        description: friendlyError(error),
        variant: "error",
      });
      throw error;
    } finally {
      setIsDeploying(false);
    }
  }, [applyRuntime, refresh, toast]);

  const resetSimulation = useCallback(async () => {
    setIsResetting(true);
    try {
      const current = runtimeRef.current;
      const nextSnapshotId = await revertToSnapshot(current.snapshotId);

      if (nextSnapshotId !== null) {
        applyRuntime({ ...current, snapshotId: nextSnapshotId });
        await refresh();
        toast({
          title: "Simulation reset",
          description:
            "The local chain was restored to its post-deployment snapshot. Vault state and account balances are back to the starting point.",
          variant: "success",
        });
        return "snapshot";
      }

      const fresh = await deployFreshVault();
      applyRuntime(fresh);
      await refresh();
      toast({
        title: "Fresh vault deployed",
        description:
          "The saved snapshot was no longer valid, so EtherSim deployed a new vault instead.",
        variant: "success",
      });
      return "redeploy";
    } catch (error) {
      toast({
        title: "Reset failed",
        description: friendlyError(error),
        variant: "error",
      });
      throw error;
    } finally {
      setIsResetting(false);
    }
  }, [applyRuntime, refresh, toast]);

  const deployment = useMemo<DeploymentConfig>(
    () => ({
      ...baseDeployment,
      contract: {
        ...baseDeployment.contract,
        address: runtime.address,
        deploymentTxHash: runtime.txHash,
        deploymentBlock: runtime.blockNumber,
        deploymentGasUsed: runtime.gasUsed,
        snapshotId: runtime.snapshotId,
      },
      network: {
        ...baseDeployment.network,
        chainId: runtime.chainId,
      },
    }),
    [runtime],
  );

  const contractRef = useMemo(() => toContractRef(runtime), [runtime]);

  const value = useMemo<LabContextValue>(
    () => ({
      connection,
      chainId,
      blockNumber,
      gasPrice,
      lastUpdated,
      connectionError,
      deployment,
      runtime,
      contractRef,
      deploymentStatus,
      deploymentError,
      deployContract,
      resetSimulation,
      refresh,
      isDeploying,
      isResetting,
      dataVersion,
      expectedChainId: baseDeployment.network.chainId,
    }),
    [
      connection,
      chainId,
      blockNumber,
      gasPrice,
      lastUpdated,
      connectionError,
      deployment,
      runtime,
      contractRef,
      deploymentStatus,
      deploymentError,
      deployContract,
      resetSimulation,
      refresh,
      isDeploying,
      isResetting,
      dataVersion,
    ],
  );

  return <LabContext.Provider value={value}>{children}</LabContext.Provider>;
}

export function useLab(): LabContextValue {
  const context = useContext(LabContext);
  if (context === null) {
    throw new Error("useLab must be used within a LabProvider");
  }
  return context;
}
